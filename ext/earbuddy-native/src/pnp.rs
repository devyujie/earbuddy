//! What Windows knows of the paired Bluetooth devices, read from its device
//! properties. It is passive: nothing here talks to the radio, so a reading
//! never wakes a device. What it costs is a few milliseconds of the
//! processor, as often as it is made (2026-12-12, in a release build: some
//! ten to twenty million cycles a reading, and nearly all the app does while
//! it is in the tray), for the many properties it asks Windows of, most of
//! which a device has none of.
//!
//! Windows keeps a device in more than one node, and where it keeps a charge
//! differs by what the device is and by the Windows: on the device's own
//! node, or on a node of its hands-free profile, under one key or another.
//! Every node on the machine that names a device is read, under every key a
//! charge is known to be kept in, and each device says what was read of it,
//! for a report from a machine where a reading looks wrong.

use std::cmp::Reverse;
use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use crate::model::{Battery, BatterySource, ConnectedBy, Device, Snapshot, Transport};
use crate::win32::{
    describe, devnode_property, filetime_to_unix, key, local_filetime, locate_devnode, wide, with_devices_in, with_enumerated, windows_version,
    Device as DeviceNode, CM_PROB_PHANTOM, DEVINST, DEVPROPKEY, DEVPROPTYPE, DEVPKEY_BATTERY_LEVEL, DEVPKEY_BLUETOOTH_BATTERY,
    DEVPKEY_BLUETOOTH_BATTERY_FIRST, DEVPKEY_BLUETOOTH_BATTERY_NAME, DEVPKEY_BLUETOOTH_CLASS_OF_DEVICE, DEVPKEY_BLUETOOTH_DEVICE_ADDRESS,
    DEVPKEY_BLUETOOTH_LAST_CONNECTED_TIME, DEVPKEY_CONTAINER_IS_CONNECTED, DEVPKEY_DEVICE_DEVNODE_STATUS, DEVPKEY_DEVICE_DRIVER_DATE,
    DEVPKEY_DEVICE_DRIVER_PROVIDER, DEVPKEY_DEVICE_DRIVER_VERSION, DEVPKEY_DEVICE_FRIENDLY_NAME, DEVPKEY_DEVICE_IS_PRESENT,
    DEVPKEY_DEVICE_LAST_ARRIVAL_DATE, DEVPKEY_DEVICE_MANUFACTURER, DEVPKEY_DEVICE_MATCHING_DEVICE_ID, DEVPKEY_DEVICE_PARENT,
    DEVPKEY_DEVICE_PROBLEM_CODE, DEVPKEY_HANDSFREE_BATTERY, DEVPKEY_HANDSFREE_CHARGE_TIME, DEVPKEY_NAME, DEVPKEY_PNP_CONTAINER_ID,
    GUID_DEVCLASS_AUDIOENDPOINT, GUID_DEVCLASS_BLUETOOTH, Property,
};

/// A class of device's major class: audio and video are 4, peripherals 5.
pub fn major_class(class_of_device: u32) -> u32 {
    (class_of_device >> 8) & 0x1F
}

/// The keys a Bluetooth device's charge is known to be kept under, the
/// fullest first: where two tell of it, the first is listened to.
const CHARGE_KEYS: [DEVPROPKEY; 4] =
    [DEVPKEY_BLUETOOTH_BATTERY, DEVPKEY_HANDSFREE_BATTERY, DEVPKEY_BATTERY_LEVEL, DEVPKEY_BLUETOOTH_BATTERY_FIRST];
/// What each of those is, as a report names it, and where it makes the charge be from.
const CHARGE_NAMES: [(&str, BatterySource); 4] = [
    ("bluetooth {1040AD65-9CBC-4C66-8D10-4DCE150ACB05} 2", BatterySource::Device),
    ("hands-free {104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2", BatterySource::HandsFree),
    ("hid {104EA375-3209-4873-8AA4-414A67EFE990} 2", BatterySource::Other),
    ("first {1040AD65-B4C1-4EB5-9A80-EE0A0BF0177B} 2", BatterySource::Other),
];

/// The enumerators of the nodes that name a Bluetooth device: its own and its
/// profiles' (`BTHENUM`), its hands-free ones (`BTHHFENUM`), and the Low
/// Energy ones.
const NODE_ENUMERATORS: [&str; 4] = ["BTHENUM", "BTHHFENUM", "BTHLE", "BTHLEDEVICE"];

fn u32_of(node: &DeviceNode<'_>, key: &DEVPROPKEY) -> Option<u32> {
    match node.property(key) {
        Some(Property::U32(value)) => Some(value),
        _ => None,
    }
}

fn is_address(text: &str) -> bool {
    text.len() == 12 && text.bytes().all(|b| b.is_ascii_hexdigit())
}

/// The address of the device a Bluetooth device node is for, when it is a
/// device of its own (`BTHENUM\DEV_…`, `BTHLEDEVICE\DEV_…`) and not one of
/// its services or the radio's.
fn device_address(instance_id: &str) -> Option<String> {
    let (bus, rest) = instance_id.split_once('\\')?;
    if bus != "BTHENUM" && bus != "BTHLEDEVICE" {
        return None;
    }
    let segment = rest.split('\\').next()?;
    segment.strip_prefix("DEV_").filter(|address| is_address(address)).map(str::to_owned)
}

/// The address of the device any node naming one is for: in a device's own
/// (`…\DEV_AABBCCDDEEFF\7&…`) after `DEV_`, and at the end of a service's or
/// an interface's (`…\7&3025E752&0&AABBCCDDEEFF_C00000000`).
fn address_in(instance_id: &str) -> Option<String> {
    let own = instance_id
        .split('\\')
        .find_map(|segment| segment.strip_prefix("DEV_").and_then(|rest| rest.split('_').next()).filter(|address| is_address(address)));
    let address = own.or_else(|| instance_id.rsplit('\\').next()?.rsplit('&').next()?.split('_').next())?;
    is_address(address).then(|| address.to_ascii_uppercase())
}

/// What a node that names a device is for, by how its instance id begins;
/// `"device"` for the device's own.
fn service_of(instance_id: &str) -> &'static str {
    if instance_id.starts_with("BTHHFENUM") {
        return "hands-free";
    }
    let second = instance_id.split('\\').nth(1).unwrap_or_default();
    let id = second.trim_start_matches('{').get(..8).unwrap_or_default().to_ascii_lowercase();
    if second.starts_with("DEV_") {
        return "device";
    }
    if !id.bytes().all(|b| b.is_ascii_hexdigit()) {
        return "other";
    }
    match id.as_str() {
        "0000110a" | "0000110b" => "audio",
        "0000110c" | "0000110e" | "0000110f" => "avrcp",
        "0000111e" | "0000111f" => "hands-free",
        "00001101" => "serial",
        _ => "other",
    }
}

/// `AABBCCDDEEFF` as `AA:BB:CC:DD:EE:FF`.
fn pretty_address(address: &str) -> String {
    address.as_bytes().chunks(2).map(|pair| String::from_utf8_lossy(pair)).collect::<Vec<_>>().join(":")
}

/// The charges a property holds, one per battery, in order, as they are; a
/// battery the device itself does not know reads `0`, and is left out of
/// `batteries_of`.
fn charges(property: &Property) -> Vec<u32> {
    // "80" or "80%": where a charge is kept as text.
    let from_text = |text: &str| -> Vec<u32> {
        text.split(|c: char| !c.is_ascii_digit()).filter(|part| !part.is_empty()).filter_map(|part| part.parse().ok()).collect()
    };
    match property {
        Property::Bytes(bytes) => bytes.iter().map(|&b| u32::from(b)).collect(),
        Property::U32(value) => vec![*value],
        Property::Signed(value) => vec![u32::try_from(*value).unwrap_or(0)],
        Property::String(text) => from_text(text),
        Property::Strings(texts) => texts.iter().flat_map(|text| from_text(text)).collect(),
        _ => Vec::new(),
    }
}

/// The batteries of charges read on the device's own node, whose names came
/// with them, in the order they came; `0` and more than `100` are no reading,
/// nor is a charging case's.
fn batteries_of(levels: &[u32], names: Option<&[String]>) -> Vec<Battery> {
    // The names go with the percentages by position; where there are not as
    // many of them, the battery is left unnamed.
    let names = names.filter(|names| names.len() == levels.len());
    levels
        .iter()
        .enumerate()
        .filter(|(at, level)| (1..=100).contains(*level) && !names.and_then(|names| names.get(*at)).is_some_and(|name| Battery::is_case(name)))
        .map(|(at, level)| Battery::new(names.and_then(|names| names.get(at).cloned()), *level))
        .collect()
}

/// What one node keeps of its device's charge, under one key.
struct Kept {
    key: usize,
    levels: Vec<u32>,
    names: Option<Vec<String>>,
    node: String,
    raw: String,
}

/// What the nodes on the machine that name one device said, joined up.
#[derive(Default)]
struct Nodes {
    count: usize,
    /// What they are for, each kind once ("audio", "hands-free").
    kinds: Vec<&'static str>,
    /// The first of them, for the report.
    first: Vec<String>,
    /// Instance ids of all present nodes naming this device (for fast cfgmgr32 battery refresh).
    node_ids: Vec<Vec<u16>>,
    /// `(node_wide, charge_key_index)` pairs that actually reported a valid battery during the full scan.
    charge_sources: Vec<(Vec<u16>, usize)>,
    kept: Vec<Kept>,
    /// When a node last heard the device say its charge (FILETIME), one per node that did.
    heard: Vec<u64>,
}

impl Nodes {
    /// The charges read of it, under the fullest key that holds any.
    fn charge(&self) -> Option<&Kept> {
        let read: Vec<&Kept> = self.kept.iter().filter(|kept| batteries_of(&kept.levels, kept.names.as_deref()).len() > 0).collect();
        read.into_iter().min_by_key(|kept| (Reverse(kept.levels.len()), kept.key))
    }
}

/// `DN_DEVICE_DISCONNECTED`, as a device node's status flags have it: its
/// function driver reported the device not connected. A paired Classic
/// device keeps its node after it is switched off, and its driver says so
/// there.
const DN_DEVICE_DISCONNECTED: u32 = 0x0200_0000;

/// Whether a device node's status flags say its driver reported the device
/// away.
fn reported_away(flags: u32) -> bool {
    flags & DN_DEVICE_DISCONNECTED != 0
}

/// Whether a device is connected, and how that was told. A charge is no
/// evidence: a node keeps the last one it heard after the connection that
/// heard it is gone.
fn connection(transport: Transport, container: Option<bool>, away: bool, sounds: usize, present: bool, problem: Option<u32>) -> (Option<bool>, ConnectedBy) {
    match transport {
        // A switched-off LE device is kept as a phantom, problem 45.
        Transport::Le if !present || away || problem == Some(CM_PROB_PHANTOM) => (Some(false), ConnectedBy::Nothing),
        Transport::Le => (Some(true), ConnectedBy::Present),
        // What Windows says of the earbuds as a whole, or what a connection
        // leaves: the sound endpoints, which go when it ends.
        _ if container == Some(true) => (Some(true), ConnectedBy::Container),
        // When the Bluetooth function driver explicitly flags `DN_DEVICE_DISCONNECTED`,
        // treat the device as away immediately rather than waiting 1–2 s for lingering HFP
        // `SWD\MMDEVAPI` nodes to finish tearing down in SetupAPI.
        _ if away || container == Some(false) || !present => (Some(false), ConnectedBy::Nothing),
        _ if sounds > 0 => (Some(true), ConnectedBy::Sound),
        // Paired, its node on the machine, and its driver does not say it is away: connected, though no sound of it is in use (a Classic device that has none).
        _ => (Some(true), ConnectedBy::Driver),
    }
}

/// A sound endpoint on the machine, and what device it is of: the node it hangs under, or elsewhere the physical device Windows files it in.
struct Sound {
    instance_id: String,
    parent: Option<String>,
    /// The device's address, as Windows writes it, told by the node it hangs under.
    device: Option<String>,
    /// The physical device it belongs to, where Windows says of an endpoint.
    container: Option<String>,
    /// When the node of this endpoint arrived last (Unix seconds): at the connection that made it.
    arrived: Option<f64>,
}

/// Maximum age of the cached PnP topology before a safety full rescan runs, even if no PnP event arrived.
const CACHE_TTL: Duration = Duration::from_secs(60);

/// Static topology of one Bluetooth device discovered during a full scan, kept so periodic
/// 5-second polls can query live state and battery directly via `cfgmgr32` without calling `SetupDiGetClassDevsW`.
struct CachedDevice {
    id: String,
    name: String,
    address: String,
    transport: Transport,
    is_audio: bool,
    class_of_device: Option<u32>,
    instance_id: String,
    instance_id_wide: Vec<u16>,
    services: Vec<String>,
    sound_count: usize,
    sound_arrived_min: Option<f64>,
    /// Present Bluetooth child/service nodes (NUL-terminated UTF-16) that may hold `CHARGE_KEYS`.
    charge_nodes: Vec<Vec<u16>>,
    /// Exact `(node_wide, key_index)` pairs that produced valid battery readings during the last full scan,
    /// allowing connected fast-path refreshes to skip probing ~40–50 empty node/key combinations.
    charge_sources: Vec<(Vec<u16>, usize)>,
    /// Hands-free charge timestamps observed during the last full scan (used when disconnected).
    heard: Vec<u64>,
}

struct CachedTopology {
    epoch: u64,
    built_at: Instant,
    bluetooth_available: bool,
    devices: Vec<CachedDevice>,
}

static TOPOLOGY_CACHE: Mutex<Option<CachedTopology>> = Mutex::new(None);

fn devnode_u32(devinst: DEVINST, key: &DEVPROPKEY) -> Option<u32> {
    match devnode_property(devinst, key) {
        Some(Property::U32(value)) => Some(value),
        _ => None,
    }
}

/// Fast periodic refresh: when PnP notifications are active and no Bluetooth/audio node has
/// arrived, started, or departed since the last full scan, refreshes live connection state and
/// battery levels directly via `CM_Get_DevNode_PropertyW` (skipping all 6 `SetupDiGetClassDevsW` calls).
fn scan_fast() -> Option<Snapshot> {
    if !crate::changes::is_listening() {
        return None;
    }
    let epoch = crate::changes::epoch();
    let started = Instant::now();
    let guard = TOPOLOGY_CACHE.lock().unwrap_or_else(PoisonError::into_inner);
    let cache = guard.as_ref()?;
    if cache.epoch != epoch || cache.built_at.elapsed() >= CACHE_TTL {
        return None;
    }
    let mut devices = Vec::with_capacity(cache.devices.len());
    for entry in &cache.devices {
        // Confirm the primary device node still exists; if not, bail out to a full scan.
        let devinst = locate_devnode(&entry.instance_id_wide)?;
        let problem = devnode_u32(devinst, &DEVPKEY_DEVICE_PROBLEM_CODE).filter(|code| *code != 0);
        let is_present = matches!(devnode_property(devinst, &DEVPKEY_DEVICE_IS_PRESENT), Some(Property::Boolean(true)));
        let away = devnode_u32(devinst, &DEVPKEY_DEVICE_DEVNODE_STATUS).is_some_and(reported_away);
        // If the driver now reports `DN_DEVICE_DISCONNECTED` while our cache still holds audio endpoints,
        // bail out to a full scan so `meter::note` drops the stale endpoints immediately.
        if away && entry.sound_count > 0 {
            return None;
        }
        let connected_whole = match devnode_property(devinst, &DEVPKEY_CONTAINER_IS_CONNECTED) {
            Some(Property::Boolean(said)) => Some(said),
            _ => None,
        };
        let (connected, connected_by) = connection(entry.transport, connected_whole, away, entry.sound_count, is_present, problem);
        let connected_since = if connected == Some(true) { entry.sound_arrived_min } else { None };

        let mut heard = entry.heard.clone();
        let (batteries, battery_source, lowest) = if connected == Some(true) {
            let mut best: Option<(usize, Vec<Battery>)> = None;
            heard.clear();
            let mut read_key = |child: DEVINST, key: usize| -> bool {
                let Some(prop) = devnode_property(child, &CHARGE_KEYS[key]) else { return false };
                let levels = charges(&prop);
                if levels.is_empty() {
                    return false;
                }
                let names = (key == 0)
                    .then(|| devnode_property(child, &DEVPKEY_BLUETOOTH_BATTERY_NAME))
                    .and_then(|property| match property {
                        Some(Property::Strings(names)) => Some(names),
                        _ => None,
                    });
                let found = batteries_of(&levels, names.as_deref());
                let has_battery = !found.is_empty();
                if has_battery {
                    let better = match &best {
                        None => true,
                        Some((best_key, best_list)) => (Reverse(levels.len()), key) < (Reverse(best_list.len()), *best_key),
                    };
                    if better {
                        best = Some((key, found));
                    }
                }
                if key == 1 && let Some(Property::Filetime(time)) = devnode_property(child, &DEVPKEY_HANDSFREE_CHARGE_TIME) {
                    heard.push(time);
                }
                has_battery
            };
            if !entry.charge_sources.is_empty() {
                let mut any_found = false;
                for (node_wide, key) in &entry.charge_sources {
                    let Some(child) = locate_devnode(node_wide) else {
                        return None;
                    };
                    if read_key(child, *key) {
                        any_found = true;
                    }
                }
                // If all known charge sources stopped reporting while connected, fall back to a full scan.
                if !any_found {
                    return None;
                }
            } else {
                for node_wide in &entry.charge_nodes {
                    let Some(child) = locate_devnode(node_wide) else {
                        return None;
                    };
                    for key in 0..CHARGE_KEYS.len() {
                        read_key(child, key);
                    }
                }
            }
            match best {
                Some((key, list)) => {
                    let lowest = list.iter().map(|b| b.level).min();
                    (list, CHARGE_NAMES[key].1, lowest)
                }
                None => (Vec::new(), BatterySource::None, None),
            }
        } else {
            (Vec::new(), BatterySource::None, None)
        };
        let reports_battery = !batteries.is_empty();
        let last_connected = match devnode_property(devinst, &DEVPKEY_BLUETOOTH_LAST_CONNECTED_TIME) {
            Some(Property::Filetime(time)) if time != 0 => Some(local_filetime(time)),
            _ => None,
        }
        .into_iter()
        .chain(heard.iter().copied().filter(|time| *time != 0))
        .max()
        .map(filetime_to_unix);

        devices.push(Device {
            id: entry.id.clone(),
            name: entry.name.clone(),
            address: entry.address.clone(),
            transport: entry.transport,
            is_audio: entry.is_audio,
            connected,
            connected_by,
            reports_battery,
            battery_source,
            batteries,
            lowest,
            last_connected,
            connected_since,
            class_of_device: entry.class_of_device,
            instance_id: entry.instance_id.clone(),
            services: entry.services.clone(),
            report: Vec::new(),
        });
    }
    // Re-sort in case connection state changed between cached devices.
    devices.sort_by(|a, b| {
        b.is_audio.cmp(&a.is_audio).then_with(|| (a.connected == Some(true)).cmp(&(b.connected == Some(true))).reverse()).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    // Verify no topology event occurred mid-read.
    if crate::changes::epoch() != epoch {
        return None;
    }
    Some(Snapshot { devices, bluetooth_available: cache.bluetooth_available, scanned_at: None, scan_ms: Some(started.elapsed().as_secs_f32() * 1000.0), windows: windows_version() })
}

/// Reads every paired Bluetooth device once, using the fast `cfgmgr32` path when PnP topology is unchanged.
pub fn scan() -> Snapshot {
    if let Some(fast) = scan_fast() {
        return fast;
    }
    scan_with(false)
}

/// Forces a full SetupAPI enumeration and refreshes the topology cache (used by explicit manual refresh).
pub fn scan_fresh() -> Snapshot {
    scan_with(false)
}

/// Reads every paired Bluetooth device once, optionally building the verbose per-device
/// diagnostic lines (`include_report` is true only when `diagnose()` asks for a report).
fn scan_with(include_report: bool) -> Snapshot {
    let started = Instant::now();
    let epoch_before = crate::changes::epoch();

    // Every node on the machine that names a Bluetooth device, by the device, and the device each of them is for, by the node.
    let mut nodes_of: HashMap<String, Nodes> = HashMap::new();
    let mut device_of_node: HashMap<String, String> = HashMap::new();
    for enumerator in NODE_ENUMERATORS {
        with_enumerated(enumerator, true, |node| -> Option<()> {
            let instance_id = node.instance_id()?;
            // Parse the address from the instance id in memory first (~50 ns); only query the kernel property
            // when the id itself does not carry an address (e.g. `BTHHFENUM\BTHHFPAUDIO\...`).
            let address = address_in(&instance_id).or_else(|| {
                node.property(&DEVPKEY_BLUETOOTH_DEVICE_ADDRESS)
                    .and_then(|property| property.as_str().map(|s| s.trim().to_ascii_uppercase()))
                    .filter(|addr| is_address(addr))
            })?;
            device_of_node.insert(instance_id.to_ascii_uppercase(), address.clone());
            let kind = service_of(&instance_id);
            let nodes = nodes_of.entry(address).or_default();
            nodes.count += 1;
            if !include_report {
                nodes.node_ids.push(wide(&instance_id));
            }
            if include_report && nodes.first.len() < 12 {
                nodes.first.push(format!("{instance_id}  [{kind}]"));
            }
            if kind != "device" && kind != "other" && !nodes.kinds.contains(&kind) {
                nodes.kinds.push(kind);
            }
            for (key, property_key) in CHARGE_KEYS.iter().enumerate() {
                let (levels, kept_node, kept_raw) = if include_report {
                    let Some((ty, buffer)) = node.property_raw(property_key) else { continue };
                    let levels = Property::parse(ty, &buffer).map(|property| charges(&property)).unwrap_or_default();
                    (levels, instance_id.clone(), describe(ty, &buffer))
                } else {
                    let Some(prop) = node.property(property_key) else { continue };
                    (charges(&prop), String::new(), String::new())
                };
                let names = (key == 0)
                    .then(|| node.property(&DEVPKEY_BLUETOOTH_BATTERY_NAME))
                    .and_then(|property| match property {
                        Some(Property::Strings(names)) => Some(names),
                        _ => None,
                    });
                if !include_report && !batteries_of(&levels, names.as_deref()).is_empty() {
                    if let Some(node_wide) = nodes.node_ids.last() {
                        nodes.charge_sources.push((node_wide.clone(), key));
                    }
                }
                nodes.kept.push(Kept { key, levels, names, node: kept_node, raw: kept_raw });
                if key == 1 && let Some(Property::Filetime(time)) = node.property(&DEVPKEY_HANDSFREE_CHARGE_TIME) {
                    nodes.heard.push(time);
                }
            }
            None
        });
    }

    // The sound endpoints on the machine now: a Classic audio device has them while it is connected and loses them when it disconnects.
    let sounds: Vec<Sound> = with_devices_in(&GUID_DEVCLASS_AUDIOENDPOINT, true, |endpoint| {
        let instance_id = endpoint.instance_id()?;
        let text = |property: Option<Property>| property.and_then(|property| property.as_str().map(str::to_owned));
        let parent = text(endpoint.property(&DEVPKEY_DEVICE_PARENT));
        // Under a node of a device's (found by the node even where its id names the device in no part of it).
        let device = parent.as_deref().and_then(|parent| device_of_node.get(&parent.to_ascii_uppercase()).cloned().or_else(|| address_in(parent)));
        let container = match endpoint.property(&DEVPKEY_PNP_CONTAINER_ID) {
            Some(Property::Guid(id)) => Some(id.to_hex()),
            _ => None,
        };
        // By UTC, as the system's own property is written (seen while a device was connected: its endpoints said the moment it had connected, not hours off).
        let arrived = match endpoint.property(&DEVPKEY_DEVICE_LAST_ARRIVAL_DATE) {
            Some(Property::Filetime(time)) if time != 0 => Some(filetime_to_unix(time)),
            _ => None,
        };
        Some(Sound { instance_id, parent, device, container, arrived })
    });

    // What each device's sound endpoints are, for reading their sound (`meter`): the device by its address, as TSX knows it, and the device nodes of its endpoints.
    let mut endpoints: Vec<(String, Vec<String>)> = Vec::new();
    let mut cached_devices: Vec<CachedDevice> = Vec::new();
    let mut bluetooth_available = false;
    let mut devices = with_devices_in(&GUID_DEVCLASS_BLUETOOTH, false, |node| {
        bluetooth_available = true;
        let instance_id = node.instance_id()?;
        let id = device_address(&instance_id)?;
        let transport = if instance_id.starts_with("BTHLEDEVICE") { Transport::Le } else { Transport::Classic };
        let address = id.to_ascii_uppercase();
        let text = |key: &DEVPROPKEY| node.property(key).and_then(|p| p.as_str().map(str::to_owned)).filter(|text| !text.trim().is_empty());
        // Its own name, else the one the person gave it, else its address:
        // the kind of device ("Bluetooth Device") tells two earbuds apart not at all.
        let name = text(&DEVPKEY_NAME).or_else(|| text(&DEVPKEY_DEVICE_FRIENDLY_NAME)).unwrap_or_else(|| address.clone());
        let class_of_device = u32_of(&node, &DEVPKEY_BLUETOOTH_CLASS_OF_DEVICE);
        let is_audio = class_of_device.is_none_or(|class| major_class(class) == 4);
        let container = match node.property(&DEVPKEY_PNP_CONTAINER_ID) {
            Some(Property::Guid(id)) => Some(id.to_hex()),
            _ => None,
        };
        let problem = u32_of(&node, &DEVPKEY_DEVICE_PROBLEM_CODE).filter(|code| *code != 0);
        let is_present = matches!(node.property(&DEVPKEY_DEVICE_IS_PRESENT), Some(Property::Boolean(true)));
        // Away, as its driver says of its node.
        let away = u32_of(&node, &DEVPKEY_DEVICE_DEVNODE_STATUS).is_some_and(reported_away);

        let nodes = nodes_of.remove(&address).unwrap_or_default();
        // When it was last with the computer: when it last connected, as Windows notes it, or else when a node last heard it say its charge. The two are not written alike: the moment of the connection is noted by the clock of the zone the computer is in (so `local_filetime` says it as the moment it was), and what a node heard is by UTC, as a FILETIME usually is (seen while a device was connected and reporting: it read as the moment itself).
        let last_connected = match node.property(&DEVPKEY_BLUETOOTH_LAST_CONNECTED_TIME) {
            Some(Property::Filetime(time)) if time != 0 => Some(local_filetime(time)),
            _ => None,
        }
        .into_iter()
        // A note that is no time at all (0) would read as 1970: it goes without being compared.
        .chain(nodes.heard.iter().copied().filter(|time| *time != 0))
        .max()
        .map(filetime_to_unix);
        // Whether Windows says of the earbuds, all their nodes together, that
        // they are connected: it says nothing of the kind on some Windows.
        let connected_whole = match node.property(&DEVPKEY_CONTAINER_IS_CONNECTED) {
            Some(Property::Boolean(said)) => Some(said),
            _ => None,
        };
        // The sound endpoints that are its own: under one of its nodes, or in the physical device Windows files it in.
        let own_sounds: Vec<&Sound> = sounds.iter().filter(|sound| sound.device.as_deref() == Some(address.as_str()) || container.as_ref().is_some_and(|container| sound.container.as_ref() == Some(container))).collect();
        let (connected, connected_by) = connection(transport, connected_whole, away, own_sounds.len(), is_present, problem);
        let sound_arrived_min = own_sounds.iter().filter_map(|sound| sound.arrived).fold(None, |first: Option<f64>, at| Some(first.map_or(at, |first| first.min(at))));
        // When this connection began: when the first of its sound endpoints of it arrived. Only while it is connected: an endpoint that stayed says of the connection before.
        let connected_since = if connected == Some(true) { sound_arrived_min } else { None };
        // What was kept of its charge is its charge only while it is
        // connected: a node keeps the last one it heard beyond the connection
        // that heard it.
        let charge = nodes.charge();
        let (batteries, battery_source, lowest) = match (connected, charge) {
            (Some(true), Some(kept)) => {
                let batteries = batteries_of(&kept.levels, kept.names.as_deref());
                let lowest = batteries.iter().map(|battery| battery.level).min();
                (batteries, CHARGE_NAMES[kept.key].1, lowest)
            }
            _ => (Vec::new(), BatterySource::None, None),
        };
        let reports_battery = !batteries.is_empty();

        // What was read of it, for a report: only formatted when `diagnose()` asks for one.
        let report = if include_report {
            let mut lines = vec![
                format!("node {instance_id}: present={is_present} problem={}", problem.map(|code| code.to_string()).unwrap_or_else(|| "none".into())),
                format!("class of device: {}", class_of_device.map(|class| format!("{class:#08x}")).unwrap_or_else(|| "none".into())),
                format!("container: {}", container.as_deref().unwrap_or("none")),
                format!("connected as a whole, as Windows says: {}", connected_whole.map(|said| said.to_string()).unwrap_or_else(|| "not said".into())),
                format!("its driver says of its node that it is away: {}", if away { "yes" } else { "no" }),
                format!("sound endpoints of it: {}", own_sounds.len()),
                format!("connected since, by its first sound endpoint's arrival: {}", connected_since.map(|since| format!("{since:.0}")).unwrap_or_else(|| "not said".into())),
                format!("nodes on the machine naming it: {}{}", nodes.count, nodes.kinds.iter().map(|kind| format!(" {kind}")).collect::<String>()),
            ];
            lines.extend(nodes.first.iter().map(|line| format!("  {line}")));
            lines.extend(own_sounds.iter().map(|sound| format!("  sound endpoint {}, under {}", sound.instance_id, sound.parent.as_deref().unwrap_or("nothing"))));
            if nodes.kept.is_empty() {
                lines.push(format!(
                    "charge: none of these on any node: {}",
                    CHARGE_NAMES.iter().map(|(name, _)| *name).collect::<Vec<_>>().join("; ")
                ));
            } else {
                // The key listened to is marked, and said to be of an earlier
                // connection where the device is not connected.
                let kept_then = if connected == Some(true) { "" } else { " (kept from an earlier connection: the device is not connected now)" };
                lines.extend(nodes.kept.iter().map(|kept| {
                    let listened = Some(kept.key) == charge.map(|kept| kept.key);
                    format!("charge{} {} = {} on {}{}", if listened { "*" } else { "" }, CHARGE_NAMES[kept.key].0, kept.raw, kept.node, if listened { kept_then } else { "" })
                }));
            }
            lines
        } else {
            Vec::new()
        };

        let pretty = pretty_address(&address);
        let services: Vec<String> = nodes.kinds.iter().map(|kind| kind.to_string()).collect();
        if !include_report {
            cached_devices.push(CachedDevice {
                id: id.clone(),
                name: name.clone(),
                address: pretty.clone(),
                transport,
                is_audio,
                class_of_device,
                instance_id: instance_id.clone(),
                instance_id_wide: wide(&instance_id),
                services: services.clone(),
                sound_count: own_sounds.len(),
                sound_arrived_min,
                charge_nodes: nodes.node_ids,
                charge_sources: nodes.charge_sources,
                heard: nodes.heard,
            });
        }
        endpoints.push((id.clone(), own_sounds.iter().map(|sound| sound.instance_id.clone()).collect()));
        Some(Device {
            id,
            name,
            address: pretty,
            transport,
            is_audio,
            connected,
            connected_by,
            reports_battery,
            battery_source,
            batteries,
            lowest,
            last_connected,
            connected_since,
            class_of_device,
            instance_id,
            services,
            report,
        })
    });
    crate::meter::note(endpoints);
    if !include_report && crate::changes::epoch() == epoch_before {
        *TOPOLOGY_CACHE.lock().unwrap_or_else(PoisonError::into_inner) = Some(CachedTopology {
            epoch: epoch_before,
            built_at: Instant::now(),
            bluetooth_available,
            devices: cached_devices,
        });
    }
    // Audio first, then what is connected, then by name.
    devices.sort_by(|a, b| {
        b.is_audio.cmp(&a.is_audio).then_with(|| (a.connected == Some(true)).cmp(&(b.connected == Some(true))).reverse()).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Snapshot { devices, bluetooth_available, scanned_at: None, scan_ms: Some(started.elapsed().as_secs_f32() * 1000.0), windows: windows_version() }
}

/// The most nodes of one device the report reads in full: its own node, and the first of its profiles' (a Classic audio device named by six nodes reads as three or four hundred lines, which is more than an issue wants).
const REPORTED_NODES: usize = 4;

/// Everything Windows says of the paired devices, as the text of a report
/// from a machine where a reading looks wrong: what a reading reads of each,
/// then what every node that names it keeps under every key a report knows
/// to ask for. It reads far more than a reading does, so it is made when
/// asked for, and never with the readings.
///
/// A report goes out of the computer, to be pasted into an issue: nothing
/// in it is an address. Each device stands as "device 1", "device 2", and
/// where its address was written, in a line or inside a node's id, one made
/// up for the report stands instead: the same one wherever it was the same
/// address, so that the nodes a device has still read as its own. What
/// tells of the computer (its name, its user's name, a folder of theirs) is
/// in no key a report asks for; a radio is told by its ids and its driver
/// alone, never by its own devices' instance ids, which can carry a serial.
pub fn diagnose() -> String {
    let snapshot = scan_with(true);
    let mut lines = vec![
        format!("EarBuddy report · Windows {} · read in {} ms", snapshot.windows.as_deref().unwrap_or("unknown"), snapshot.scan_ms.map(|ms| ms.round().to_string()).unwrap_or_else(|| "?".into())),
        format!("bluetooth available: {}", snapshot.bluetooth_available),
    ];
    lines.extend(adapters());
    lines.push(String::new());
    lines.push(format!("devices: {}", snapshot.devices.len()));
    for (at, device) in snapshot.devices.iter().enumerate() {
        let transport = if matches!(device.transport, Transport::Le) { "Bluetooth LE" } else { "Bluetooth Classic" };
        lines.push(String::new());
        lines.push(format!("== device {} · {} ({}, {})", at + 1, device.name, transport, if device.is_audio { "audio" } else { "not audio" }));
        lines.extend(device.report.iter().cloned());
        lines.extend(read_in_full(device));
    }
    without_addresses(&lines.join("\n"), &snapshot.devices)
}

/// `text` as a report says it: where the address of a device was written, in
/// a line or inside a node's id, one made up for the report stands instead,
/// the same one wherever it was the same address, so that the nodes a device
/// has still read as its own.
fn without_addresses(text: &str, devices: &[Device]) -> String {
    let mut text = text.to_owned();
    for (at, device) in devices.iter().enumerate() {
        text = text.replace(device.address.as_str(), &format!("AA:00:00:00:00:{:02X}", at + 1)).replace(device.id.trim(), &format!("AA0000000000{:02X}", at + 1));
    }
    text
}

/// The Bluetooth radios of this computer, as a report tells of them: for each, its maker's name, its driver's provider, version and date, and the ids it is known by (a USB or PCI vendor and device), which say what kind of radio it is. Not its instance id or its name: the first can carry a serial number, the other what the computer is called.
fn adapters() -> Vec<String> {
    let text = |node: &DeviceNode<'_>, key: &DEVPROPKEY| node.property(key).and_then(|property| property.as_str().map(str::to_owned)).filter(|text| !text.trim().is_empty());
    // Of an id such as `pci\ven_8087&dev_0026…`, the vendor's and the device's numbers alone: what kind of radio it is.
    let ids_of = |id: &str| -> Vec<String> {
        id.split(['&', '\\'])
            .filter_map(|part| part.trim().split_once('_'))
            .filter(|(name, _)| name.eq_ignore_ascii_case("vid") || name.eq_ignore_ascii_case("pid") || name.eq_ignore_ascii_case("ven") || name.eq_ignore_ascii_case("dev"))
            .map(|(name, value)| format!("{}_{}", name.to_ascii_uppercase(), value))
            .collect()
    };
    let mut lines = Vec::new();
    with_devices_in(&GUID_DEVCLASS_BLUETOOTH, true, |node| -> Option<()> {
        let instance_id = node.instance_id()?;
        // A radio hangs off the USB or the PCI bus; under "BTH" is the stack every device goes through.
        if instance_id.starts_with("BTH\\") {
            return None;
        }
        // What has no vendor's number is no radio of its own but a node the stack puts under others (its root, its enumerators).
        if !text(&node, &DEVPKEY_DEVICE_MATCHING_DEVICE_ID).is_some_and(|id| ids_of(&id).len() >= 2) && ids_of(&instance_id).len() < 2 {
            return None;
        }
        let made_by = [text(&node, &DEVPKEY_DEVICE_MANUFACTURER).unwrap_or_default(), text(&node, &DEVPKEY_DEVICE_DRIVER_PROVIDER).unwrap_or_default()]
            .into_iter()
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join("; ");
        let version = text(&node, &DEVPKEY_DEVICE_DRIVER_VERSION).unwrap_or_default();
        let date = match node.property(&DEVPKEY_DEVICE_DRIVER_DATE) {
            Some(Property::Filetime(time)) => format!(" ({})", date_of(filetime_to_unix(time) as u64)),
            _ => String::new(),
        };
        lines.push(format!("bluetooth adapter: {made_by} · driver {version}{date}"));
        let ids = text(&node, &DEVPKEY_DEVICE_MATCHING_DEVICE_ID).map(|id| ids_of(&id)).unwrap_or_else(|| ids_of(&instance_id));
        if !ids.is_empty() {
            lines.push(format!("  its ids: {}", ids.join("&")));
        }
        None
    });
    if lines.is_empty() {
        lines.push("bluetooth adapter: none on the machine now".into());
    }
    lines
}

/// A moment (Unix seconds) as its date by UTC, `YYYY-MM-DD`.
fn date_of(seconds: u64) -> String {
    // Days since 1970-01-01 to a date, as Howard Hinnant's calendar writes it.
    let days = (seconds / 86_400) as i64;
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let day_of_era = z - era * 146_097;
    let year_of_era = (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month + 2) / 5 + 1;
    let month = if month < 10 { month + 3 } else { month - 9 };
    format!("{:04}-{:02}-{:02}", if month <= 2 { year + 1 } else { year }, month, day)
}

/// The keys a report asks of a node: those Windows documents, those a charge
/// is known to be kept under, and the first ids of each set those are in,
/// where one more may be. Windows lists none of a node's keys by itself.
fn report_keys() -> Vec<(&'static str, DEVPROPKEY)> {
    let mut keys: Vec<(&'static str, DEVPROPKEY)> = crate::devkeys::DOCUMENTED.iter().copied().collect();
    keys.extend(CHARGE_NAMES.iter().enumerate().map(|(at, (name, _))| (*name, CHARGE_KEYS[at])));
    let sets = [DEVPKEY_BLUETOOTH_DEVICE_ADDRESS.fmtid, CHARGE_KEYS[0].fmtid, CHARGE_KEYS[1].fmtid, CHARGE_KEYS[2].fmtid, CHARGE_KEYS[3].fmtid];
    for set in sets {
        for pid in 1..=64 {
            keys.push(("", key(set, pid)));
        }
    }
    // The first of each key keeps its name: a documented one, then a charge's.
    let mut seen: HashMap<(u32, u16, u16, [u8; 8], u32), ()> = HashMap::new();
    keys.into_iter().filter(|(_, key)| seen.insert((key.fmtid.Data1, key.fmtid.Data2, key.fmtid.Data3, key.fmtid.Data4, key.pid), ()).is_none()).collect()
}

/// What the nodes that name the device keep, each node under its id.
fn read_in_full(device: &Device) -> Vec<String> {
    let address = device.id.trim().to_ascii_uppercase();
    let keys = report_keys();
    let mut lines: Vec<String> = Vec::new();
    let mut read = 0usize;
    let mut say = |node: &DeviceNode<'_>, instance_id: String| {
        read += 1;
        if read > REPORTED_NODES {
            return;
        }
        lines.push(format!("properties of {instance_id}:"));
        let mut said: Vec<String> = keys
            .iter()
            .filter_map(|(name, key)| {
                let (ty, bytes) = node.property_raw(key)?;
                let named = if name.is_empty() { String::new() } else { format!("   [{name}]") };
                Some(format!("  {} {}: {}{}", key.fmtid.to_hex(), key.pid, said(ty, &bytes), named))
            })
            .collect();
        if said.is_empty() {
            said.push("  (none of the keys a report asks for)".into());
        }
        lines.extend(said);
    };
    // Its own node, among all the Bluetooth devices, on the machine or remembered.
    with_devices_in(&GUID_DEVCLASS_BLUETOOTH, false, |node| -> Option<()> {
        let instance_id = node.instance_id()?;
        if instance_id == device.instance_id {
            say(&node, instance_id);
        }
        None
    });
    // The nodes of its profiles and interfaces, on the machine now.
    for enumerator in NODE_ENUMERATORS {
        with_enumerated(enumerator, true, |node| -> Option<()> {
            let instance_id = node.instance_id()?;
            let found = node
                .property(&DEVPKEY_BLUETOOTH_DEVICE_ADDRESS)
                .and_then(|property| property.as_str().map(str::to_owned))
                .or_else(|| address_in(&instance_id))?;
            if found.trim().to_ascii_uppercase() == address && instance_id != device.instance_id {
                say(&node, instance_id);
            }
            None
        });
    }
    if read > REPORTED_NODES {
        lines.push(format!("  … and {} more nodes", read - REPORTED_NODES));
    }
    lines
}

/// A property as a line of a report says it: in words where it reads as
/// something, as its type and bytes where it does not.
fn said(ty: DEVPROPTYPE, buffer: &[u8]) -> String {
    let line = |text: &str| text.chars().map(|c| if c.is_control() { ' ' } else { c }).take(96).collect::<String>();
    match Property::parse(ty, buffer) {
        Some(Property::String(text)) => format!("\"{}\"", line(&text)),
        Some(Property::Strings(texts)) => texts.iter().map(|text| format!("\"{}\"", line(text))).collect::<Vec<_>>().join(", "),
        Some(Property::U32(number)) => number.to_string(),
        Some(Property::Signed(number)) => number.to_string(),
        Some(Property::Boolean(value)) => value.to_string(),
        Some(Property::Filetime(time)) => format!("filetime {time}"),
        Some(Property::Guid(id)) => id.to_hex(),
        _ => describe(ty, buffer),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_address_of_a_device_node() {
        assert_eq!(device_address("BTHENUM\\DEV_A1B2C3D4E5F6\\7&3025E752&0&BLUETOOTHDEVICE_A1B2C3D4E5F6").as_deref(), Some("A1B2C3D4E5F6"));
        assert_eq!(device_address("BTHLEDEVICE\\DEV_001122334455\\7&1&2").as_deref(), Some("001122334455"));
        // A service of a device, the radio's driver and an unrelated device.
        assert_eq!(device_address("BTHENUM\\{0000110C-0000-1000-8000-00805F9B34FB}_VID&0001\\7&0&A1B2C3D4E5F6_C00000000"), None);
        assert_eq!(device_address("BTH\\MS_BTHBRB\\6&1&1"), None);
        assert_eq!(device_address("USB\\VID_0BDA&PID_4853\\0"), None);
    }

    #[test]
    fn names_the_device_of_any_of_its_nodes() {
        // The device's own.
        assert_eq!(address_in("BTHENUM\\DEV_A1B2C3D4E5F6\\7&3025E752&0&BLUETOOTHDEVICE_A1B2C3D4E5F6").as_deref(), Some("A1B2C3D4E5F6"));
        assert_eq!(address_in("BTHLEDEVICE\\DEV_001122334455\\7&1&2").as_deref(), Some("001122334455"));
        // A service's: the address ends the instance, before its flags.
        assert_eq!(address_in("BTHENUM\\{0000110C-0005-1000-8000-00805F9B34FB}_LOCALMFG&005D\\7&3025E752&0&A1B2C3D4E5F6_C00000000").as_deref(), Some("A1B2C3D4E5F6"));
        assert_eq!(address_in("BTHENUM\\{0000111E-0000-1000-8000-00805F9B34FB}_VID&000105D6_PID&000A\\7&3025E752&0&6A7B8C9D0E1F_C00000000").as_deref(), Some("6A7B8C9D0E1F"));
        // What has no address of a device in it.
        assert_eq!(address_in("BTHHFENUM\\BTHHFPAUDIO\\8&A75D9FD&5&97"), None);
        assert_eq!(address_in("BTH\\MS_BTHBRB\\6&1&1"), None);
        assert_eq!(address_in("BTHENUM\\{0000110C-0000-1000-8000-00805F9B34FB}_VID&0001\\7&0&ZZZZZZZZZZZZ_C00000000"), None);
        assert_eq!(address_in("USB\\VID_0BDA&PID_4853\\0"), None);
    }

    #[test]
    fn says_what_a_node_is_for() {
        assert_eq!(service_of("BTHENUM\\DEV_A1B2C3D4E5F6\\7&3025E752&0&BLUETOOTHDEVICE_A1B2C3D4E5F6"), "device");
        assert_eq!(service_of("BTHENUM\\{0000110B-0000-1000-8000-00805F9B34FB}_LOCALMFG&005D\\7&3025E752&0&A1B2C3D4E5F6_C00000000"), "audio");
        assert_eq!(service_of("BTHENUM\\{0000110C-0000-1000-8000-00805F9B34FB}_LOCALMFG&005D\\7&3025E752&0&A1B2C3D4E5F6_C00000000"), "avrcp");
        assert_eq!(service_of("BTHENUM\\{0000111E-0000-1000-8000-00805F9B34FB}_VID&000105D6_PID&000A\\7&3025E752&0&6A7B8C9D0E1F_C00000000"), "hands-free");
        assert_eq!(service_of("BTHENUM\\{00001101-0000-1000-8000-00805F9B34FB}_VID&000105D6_PID&000A\\7&1AD807C&0&6A7B8C9D0E1F_C00000000"), "serial");
        assert_eq!(service_of("BTHENUM\\{FE010000-1234-5678-ABCD-00805F9B34FB}_VID&000105D6_PID&000A\\7&3025E60&0&6A7B8C9D0E1F_C00000000"), "other");
        assert_eq!(service_of("BTHHFENUM\\BTHHFPAUDIO\\8&A75D9FD&5&97"), "hands-free");
        assert_eq!(service_of("BTHLEDEVICE\\DEV_001122334455\\7&1&2"), "device");
    }

    #[test]
    fn writes_an_address_for_people() {
        assert_eq!(pretty_address("A1B2C3D4E5F6"), "A1:B2:C3:D4:E5:F6");
    }

    #[test]
    fn sorts_roles_by_name_and_position() {
        assert_eq!(Battery::new(Some("Left".into()), 50).role, crate::model::BatteryRole::Left);
        assert_eq!(Battery::new(Some("右耳".into()), 50).role, crate::model::BatteryRole::Right);
        assert_eq!(Battery::new(None, 50).role, crate::model::BatteryRole::Unnamed);
        // A charging case is told by its name, and is no earbud.
        assert!(Battery::is_case("Charging Case") && Battery::is_case("充电盒") && Battery::is_case("耳机仓"));
        assert!(!Battery::is_case("Left") && !Battery::is_case("Speaker"));
    }

    #[test]
    fn takes_audio_as_major_class_four() {
        // 0x240404: a wearable headset with the rendering service.
        assert_eq!(major_class(0x240404), 4);
        assert_eq!(major_class(0x002580), 5);
    }

    #[test]
    fn reads_a_charge_however_it_is_kept() {
        assert_eq!(charges(&Property::Bytes(vec![80, 90, 100])), [80, 90, 100]);
        assert_eq!(charges(&Property::Bytes(vec![80])), [80]);
        assert_eq!(charges(&Property::U32(75)), [75]);
        assert_eq!(charges(&Property::Signed(75)), [75]);
        assert_eq!(charges(&Property::String("80%".into())), [80]);
        assert_eq!(charges(&Property::String("no charge said".into())), Vec::<u32>::new());
        assert_eq!(charges(&Property::Strings(vec!["Left: 80%".into(), "Right 75%".into()])), [80, 75]);
        assert_eq!(charges(&Property::Boolean(true)), Vec::<u32>::new());
        // A battery the device itself does not know reads 0, and a charging case is no earbud: neither is a reading, and its name goes with it.
        let names = vec!["Left".to_owned(), "Right".to_owned(), "Case".to_owned()];
        let named = |levels: &[u32]| batteries_of(levels, Some(&names)).iter().map(|battery| (battery.name.clone(), battery.level)).collect::<Vec<_>>();
        assert_eq!(named(&[80, 0, 100]), [(Some("Left".into()), 80)]);
        assert_eq!(named(&[80, 75, 100]), [(Some("Left".into()), 80), (Some("Right".into()), 75)]);
        // Names that are not as many as charges name nothing.
        assert_eq!(batteries_of(&[80, 75], Some(&names[..1])).iter().map(|battery| battery.name.clone()).collect::<Vec<_>>(), [None, None]);
        assert!(batteries_of(&[0, 101], None).is_empty());
    }

    fn kept(key: usize, levels: &[u8], node: &str) -> Kept {
        Kept { key, levels: levels.iter().map(|&level| u32::from(level)).collect(), names: None, node: node.into(), raw: String::new() }
    }

    #[test]
    fn listens_to_the_fullest_key_that_says_a_charge() {
        let mut nodes = Nodes::default();
        assert!(nodes.charge().is_none());
        nodes.kept = vec![kept(1, &[80], "hands-free"), kept(0, &[80, 90, 100], "own")];
        assert_eq!(nodes.charge().map(|kept| (kept.key, kept.node.as_str())), Some((0, "own")), "the list that says the most");
        // One charge each: the first key in the order of the keys, not the first read.
        nodes.kept = vec![kept(3, &[80], "first"), kept(1, &[80], "hands-free")];
        assert_eq!(nodes.charge().map(|kept| (kept.key, kept.node.as_str())), Some((1, "hands-free")));
        // A key that is there and says nothing is passed over.
        nodes.kept = vec![kept(0, &[0], "own"), kept(1, &[], "hands-free")];
        assert!(nodes.charge().is_none());
    }

    #[test]
    fn reads_away_from_a_node_s_flags() {
        // The lowest bits say it is started and has its driver; `0x0200_0000` that the driver reports it away.
        assert!(!reported_away(0x0180_600A), "a device that is connected");
        assert!(reported_away(0x0380_600A), "a device that is paired and switched off");
        assert!(!reported_away(0));
    }

    #[test]
    fn tells_a_connection_by_what_says_it() {
        use crate::model::ConnectedBy::{Container, Driver, Nothing, Present, Sound};
        // A pair of earbuds that is away: its driver says so of its node, there is no sound of it, and nothing is said of it as a whole.
        assert_eq!(connection(Transport::Classic, None, true, 0, true, None), (Some(false), Nothing));
        // Even while lingering HFP/audio endpoint nodes have not finished disappearing from SetupAPI, `DN_DEVICE_DISCONNECTED` means away immediately.
        assert_eq!(connection(Transport::Classic, None, true, 2, true, None), (Some(false), Nothing));
        // Connected, with its sound endpoints: what a connection leaves.
        assert_eq!(connection(Transport::Classic, None, false, 2, true, None), (Some(true), Sound));
        // Where Windows says of the earbuds as a whole, that is heard before what they have.
        assert_eq!(connection(Transport::Classic, Some(true), false, 0, true, None), (Some(true), Container));
        assert_eq!(connection(Transport::Classic, Some(false), false, 0, true, None), (Some(false), Nothing));
        // An LE device is connected while its node is there and is not a phantom, and its driver does not report it away.
        assert_eq!(connection(Transport::Le, None, false, 0, true, None), (Some(true), Present));
        assert_eq!(connection(Transport::Le, None, false, 0, true, Some(CM_PROB_PHANTOM)), (Some(false), Nothing));
        assert_eq!(connection(Transport::Le, None, false, 0, false, None), (Some(false), Nothing));
        assert_eq!(connection(Transport::Le, None, true, 0, true, None), (Some(false), Nothing));
        // A node only remembered is of a device that is away.
        assert_eq!(connection(Transport::Classic, None, false, 0, false, None), (Some(false), Nothing));
        // Paired, its node on the machine, and nothing saying it is away, though no sound of it is in use: connected (a Classic device that has no sound).
        assert_eq!(connection(Transport::Classic, None, false, 0, true, None), (Some(true), Driver));
    }

    /// A report goes out of the computer, so no address of a device is left in it, wherever it was written. Checked on made-up devices: a machine may have none paired, as one that runs the tests for a change.
    #[test]
    fn a_report_tells_no_address_of_a_device() {
        let device = |id: &str, address: &str| Device {
            id: id.into(),
            name: "Soundbuds".into(),
            address: address.into(),
            transport: Transport::Classic,
            is_audio: true,
            connected: Some(true),
            connected_by: crate::model::ConnectedBy::Container,
            reports_battery: true,
            battery_source: BatterySource::Device,
            batteries: Vec::new(),
            lowest: None,
            last_connected: None,
            connected_since: None,
            class_of_device: None,
            instance_id: format!(r"BTHENUM\DEV_{id}\7&1"),
            services: Vec::new(),
            report: Vec::new(),
        };
        let first = device("AABBCCDDEEFF", "AA:BB:CC:DD:EE:FF");
        let second = device("112233445566", "11:22:33:44:55:66");
        // As Windows writes the address, inside a node's id, and as a report writes it for people.
        let said = [
            "== device 1 · Soundbuds (Bluetooth Classic, audio)",
            r"node BTHENUM\DEV_AABBCCDDEEFF\7&1: present=true problem=none",
            r"charge* = 80 on BTHHFENUM\BTHHFAUD\7&1&AABBCCDDEEFF_C00000000",
        ]
        .join("\n");
        // In a line of a node's id and in a line of a charge alike: one made up for the device, so that its nodes still read as its own.
        assert_eq!(
            without_addresses(&said, &[first.clone(), second.clone()]),
            [
                "== device 1 · Soundbuds (Bluetooth Classic, audio)",
                r"node BTHENUM\DEV_AA000000000001\7&1: present=true problem=none",
                r"charge* = 80 on BTHHFENUM\BTHHFAUD\7&1&AA000000000001_C00000000",
            ]
            .join("\n")
        );
        // Each device as one of its own, by its number.
        assert_eq!(
            without_addresses("for people: 11:22:33:44:55:66, as Windows writes it: 112233445566", &[first, second]),
            "for people: AA:00:00:00:00:02, as Windows writes it: AA000000000002"
        );
    }

    /// When PnP notifications are active and topology is unchanged, `scan_fast()` returns
    /// the exact same devices as a full SetupAPI scan.
    #[test]
    fn fast_scan_matches_full_scan_exactly() {
        let _ = crate::changes::listen();
        let full = scan_fresh();
        if let Some(fast) = scan_fast() {
            assert_eq!(fast.bluetooth_available, full.bluetooth_available);
            assert_eq!(fast.devices, full.devices);
        }
    }
}
