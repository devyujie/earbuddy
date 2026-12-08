//! What the monitor reads, in the shapes TSX receives: `#[derive(JsObject)]`
//! makes a Rust struct an interface there, `#[derive(PropEnum)]` an enum a
//! union of strings. Their doc comments become the TypeScript declarations.

use nsh_core::prelude::*;

/// How a device talks to the computer's Bluetooth.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum Transport {
    /// Bluetooth Classic (`BTHENUM`): headphones, headsets, speakers.
    Classic,
    /// Bluetooth Low Energy (`BTHLEDEVICE`).
    Le,
}

/// Which battery of a device this is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum BatteryRole {
    /// The left earbud.
    Left,
    /// The right earbud.
    Right,
    /// The device calls it nothing this app knows: the one battery of a
    /// speaker, or a name of the device's own.
    Unnamed,
}

/// Where Windows kept a device's charge.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum BatterySource {
    /// The device's own node, as a list (a pair of earbuds' parts, each named).
    Device,
    /// One of its hands-free nodes: earbuds that say their charge the way they say it to a phone.
    HandsFree,
    /// A property that is neither's, in a way of the device's own.
    Other,
    /// Nowhere: the device reports no charge to Windows.
    None,
}

/// How Windows said, or did not say, that a device is connected.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum ConnectedBy {
    /// Its sound endpoints are on the machine, which they are while it is connected.
    Sound,
    /// Whether the device as a whole is connected: what Windows says of it where it says.
    Container,
    /// A Low Energy device's node is on the machine and is not a phantom.
    Present,
    /// Its driver did not say of its node that it is away, as it does of a
    /// paired device that is switched off.
    Driver,
    /// Nothing said it is: it is paired, and away, or silent.
    Nothing,
}

/// One battery the device reported.
#[derive(Clone, Debug, PartialEq, JsObject)]
pub struct Battery {
    /// What the device calls it ("Left", "Right"), where it does.
    pub name: Option<String>,
    /// Which of the device's batteries it is.
    pub role: BatteryRole,
    /// Its charge, from 1 to 100.
    pub level: u32,
}

/// A device paired with this computer.
#[derive(Clone, Debug, PartialEq, JsObject)]
pub struct Device {
    /// Its Bluetooth address, as Windows writes it: `AABBCCDDEEFF`.
    pub id: String,
    /// Its name, as Windows shows it.
    pub name: String,
    /// Its address for people: `AA:BB:CC:DD:EE:FF`.
    pub address: String,
    /// How it talks to the computer.
    pub transport: Transport,
    /// Audio and video (earbuds, headphones, headsets, speakers): major class 4.
    pub is_audio: bool,
    /// Whether it is connected now; `null` when Windows does not say (a
    /// Classic device that is not audio and reports no battery).
    pub connected: Option<bool>,
    /// How `connected` was told.
    pub connected_by: ConnectedBy,
    /// It reports its batteries to Windows, and they are in `batteries`.
    pub reports_battery: bool,
    /// Where Windows kept `batteries`.
    pub battery_source: BatterySource,
    /// Its batteries; empty while it is away or does not report them.
    pub batteries: Vec<Battery>,
    /// The lowest of `batteries`, the charge that runs out first; `null`
    /// without one.
    pub lowest: Option<u32>,
    /// When it was last with the computer (Unix seconds): when it last
    /// connected, as Windows notes it, or else when it last said its charge;
    /// `null` when neither was ever noted.
    pub last_connected: Option<f64>,
    /// When the connection it is in now began (Unix seconds): the arrival of
    /// its first sound endpoint, which a Classic audio device has only while
    /// it is connected and gets again at each one. `null` where that says
    /// nothing: not connected, or no sound endpoint of its own.
    pub connected_since: Option<f64>,
    /// Its class of device (Classic only), which says whether it is audio.
    pub class_of_device: Option<u32>,
    /// The device node Windows read it from.
    pub instance_id: String,
    /// The profiles Windows has nodes for now ("audio", "hands-free",
    /// "avrcp"): with what a device is connected, where it says no charge.
    pub services: Vec<String>,
    /// Everything Windows said of it, as the monitor read it, for a report
    /// from a machine where a reading looks wrong.
    pub report: Vec<String>,
}

/// What the paired devices are, as Windows last reported them differently.
#[derive(Clone, Debug, Default, PartialEq, JsObject)]
pub struct Snapshot {
    /// The paired devices, audio first.
    pub devices: Vec<Device>,
    /// Windows listed its Bluetooth devices: the machine has no Bluetooth, or
    /// it is turned off, without it.
    pub bluetooth_available: bool,
    /// When the reading that found these devices was made (Unix seconds);
    /// `null` until then. A reading that found the same devices again is not
    /// shared, so this is when the devices last changed.
    pub scanned_at: Option<f64>,
    /// How long that reading took, in milliseconds; `null` until then.
    pub scan_ms: Option<f32>,
    /// The Windows version read (`10.0.22631`), for a report: what a device
    /// keeps where differs by it.
    pub windows: Option<String>,
}

/// What the desktop looks like now.
#[derive(Clone, Debug, Default, PartialEq, Eq, JsObject)]
pub struct Desktop {
    /// Whether Windows draws its taskbar and its tray light.
    pub taskbar_light: bool,
}

impl Battery {
    /// What the battery is, by what the device calls it and where it comes in
    /// the list: a pair of earbuds' left and right.
    pub fn role(&self) -> BatteryRole {
        let name = self.name.as_deref().unwrap_or_default();
        let lower = name.to_lowercase();
        if lower.contains("left") || name.contains("左") || lower == "l" {
            BatteryRole::Left
        } else if lower.contains("right") || name.contains("右") || lower == "r" {
            BatteryRole::Right
        } else {
            BatteryRole::Unnamed
        }
    }

    /// Whether the device calls a battery a charging case's: its charge is
    /// left out of a reading, as a case's is no earbud's.
    pub fn is_case(name: &str) -> bool {
        let lower = name.to_lowercase();
        lower.contains("case") || name.contains("盒") || name.contains("仓")
    }

    /// The battery the device named `name` at `level`.
    pub fn new(name: Option<String>, level: u32) -> Battery {
        let role = Battery { name: name.clone(), role: BatteryRole::Unnamed, level }.role();
        Battery { name, role, level }
    }
}
