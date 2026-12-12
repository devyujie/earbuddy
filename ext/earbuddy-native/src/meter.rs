//! What a device's sound endpoints say of the sound in them: how they are
//! told apart, opened and read, and how what they say becomes a loudness.
//! `output.rs` reads them while the app shows the home page's sound meter.
//!
//! Windows keeps a meter on each endpoint: the peak of the sound in it, as
//! the volume mixer shows it. The meter reads the sound before the volume
//! (seen on a machine: a peak of 0.23 with the volume at -15 dB, which after
//! the volume could not pass 0.18), so a loudness is made of the two. A
//! moment of sound is one call on the endpoint, and no stream is opened on
//! it: nothing is kept awake for it.

#![allow(non_snake_case)]

use core::ffi::c_void;
use std::cell::RefCell;
use std::collections::VecDeque;
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

use crate::win32::{guid, Com, BOOL, CLSCTX_ALL, CoCreateInstance, CoInitializeEx, DEVICE_STATE_ACTIVE, DWORD, E_RENDER, COINIT_MULTITHREADED, GUID, HRESULT, IUnknownVtbl};

// The class and the interfaces of the endpoints, as the SDK's headers write them (`mmdeviceapi.h`, `endpointvolume.h`).

/// `CLSID_MMDeviceEnumerator`.
const CLSID_MM_DEVICE_ENUMERATOR: GUID = guid(0xBCDE_0395, 0xE52F, 0x467C, [0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E]);
/// `IID_IMMDeviceEnumerator`.
const IID_IMM_DEVICE_ENUMERATOR: GUID = guid(0xA956_64D2, 0x9614, 0x4F35, [0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6]);
/// `IID_IMMEndpoint`: the endpoint as the device tells of it, which says whether it plays or records.
const IID_IMM_ENDPOINT: GUID = guid(0x1BE0_9788, 0x6894, 0x4089, [0x85, 0x86, 0x9A, 0x2A, 0x6C, 0x26, 0x5A, 0xC5]);
/// `IID_IAudioMeterInformation`.
const IID_IAUDIO_METER_INFORMATION: GUID = guid(0xC022_16F6, 0x8C67, 0x4B5B, [0x9D, 0x00, 0xD0, 0x08, 0xE7, 0x3E, 0x00, 0x64]);
/// `IID_IAudioEndpointVolume`.
const IID_IAUDIO_ENDPOINT_VOLUME: GUID = guid(0x5CDF_2C82, 0x841E, 0x4546, [0x97, 0x22, 0x0C, 0xF7, 0x40, 0x78, 0x22, 0x9A]);

#[repr(C)]
struct IMMDeviceEnumeratorVtbl {
    unknown: IUnknownVtbl,
    EnumAudioEndpoints: *const c_void,
    GetDefaultAudioEndpoint: *const c_void,
    GetDevice: unsafe extern "system" fn(This: *mut c_void, id: *const u16, device: *mut *mut c_void) -> HRESULT,
    RegisterEndpointNotificationCallback: *const c_void,
    UnregisterEndpointNotificationCallback: *const c_void,
}

#[repr(C)]
struct IMMDeviceVtbl {
    unknown: IUnknownVtbl,
    Activate: unsafe extern "system" fn(This: *mut c_void, interface: *const GUID, context: DWORD, parameters: *mut c_void, out: *mut *mut c_void) -> HRESULT,
    OpenPropertyStore: *const c_void,
    GetId: *const c_void,
    GetState: unsafe extern "system" fn(This: *mut c_void, state: *mut DWORD) -> HRESULT,
}

#[repr(C)]
struct IMMEndpointVtbl {
    unknown: IUnknownVtbl,
    GetDataFlow: unsafe extern "system" fn(This: *mut c_void, flow: *mut u32) -> HRESULT,
}

#[repr(C)]
struct IAudioMeterInformationVtbl {
    unknown: IUnknownVtbl,
    GetPeakValue: unsafe extern "system" fn(This: *mut c_void, peak: *mut f32) -> HRESULT,
    GetMeteringChannelCount: *const c_void,
    GetChannelsPeakValues: *const c_void,
    QueryHardwareSupport: *const c_void,
}

#[repr(C)]
struct IAudioEndpointVolumeVtbl {
    unknown: IUnknownVtbl,
    RegisterControlChangeNotify: *const c_void,
    UnregisterControlChangeNotify: *const c_void,
    GetChannelCount: *const c_void,
    SetMasterVolumeLevel: *const c_void,
    SetMasterVolumeLevelScalar: *const c_void,
    GetMasterVolumeLevel: unsafe extern "system" fn(This: *mut c_void, level_db: *mut f32) -> HRESULT,
    GetMasterVolumeLevelScalar: *const c_void,
    SetChannelVolumeLevel: *const c_void,
    SetChannelVolumeLevelScalar: *const c_void,
    GetChannelVolumeLevel: *const c_void,
    GetChannelVolumeLevelScalar: *const c_void,
    SetMute: *const c_void,
    GetMute: unsafe extern "system" fn(This: *mut c_void, mute: *mut BOOL) -> HRESULT,
    GetVolumeStepInfo: *const c_void,
    VolumeStepUp: *const c_void,
    VolumeStepDown: *const c_void,
    QueryHardwareSupport: *const c_void,
    GetVolumeRange: *const c_void,
}

/// How long one moment of sound lasts (each of the last two seconds' moments is shown by one of the home page's meter's fixed columns), and how often the endpoints are read. The meter tells of the time since it was read (as seen on a machine: read every 80 ms it said one number for a whole track; read every 10 ms it moved with every beat), so it is read where a beat is still seen.
pub const MOMENT: Duration = Duration::from_millis(40);
/// How many moments go by before the state and the volume of each endpoint are read again: they change when the person changes them.
const SLOW: usize = 16;
/// How many moments are kept, the oldest let go as one comes: two seconds of sound.
pub const MOMENTS: usize = 48;

/// How loud the earbuds are taken to be when the sound is at its fullest and the volume is at the top, in decibels: what the estimate hangs on. The computer has no ear, so this is a guess that fits a pair of earbuds that plays neither softly nor loud; a pair that plays softly is quieter than it says, and one that plays loud is louder.
pub const FULLEST: f32 = 100.0;

/// An endpoint's id as the audio interfaces name it: the last part of the id of its device node (`SWD\MMDEVAPI\{0.0.0.00000000}.{…}` gives `{0.0.0.00000000}.{…}`), as the two are seen to be the same. Windows asks that an endpoint's id be taken as it is: should it ever differ, this is where to look, for then an endpoint opens nothing.
pub fn endpoint_id(instance_id: &str) -> Option<&str> {
    let last = instance_id.rsplit('\\').next()?;
    last.starts_with('{').then_some(last)
}

/// The sound endpoints of each device, by the device's address, as the last reading of the devices found them.
static ENDPOINTS: Mutex<Vec<(String, Vec<String>)>> = Mutex::new(Vec::new());

/// Notes what a reading found of every device: for each, the ids of the device nodes that are its sound endpoints. Which of them plays and which records is asked of the endpoint when it is opened, not read of its node.
pub(crate) fn note(found: Vec<(String, Vec<String>)>) {
    *ENDPOINTS.lock().unwrap_or_else(PoisonError::into_inner) = found;
}

/// The endpoints of the device with this address, by their ids as the audio interfaces name them, as the last reading found them.
pub fn endpoints_of(address: &str) -> Vec<String> {
    ENDPOINTS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .iter()
        .find(|(of, _)| of == address)
        .map(|(_, found)| found.iter().filter_map(|node| endpoint_id(node).map(str::to_owned)).collect())
        .unwrap_or_default()
}

/// What one moment of sound was, from which its loudness is made.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Heard {
    /// The square of the peak of the moment, 0 to 1: the sound before the volume, the stronger the nearer to 1 (loud music a hundredth or so, a whisper a millionth or so).
    pub power: f64,
    /// The volume set on the endpoint, in decibels (0 at the top).
    pub gain_db: f32,
    /// The endpoint is muted.
    pub muted: bool,
}

/// The loudness of a moment, in decibels; nothing played, or a mute, is 0. The decibels of the sound to full scale, the volume's own, and how loud full scale is taken to be, summed.
pub fn decibels(heard: Heard) -> f32 {
    if heard.muted || !(heard.power > 0.0) {
        return 0.0;
    }
    (10.0 * heard.power.log10() as f32 + heard.gain_db + FULLEST).clamp(0.0, FULLEST)
}

/// What came of opening an endpoint that is named for a device.
enum Opened {
    /// It plays: it is read from now on.
    Playing(Endpoint),
    /// It records, and is the earbuds' microphone: it is not read.
    Recording,
    /// There is none on the machine now: it went with the connection it was made in, and is tried again at the next moment.
    Gone,
}

/// An endpoint that is being read: its device, its meter and its volume, and what was last read of the volume.
struct Endpoint {
    id: String,
    device: Com,
    meter: Com,
    volume: Com,
    gain_db: f32,
    muted: bool,
}

impl Endpoint {
    /// Opens the endpoint with this id, and asks it whether it plays.
    fn open(id: &str) -> Opened {
        let wide: Vec<u16> = id.encode_utf16().chain([0]).collect();
        let mut made: *mut c_void = core::ptr::null_mut();
        // SAFETY: makes the enumerator, the one class of the audio interfaces, which writes one object.
        unsafe { CoCreateInstance(&CLSID_MM_DEVICE_ENUMERATOR, core::ptr::null_mut(), CLSCTX_ALL, &IID_IMM_DEVICE_ENUMERATOR, &mut made) };
        // SAFETY: the object is the one the call made, where it made one.
        let Some(enumerator) = (unsafe { Com::take(made) }) else {
            return Opened::Gone;
        };
        let mut found: *mut c_void = core::ptr::null_mut();
        // SAFETY: the id ends in a zero, and the call writes one object.
        unsafe { (enumerator.table::<IMMDeviceEnumeratorVtbl>().GetDevice)(enumerator.object, wide.as_ptr(), &mut found) };
        // SAFETY: the object is the one the call made, where it made one.
        let Some(device) = (unsafe { Com::take(found) }) else {
            return Opened::Gone;
        };
        // Whether it plays or records, as the device says of itself as an endpoint.
        let mut asked: *mut c_void = core::ptr::null_mut();
        // SAFETY: the device is alive, and the call writes one object.
        let known = unsafe { (device.table::<IMMDeviceVtbl>().unknown.QueryInterface)(device.object, &IID_IMM_ENDPOINT, &mut asked) } >= 0;
        // SAFETY: the object is the one the call made, where it made one.
        let Some(endpoint) = known.then(|| unsafe { Com::take(asked) }).flatten() else {
            return Opened::Gone;
        };
        let mut flow: u32 = E_RENDER + 1;
        // SAFETY: the object is alive, and the call writes one number.
        unsafe { (endpoint.table::<IMMEndpointVtbl>().GetDataFlow)(endpoint.object, &mut flow) };
        if flow != E_RENDER {
            return Opened::Recording;
        }
        let table = device.table::<IMMDeviceVtbl>();
        let activate = |interface: &GUID| -> Option<Com> {
            let mut made: *mut c_void = core::ptr::null_mut();
            // SAFETY: the device is alive, and the call writes one object.
            let made_well = unsafe { (table.Activate)(device.object, interface, CLSCTX_ALL, core::ptr::null_mut(), &mut made) } >= 0;
            // SAFETY: the object is the one the call made, where it made one.
            made_well.then(|| unsafe { Com::take(made) }).flatten()
        };
        let (Some(meter), Some(volume)) = (activate(&IID_IAUDIO_METER_INFORMATION), activate(&IID_IAUDIO_ENDPOINT_VOLUME)) else {
            return Opened::Gone;
        };
        Opened::Playing(Endpoint { id: id.to_owned(), device, meter, volume, gain_db: 0.0, muted: false })
    }

    /// Reads the endpoint for one moment. The state and the volume are read first where `again` says, and kept until it says again. `None` where it reads nothing: it went with its connection.
    fn hear(&mut self, again: bool) -> Option<Heard> {
        let device = self.device.table::<IMMDeviceVtbl>();
        let meter = self.meter.table::<IAudioMeterInformationVtbl>();
        let volume = self.volume.table::<IAudioEndpointVolumeVtbl>();
        if again {
            let (mut state, mut gain_db, mut mute) = (0 as DWORD, 0.0f32, 0 as BOOL);
            // SAFETY: the objects are alive, and each call writes the one value it is given.
            let read = unsafe {
                (device.GetState)(self.device.object, &mut state) >= 0 && state == DEVICE_STATE_ACTIVE && (volume.GetMasterVolumeLevel)(self.volume.object, &mut gain_db) >= 0 && (volume.GetMute)(self.volume.object, &mut mute) >= 0
            };
            if !read {
                return None;
            }
            (self.gain_db, self.muted) = (gain_db, mute != 0);
        }
        let mut peak = 0.0f32;
        // SAFETY: the object is alive, and the call writes one value.
        if unsafe { (meter.GetPeakValue)(self.meter.object, &mut peak) } < 0 || !(peak >= 0.0) {
            return None;
        }
        Some(Heard { power: f64::from(peak) * f64::from(peak), gain_db: self.gain_db, muted: self.muted })
    }
}

/// What one thread holds from a moment to the next.
#[derive(Default)]
struct Thread {
    /// COM is entered on this thread.
    entered: bool,
    /// The endpoints it reads, which play: an interface is used on the thread that made it, and let go with the thread.
    playing: Vec<Endpoint>,
    /// The endpoints named that record: not opened again while they are named.
    recording: Vec<String>,
    /// How many moments are left before the state and the volume are read again.
    until: usize,
}

thread_local! {
    static THREAD: RefCell<Thread> = RefCell::new(Thread::default());
}

/// Reads, on the thread it runs on, one moment of what the endpoints with these ids play, opening each on the first moment that names it. `None`
pub fn sound(ids: &[String]) -> Option<f32> {
    let heard = THREAD.with_borrow_mut(|thread| {
        // SAFETY: COM is entered on this thread the once, as on any thread that uses it. The apartment is free to be any, since none of these interfaces calls back.
        if !thread.entered {
            unsafe { CoInitializeEx(core::ptr::null_mut(), COINIT_MULTITHREADED) };
            thread.entered = true;
        }
        // What is named no longer is let go; what is named since is opened.
        thread.playing.retain(|endpoint| ids.contains(&endpoint.id));
        thread.recording.retain(|id| ids.contains(id));
        for id in ids {
            if thread.playing.iter().any(|endpoint| &endpoint.id == id) || thread.recording.contains(id) {
                continue;
            }
            match Endpoint::open(id) {
                Opened::Playing(endpoint) => thread.playing.push(endpoint),
                Opened::Recording => thread.recording.push(id.clone()),
                Opened::Gone => {}
            }
        }
        let again = thread.until == 0;
        thread.until = if again { SLOW - 1 } else { thread.until - 1 };
        // The loudest of the endpoints that play is the one in use: the earbuds' own stream, or the one a call comes by.
        let mut loudest: Option<Heard> = None;
        let mut at = 0;
        while at < thread.playing.len() {
            match thread.playing[at].hear(again) {
                Some(heard) => {
                    if loudest.is_none_or(|until| heard.power > until.power) {
                        loudest = Some(heard);
                    }
                    at += 1;
                }
                None => {
                    thread.playing.swap_remove(at);
                }
            }
        }
        loudest
    });
    heard.map(decibels)
}

/// The sound of the last two seconds as the home page's meter shows them: a place for each moment (kept from the first one on, so that the meter's columns each have a moment to show from then), and a level that follows the sound up at once and lets it down slowly. Which column shows which moment is the meter's own (`SoundMeter.tsx`).
#[derive(Debug, PartialEq)]
pub struct Followed {
    moments: VecDeque<Option<f32>>,
    level: f32,
}

/// How much of the way to the sound of the moment the level moves in one moment: a quarter up, so that a beat is with it in three, and a sixteenth down, so that it keeps between two beats and sinks to nothing over two seconds.
const RISE: f32 = 0.25;
const FALL: f32 = 0.0625;

impl Followed {
    /// With a place for each of the meter's columns, none read yet.
    pub fn new() -> Followed {
        Followed { moments: (0..MOMENTS).map(|_| None).collect(), level: 0.0 }
    }

    /// Takes the sound of one moment, in decibels; `None`, or 0, where nothing is played or nothing could be read.
    pub fn push(&mut self, read: Option<f32>) {
        // A moment's loudness, in tenths: what its column shows. Nothing played, or nothing read, is no column.
        let heard = read.filter(|now| *now > 0.0).map(|now| (now.clamp(0.0, FULLEST) * 10.0).round() / 10.0);
        self.moments.push_back(heard);
        while self.moments.len() > MOMENTS {
            self.moments.pop_front();
        }
        let now = heard.unwrap_or(0.0);
        self.level += (now - self.level) * if now >= self.level { RISE } else { FALL };
        // What is let down lands at nothing: a level creeping to it by sixteenths would read as sound.
        if self.level < 0.5 {
            self.level = 0.0;
        }
    }

    /// Each of the meter's columns, the oldest first; `None` where no moment was read for one.
    pub fn moments(&self) -> impl DoubleEndedIterator<Item = Option<f32>> + '_ {
        self.moments.iter().copied()
    }

    /// The sound of the moment followed closely, in decibels.
    pub fn level(&self) -> f32 {
        (self.level * 10.0).round() / 10.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    fn digits(id: GUID) -> String {
        let bytes = |part: &[u8]| part.iter().map(|byte| format!("{byte:02x}")).collect::<String>();
        format!("{:08x}-{:04x}-{:04x}-{}-{}", id.Data1, id.Data2, id.Data3, bytes(&id.Data4[..2]), bytes(&id.Data4[2..]))
    }

    /// The class's and the interfaces' ids, digit for digit as the headers write them: an id that is out opens nothing, without a word.
    #[test]
    fn keeps_the_ids_as_the_headers_define_them() {
        assert_eq!(digits(CLSID_MM_DEVICE_ENUMERATOR), "bcde0395-e52f-467c-8e3d-c4579291692e");
        assert_eq!(digits(IID_IMM_DEVICE_ENUMERATOR), "a95664d2-9614-4f35-a746-de8db63617e6");
        assert_eq!(digits(IID_IMM_ENDPOINT), "1be09788-6894-4089-8586-9a2a6c265ac5");
        assert_eq!(digits(IID_IAUDIO_METER_INFORMATION), "c02216f6-8c67-4b5b-9d00-d008e73e0064");
        assert_eq!(digits(IID_IAUDIO_ENDPOINT_VOLUME), "5cdf2c82-841e-4546-9722-0cf74078229a");
        // `EDataFlow` (`mmdeviceapi.h`): `eRender` first, which is why an endpoint that says other than 0 records.
        assert_eq!(E_RENDER, 0);
    }

    #[test]
    fn takes_the_last_part_of_a_node_s_id_as_the_endpoint_s_id() {
        assert_eq!(endpoint_id(r"SWD\MMDEVAPI\{0.0.0.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"), Some("{0.0.0.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"));
        assert_eq!(endpoint_id(r"SWD\MMDEVAPI\{0.0.1.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"), Some("{0.0.1.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"));
        assert_eq!(endpoint_id("{bare}"), Some("{bare}"));
        assert_eq!(endpoint_id("BTHENUM\\DEV"), None);
    }

    /// The sound's own decibels and the volume's are one sum; nothing played and a mute are nothing.
    #[test]
    fn adds_the_volume_to_the_sound() {
        assert_eq!(decibels(Heard { power: 1.0, gain_db: 0.0, muted: false }), 100.0);
        let full_at_half = decibels(Heard { power: 0.25, gain_db: 0.0, muted: false });
        assert!((full_at_half - 93.97).abs() < 0.01, "{full_at_half}");
        // As seen on a machine: a peak of 0.25 with the volume at -15.1 dB.
        let heard = decibels(Heard { power: 0.0625, gain_db: -15.1, muted: false });
        assert!((heard - 72.9).abs() < 0.1, "{heard}");
        // A pause in loud music: a peak of a ten-thousandth.
        let pause = decibels(Heard { power: 1e-8, gain_db: -15.1, muted: false });
        assert!((pause - 4.9).abs() < 0.1, "{pause}");
        assert_eq!(decibels(Heard { power: 1.0, gain_db: 0.0, muted: true }), 0.0);
        assert_eq!(decibels(Heard { power: 0.0, gain_db: 0.0, muted: false }), 0.0);
        assert_eq!(decibels(Heard { power: f64::NAN, gain_db: 0.0, muted: false }), 0.0);
        assert_eq!(decibels(Heard { power: -1.0, gain_db: 0.0, muted: false }), 0.0);
        // Never over the fullest, never under nothing.
        assert_eq!(decibels(Heard { power: 4.0, gain_db: 6.0, muted: false }), 100.0);
        assert_eq!(decibels(Heard { power: 1e-8, gain_db: -96.0, muted: false }), 0.0);
    }

    #[test]
    fn follows_the_sound_up_at_once_and_down_slowly() {
        let mut followed = Followed::new();
        followed.push(Some(60.0));
        assert_eq!(followed.level(), 15.0);
        for _ in 0..10 {
            followed.push(Some(60.0));
        }
        assert!((followed.level() - 57.5).abs() < 0.2, "{}", followed.level());
        let high = followed.level();
        followed.push(Some(0.0));
        assert!(followed.level() < high && followed.level() > high - 5.0, "{}", followed.level());
        for _ in 0..130 {
            followed.push(Some(0.0));
        }
        assert_eq!(followed.level(), 0.0);
        assert_eq!(followed.moments().count(), MOMENTS);
        // The oldest are let go as moments come: nothing of the sound is left.
        assert_eq!(followed.moments().flatten().sum::<f32>(), 0.0);
        // A place for each column from the first moment on, and the one read in the last of them.
        let mut first = Followed::new();
        first.push(Some(30.0));
        assert_eq!(first.moments().count(), MOMENTS);
        assert_eq!(first.moments().flatten().collect::<Vec<_>>(), [30.0]);
    }

    /// Not a check: what the endpoints named on the command line read as, and what a reading costs, for the developer.
    ///   cargo test reads_its_endpoints -- --ignored --nocapture
    #[test]
    #[ignore]
    fn reads_its_endpoints() {
        let ids: Vec<String> = std::env::args().skip(1).filter_map(|node| endpoint_id(&node).map(str::to_owned)).collect();
        let mut followed = Followed::new();
        let mut taken = 0u128;
        for at in 0..150 {
            let started = Instant::now();
            let heard = sound(&ids);
            let cost = started.elapsed();
            if at > 0 {
                taken += cost.as_micros();
            }
            followed.push(heard);
            println!("{:5.1} dB ({:4} µs)  {}", followed.level(), cost.as_micros(), followed.moments().rev().take(24).map(|moment| moment.map(|moment| format!("{moment:4.0}")).unwrap_or_else(|| "   .".into())).collect::<Vec<_>>().join(" "));
            std::thread::sleep(MOMENT.saturating_sub(started.elapsed()));
        }
        println!("one moment's reading: {} µs", taken / 149);
    }
}
