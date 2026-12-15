//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `earbuddy-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/earbuddy-native.d.ts`.

mod appearance;
mod changes;
mod devkeys;
mod model;
mod meter;
mod net;
mod output;
mod pnp;
mod spectrum;
mod tray;
mod update;
mod win32;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use nsh_core::prelude::*;

use crate::model::{Desktop, Snapshot};
use crate::output::Output;
use crate::tray::Taskbar;

/// Seconds between two readings until the app asks for another.
pub const DEFAULT_INTERVAL_SECONDS: u64 = 5;
/// The shortest interval the app may ask for: a reading takes a few
/// milliseconds of the processor (`pnp`), and nothing changes that often.
pub const MIN_INTERVAL_SECONDS: u32 = 2;
/// The longest.
pub const MAX_INTERVAL_SECONDS: u32 = 300;

/// Seconds between two readings, as the app last asked.
static INTERVAL: Mutex<Duration> = Mutex::new(Duration::from_secs(DEFAULT_INTERVAL_SECONDS));
/// Whether the watch was started: there is one for the whole app.
static STARTED: AtomicBool = AtomicBool::new(false);

fn interval() -> Duration {
    *INTERVAL.lock().unwrap_or_else(PoisonError::into_inner)
}

/// The Bluetooth earbuds paired with this computer and their batteries, as
/// Windows reports them.
#[module]
pub struct Bluetooth;

#[module]
impl Bluetooth {
    /// Every paired device with its batteries, read again every few seconds
    /// while the app runs, and at once as Windows says a device came or went
    /// (whatever the interval: 2026-12-14). Resolves with what TSX reads,
    /// which reads again when a reading finds the devices different from the
    /// time before.
    ///
    /// # Rust
    ///
    /// The first call starts the watch. It is `async` as every function here
    /// that touches a signal is: the reactive runtime is entered where a
    /// task runs, and not in a function that runs inside the TSX call.
    pub async fn devices() -> Signal<Snapshot> {
        if !STARTED.swap(true, Ordering::SeqCst) {
            spawn(watch());
        }
        global::<Snapshot>()
    }

    /// Seconds between two readings (2 to 300; 5 until the app says).
    pub fn set_interval(seconds: u32) {
        let seconds = seconds.clamp(MIN_INTERVAL_SECONDS, MAX_INTERVAL_SECONDS);
        *INTERVAL.lock().unwrap_or_else(PoisonError::into_inner) = Duration::from_secs(u64::from(seconds));
    }

    /// Reads every device again now and resolves with what it read: always forces a full SetupAPI rescan.
    pub async fn refresh() -> Snapshot {
        read_with(true).await;
        global::<Snapshot>().get_untracked()
    }

    /// Everything Windows says of the paired devices, as the text of a report
    /// from a machine where a reading looks wrong: read in full when asked
    /// for, and never with the readings, which cost far less.
    pub async fn diagnose() -> String {
        match blocking(pnp::diagnose).await {
            Ok(text) => text,
            Err(_) => "The devices could not be read.".to_owned(),
        }
    }

    /// Whether the taskbar is light, read again with every reading of the
    /// devices: the tray's icon is drawn to be read on it.
    pub async fn desktop() -> Signal<Desktop> {
        global::<Desktop>()
    }
}

#[native_module("earbuddy-native")]
fn native(registry: &mut Registry) {
    registry.module::<Bluetooth>();
    registry.module::<System>();
    registry.module::<Taskbar>();
    registry.module::<Output>();
}

/// What this system is, which says what the window can be drawn with, and how it reaches the web.
#[module]
pub struct System;

#[module]
impl System {
    /// The Windows build (19045, 22631, 26300; `0` where it cannot be read).
    /// From 22621 (Windows 11 22H2) the window manager can frost a window.
    pub fn windows_build() -> u32 {
        win32::windows_build().unwrap_or(0)
    }

    /// Makes the app's update take the way Windows sends its own web
    /// traffic: through the proxy Windows' own settings name, where one is
    /// set, as the browsers' traffic does. From then on each of its requests
    /// (the look for a newer version, and the download) reads the setting
    /// again, so a proxy turned on or off since is followed. A proxy that
    /// was in the environment when the app started is kept. Call before a
    /// look for an update: only the first call that finds a proxy counts,
    /// and where Windows names none, nothing changes. Resolves with the
    /// proxy, as `http://<host>:<port>`, or with an empty string where
    /// Windows names none (a proxy that a script names is not read).
    pub fn follow_proxy() -> String {
        net::follow_system_proxy()
    }

    /// The proxy the system's settings name, as `http://<host>:<port>`, or `""` where they name none: what the interface says the update goes through. It reads the setting and changes nothing.
    pub fn proxy() -> String {
        win32::system_proxy().unwrap_or_default()
    }

    /// How the last request of the update went, said once it is over: `"direct"`, `"proxy"` (the one the system's settings name), `"proxy then direct"` (the proxy did not answer), `"direct, not reached"`, or `"neither reached"`. `""` until a request was made, for the interface to say.
    pub fn update_route() -> String {
        net::route().to_owned()
    }

    /// What stands in the way of putting in place the update that waits for
    /// the end of the run: the app's files, and the new ones unpacked beside
    /// it, that could not be renamed now, as the update's renames need them
    /// to be. Security software that looks over a program's files has them
    /// open for moments (as the program starts, as it writes a program), and
    /// a run that ends while one is does not put the update in place. Each is
    /// named from the app folder's parent (`EarBuddy/EarBuddy.exe`;
    /// `.nsh-updater-staged-1234-EarBuddy/EarBuddy/nsh`); the names are apart
    /// in `; `. Resolves with an empty string where the update can be put in
    /// place now, and where nothing is unpacked to put in place.
    pub fn update_held() -> String {
        update::held().join("; ")
    }

    /// Reliably raises this process's visible main window to the top of the Z-order and foreground
    /// when invoked after a taskbar tray click or menu selection.
    pub fn bring_to_front() -> bool {
        win32::bring_window_to_front()
    }
}

/// The least time between two readings where events bring them: short enough to feel instant on disconnect, long enough to coalesce bursty PnP callbacks.
const AFTER_EVENT: Duration = Duration::from_millis(100);
/// Follow-up readings after a device event: Windows tears down audio endpoints, driver flags, and container state asynchronously over ~150–800 ms, so probing quickly at 250 ms and 750 ms catches disconnects without waiting 1.5–5 seconds.
const FOLLOW_UPS: [Duration; 4] = [
    Duration::from_millis(250),
    Duration::from_millis(750),
    Duration::from_millis(2000),
    Duration::from_secs(6),
];

/// Reads the devices every interval, from now, for as long as the app runs,
/// and sooner as Windows says a device came, started or went (`changes`):
/// earbuds that connect or disconnect show so at once, whatever the interval
/// is (until 2026-12-14 they showed as they stood at the last reading, until
/// the next one). It is a task of the engine's own thread, so between two
/// readings nothing waits on a thread of its own: the engine wakes when the
/// interval is up or an event comes, and sleeps again.
async fn watch() {
    changes::listen();
    // The two readings more that follow an event, as moments not yet passed; none until one comes.
    let mut again: Vec<std::time::Instant> = Vec::new();
    loop {
        read().await;
        let read_at = std::time::Instant::now();
        let due = read_at + interval().max(Duration::from_millis(500));
        // Waits for the interval's reading, or for one an event brings: which of them comes.
        let event = loop {
            let now = std::time::Instant::now();
            again.retain(|at| *at > now);
            let when = again.iter().copied().min().unwrap_or(due);
            match changes::wait(when.saturating_duration_since(now)).await {
                changes::Came::Time => break false,
                changes::Came::Device => break true,
            }
        };
        if event {
            let now = std::time::Instant::now();
            again = FOLLOW_UPS.iter().map(|delay| now + *delay).collect();
            let since = read_at.elapsed();
            if since < AFTER_EVENT {
                timer(AFTER_EVENT - since).await;
            }
        }
    }
}

/// Reads the devices and the desktop's appearance off the engine's thread and
/// shares what it read when it differs from what it shared before: a reading
/// that found the same devices wakes nothing.
async fn read() {
    read_with(false).await;
}

async fn read_with(fresh: bool) {
    let Ok((snapshot, desktop)) = blocking(move || (if fresh { pnp::scan_fresh() } else { pnp::scan() }, appearance::read())).await else {
        return;
    };
    let scanned_at = SystemTime::now().duration_since(UNIX_EPOCH).ok().map(|since| since.as_secs_f64());
    let snapshot = Snapshot { scanned_at, ..snapshot };
    // Only the devices are compared: the clock and the reading's own duration
    // change with every reading, and would wake everything that reads this
    // five times a minute for nothing.
    let current = global::<Snapshot>();
    if current.with_untracked(|shared| shared.devices != snapshot.devices || shared.bluetooth_available != snapshot.bluetooth_available) {
        current.set(snapshot);
    }
    let look = global::<Desktop>();
    if look.with_untracked(|shared| shared.taskbar_light) != desktop.taskbar_light {
        look.set(desktop);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    /// What this computer's paired devices read as: with Bluetooth, one entry
    /// per device, each with its address and charges of 1 to 100. A machine
    /// without it (a build server, a virtual machine) has nothing to read, and
    /// the reading claims nothing.
    #[test]
    fn reads_the_paired_devices_of_this_computer() {
        let snapshot = pnp::scan();
        if !snapshot.bluetooth_available {
            return;
        }
        let ids: Vec<&str> = snapshot.devices.iter().map(|device| device.id.as_str()).collect();
        assert_eq!(ids.iter().collect::<std::collections::HashSet<_>>().len(), ids.len(), "one entry per device");
        // A moment Windows notes by the clock of the zone (a last connection), not by UTC: said as the moment it was, so never before this one.
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs_f64();
        for device in &snapshot.devices {
            assert!(device.last_connected.is_none_or(|at| at <= now + 60.0), "{}: a last connection after now", device.name);
            assert_eq!(device.address.len(), 17, "{}: {}", device.name, device.address);
            assert!(device.batteries.iter().all(|battery| (1..=100).contains(&battery.level)));
            assert_eq!(device.lowest, device.batteries.iter().map(|battery| battery.level).min());
        }
    }

    #[test]
    fn keeps_the_interval_within_bounds() {
        assert!(u64::from(MIN_INTERVAL_SECONDS) <= DEFAULT_INTERVAL_SECONDS && DEFAULT_INTERVAL_SECONDS <= u64::from(MAX_INTERVAL_SECONDS));
    }

    /// A report reads each device's own node in full, as the store keeps it, and tells of no address: a device stands as "device 1", and where its address was, inside a node's id or on a line, one made up for the report stands.
    #[test]
    fn reads_the_devices_in_full_for_a_report() {
        let snapshot = pnp::scan();
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs_f64();
        let report = pnp::diagnose();
        assert!(report.starts_with("EarBuddy report · Windows "), "a report says of what Windows:\n{report}");
        assert!(report.contains("bluetooth adapter: "), "a report says of the computer's radio:\n{report}");
        for (at, device) in snapshot.devices.iter().enumerate() {
            let own = device.instance_id.replace(device.id.trim(), &format!("AA0000000000{:02X}", at + 1));
            assert!(report.contains(&format!("properties of {own}:")), "the report reads {}'s own node:\n{report}", device.name);
            assert!(!report.contains(&device.address), "the report tells where {} can be reached:\n{report}", device.name);
            // The connection it is in began before this moment, where Windows says of it.
            assert!(device.connected_since.is_none_or(|since| since <= now), "{}: a connection that began after now", device.name);
        }
    }

    /// Not a check: what this computer's devices read as, for the developer.
    ///   cargo test reads_its_devices -- --ignored --nocapture
    #[test]
    #[ignore]
    fn reads_its_devices() {
        println!("taskbar light: {}", appearance::read().taskbar_light);
        for device in pnp::scan().devices {
            println!("{device:#?}");
        }
        println!("\n{}", pnp::diagnose());
    }
    /// Not a check: what the sound endpoints of the first audio device that is connected say of its sound, by the way the home page's meter reads them, for the developer.
    ///   cargo test reads_the_sound_of_its_devices -- --ignored --nocapture
    #[test]
    #[ignore]
    fn reads_the_sound_of_its_devices() {
        let started = Instant::now();
        let mut followed = meter::Followed::new();
        let Some(device) = pnp::scan().devices.into_iter().find(|device| device.is_audio && device.connected == Some(true)) else {
            println!("no audio device is connected now: nothing to read");
            return;
        };
        let ids = meter::endpoints_of(&device.id);
        println!("the first audio device connected has {} sound endpoints", ids.len());
        for at in 0..150 {
            let read = Instant::now();
            let heard = meter::sound(&ids);
            let cost = read.elapsed();
            followed.push(heard);
            if at % 10 == 0 {
                // Each band from the lowest as a bar as long as it is loud, of the fullest's fifty.
                let bars = followed.bands().iter().map(|loud| format!("|{}", "#".repeat((loud / 2.0) as usize))).collect::<String>();
                println!("{:5.1} dB ({:4} µs)  {}", followed.level(), cost.as_micros(), bars);
            }
            std::thread::sleep(meter::MOMENT.saturating_sub(read.elapsed()));
        }
        println!("one moment with its wait: {} µs", started.elapsed().as_micros() / 150);
    }

    /// Not a check: what a reading of the devices costs on this computer, for the developer, in the build the tests have: to compare one way of reading with another, and not as what the app pays.
    ///   cargo test times_a_reading -- --ignored --nocapture
    #[test]
    #[ignore]
    fn times_a_reading() {
        let _ = changes::listen();
        let _ = pnp::scan_fresh();
        const READINGS: u32 = 50;
        let mut most_full = 0.0f32;
        let started_full = Instant::now();
        for _ in 0..READINGS {
            most_full = most_full.max(pnp::scan_fresh().scan_ms.unwrap_or(0.0));
        }
        let avg_full = started_full.elapsed().as_secs_f32() * 1000.0 / READINGS as f32;

        let mut most_fast = 0.0f32;
        let started_fast = Instant::now();
        for _ in 0..READINGS {
            most_fast = most_fast.max(pnp::scan().scan_ms.unwrap_or(0.0));
        }
        let avg_fast = started_fast.elapsed().as_secs_f32() * 1000.0 / READINGS as f32;
        println!(
            "full scan: {avg_full:.3} ms avg (max {most_full:.3} ms) | fast cfgmgr32 scan: {avg_fast:.3} ms avg (max {most_fast:.3} ms) | speedup: {:.1}x",
            avg_full / avg_fast.max(0.001)
        );
    }
}
