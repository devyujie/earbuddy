//! What a device's sound endpoints say of the sound in them: how they are
//! told apart, opened and read, and how what they say becomes a loudness.
//! `output.rs` reads them while the app's window is open; `spectrum.rs`
//! reads what the stream opened here takes, for its frequencies.
//!
//! Windows keeps a meter on each endpoint: the peak of the sound in it, as
//! the volume mixer shows it. The meter reads the sound before the volume
//! (seen on a machine: a peak of 0.23 with the volume at -15 dB, which after
//! the volume could not pass 0.18), so a loudness is made of the two. A
//! moment of sound is one call on the endpoint.
//!
//! Since 2026-12-14 a stream is opened on an endpoint as well: Windows'
//! "loopback" capture, which is what the system mixes for the endpoint, on
//! its way to the earbuds and before the volume (a microphone is not touched
//! by it: the endpoint is one that plays). Its sound is read for its
//! frequencies (`spectrum`), and they are what the home page's meter draws a
//! column for, each. The stream is read a moment at a time with the meter,
//! and goes with the endpoint when the reading ends.

#![allow(non_snake_case)]

use core::ffi::c_void;
use std::sync::{mpsc, Arc, Mutex, OnceLock, PoisonError};
use std::time::Duration;

use crate::spectrum::{Analyser, BANDS, Shape};
use crate::win32::{guid, Com, BOOL, CLSCTX_ALL, CoCreateInstance, CoInitializeEx, CoTaskMemFree, DEVICE_STATE_ACTIVE, DWORD, E_RENDER, COINIT_MULTITHREADED, GUID, HRESULT, IUnknownVtbl};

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
/// `IID_IAudioClient`: the stream an endpoint is read by.
const IID_IAUDIO_CLIENT: GUID = guid(0x1CB9_AD4C, 0xDBFA, 0x4C32, [0xB1, 0x78, 0xC2, 0xF5, 0x68, 0xA7, 0x03, 0xB2]);
/// `IID_IAudioCaptureClient`: what the stream gives, packet by packet.
const IID_IAUDIO_CAPTURE_CLIENT: GUID = guid(0xC8AD_BD64, 0xE71E, 0x48A0, [0xA4, 0xDE, 0x18, 0x5C, 0x39, 0x5C, 0xD3, 0x17]);

/// `AUDCLNT_SHAREMODE_SHARED`, the first of the two in `audiosessiontypes.h`: the endpoint is mixed with the system's other sounds, not held alone.
const AUDCLNT_SHAREMODE_SHARED: u32 = 0;
/// `AUDCLNT_STREAMFLAGS_LOOPBACK` (`audiosessiontypes.h`): the stream of an endpoint that plays takes what it is sent, and asks nothing of a microphone.
const AUDCLNT_STREAMFLAGS_LOOPBACK: DWORD = 0x0002_0000;
/// `AUDCLNT_BUFFERFLAGS_SILENT` (`audioclient.h`): the packet's bytes are of no sound, whatever they are.
const AUDCLNT_BUFFERFLAGS_SILENT: DWORD = 0x0000_0002;
/// How much sound the stream keeps before it is read, in the units the interface counts time by (100 ns): 400 ms, that a moment's reading, which comes every 40, may come late and lose none of it.
const BUFFER: i64 = 4_000_000;

/// The tags of a format (`mmreg.h`): whole numbers, floating point, and the one that says of its kind by a GUID, which makes its GUID of a tag (`DEFINE_WAVEFORMATEX_GUID`). Only the two first are kinds kept here.
const WAVE_FORMAT_PCM: u16 = 0x0001;
const WAVE_FORMAT_IEEE_FLOAT: u16 = 0x0003;
const WAVE_FORMAT_EXTENSIBLE: u16 = 0xFFFE;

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

/// `WAVEFORMATEX` (`mmreg.h`): how the samples of a sound are written. The header packs it, in 18 bytes.
#[derive(Clone, Copy)]
#[repr(C, packed)]
struct WAVEFORMATEX {
    /// Which kind of format it is (`wFormatTag`).
    tag: u16,
    channels: u16,
    rate: u32,
    bytes: u32,
    align: u16,
    bits: u16,
    /// How many bytes of the format's own follow it (`cbSize`).
    extra: u16,
}

/// `WAVEFORMATEXTENSIBLE` (`mmreg.h`): a format that tells of its kind of sample by a GUID. The first, and 22 bytes more.
#[derive(Clone, Copy)]
#[repr(C, packed)]
struct WAVEFORMATEXTENSIBLE {
    format: WAVEFORMATEX,
    samples: u16,
    mask: u32,
    /// Of what kind the samples are: a `WAVEFORMATEX` tag's own GUID, as the header makes it (`DEFINE_WAVEFORMATEX_GUID`).
    sub: GUID,
}

/// The shape of the sound a format tells of, as the endpoint mixes it: `told` is the format the endpoint gave, in its own memory. `None` for a shape not kept here (`Shape::told`), and for the long form said to have less of it than the long form has.
fn shape_of(told: *const WAVEFORMATEX) -> Option<Shape> {
    // SAFETY: the format is the endpoint's own, and read while its pointer is good.
    let format = unsafe { *told };
    // The long form says of its kind by its GUID's first word alone, which is one of the two tags, and only in its 22 more bytes.
    let kind = if format.tag == WAVE_FORMAT_EXTENSIBLE && format.extra >= 22 {
        // SAFETY: as above, and the format has the long form's bytes, as it says.
        let long: WAVEFORMATEXTENSIBLE = unsafe { *told.cast::<WAVEFORMATEXTENSIBLE>() };
        // The word is copied out before it is read: the field of a packed struct is not to be borrowed.
        let word = long.sub.Data1;
        (word == u32::from(WAVE_FORMAT_PCM) || word == u32::from(WAVE_FORMAT_IEEE_FLOAT)).then_some(word)
    } else {
        None
    };
    Shape::told(format.tag, format.channels, format.rate, format.bits, kind)
}

#[repr(C)]
struct IAudioClientVtbl {
    unknown: IUnknownVtbl,
    Initialize: unsafe extern "system" fn(This: *mut c_void, share: u32, flags: DWORD, buffer: i64, period: i64, format: *const WAVEFORMATEX, session: *const GUID) -> HRESULT,
    GetBufferSize: *const c_void,
    GetStreamLatency: *const c_void,
    GetCurrentPadding: *const c_void,
    IsFormatSupported: *const c_void,
    GetMixFormat: unsafe extern "system" fn(This: *mut c_void, format: *mut *mut WAVEFORMATEX) -> HRESULT,
    GetDevicePeriod: *const c_void,
    Start: unsafe extern "system" fn(This: *mut c_void) -> HRESULT,
    Stop: unsafe extern "system" fn(This: *mut c_void) -> HRESULT,
    Reset: *const c_void,
    SetEventHandle: *const c_void,
    GetService: unsafe extern "system" fn(This: *mut c_void, interface: *const GUID, out: *mut *mut c_void) -> HRESULT,
}

#[repr(C)]
struct IAudioCaptureClientVtbl {
    unknown: IUnknownVtbl,
    GetBuffer: unsafe extern "system" fn(This: *mut c_void, data: *mut *mut u8, frames: *mut u32, flags: *mut DWORD, device: *mut u64, clock: *mut u64) -> HRESULT,
    ReleaseBuffer: unsafe extern "system" fn(This: *mut c_void, frames: u32) -> HRESULT,
    GetNextPacketSize: unsafe extern "system" fn(This: *mut c_void, frames: *mut u32) -> HRESULT,
}

/// Makes on a device one of its interfaces: the object, or `None` where none was made.
fn activated(device: &Com, interface: &GUID) -> Option<Com> {
    let mut made: *mut c_void = core::ptr::null_mut();
    // SAFETY: the device is alive, and the call writes one object.
    let made_well = unsafe { (device.table::<IMMDeviceVtbl>().Activate)(device.object, interface, CLSCTX_ALL, core::ptr::null_mut(), &mut made) } >= 0;
    // SAFETY: the object is the one the call made, where it made one.
    made_well.then(|| unsafe { Com::take(made) }).flatten()
}

/// How long one moment of sound lasts, and how often the endpoints and their streams are read. The meter tells of the time since it was read (as seen on a machine: read every 80 ms it said one number for a whole track; read every 10 ms it moved with every beat), so it is read where a beat is still seen.
pub const MOMENT: Duration = Duration::from_millis(40);

/// How loud the earbuds are taken to be when the sound is at its fullest and the volume is at the top, in decibels: what the estimate hangs on. The computer has no ear, so this is a guess that fits a pair of earbuds that plays neither softly nor loud; a pair that plays softly is quieter than it says, and one that plays loud is louder.
pub const FULLEST: f32 = 100.0;

/// An endpoint's id as the audio interfaces name it: the last part of the id of its device node (`SWD\MMDEVAPI\{0.0.0.00000000}.{…}` gives `{0.0.0.00000000}.{…}`), as the two are seen to be the same. Windows asks that an endpoint's id be taken as it is: should it ever differ, this is where to look, for then an endpoint opens nothing.
pub fn endpoint_id(instance_id: &str) -> Option<&str> {
    let last = instance_id.rsplit('\\').next()?;
    last.starts_with('{').then_some(last)
}

/// The sound endpoints of each device, by the device's address, pre-converted to audio endpoint ids and wrapped in `Arc<[String]>` so 25 Hz polling allocates nothing.
static ENDPOINTS: Mutex<Vec<(String, Arc<[String]>)>> = Mutex::new(Vec::new());

fn empty_endpoints() -> Arc<[String]> {
    static EMPTY: OnceLock<Arc<[String]>> = OnceLock::new();
    Arc::clone(EMPTY.get_or_init(|| Arc::from(Vec::<String>::new())))
}

/// Notes what a reading found of every device: for each, the ids of the device nodes that are its sound endpoints. Which of them plays and which records is asked of the endpoint when it is opened, not read of its node.
pub(crate) fn note(found: Vec<(String, Vec<String>)>) {
    let converted = found
        .into_iter()
        .map(|(address, nodes)| {
            let ids: Vec<String> = nodes.iter().filter_map(|node| endpoint_id(node).map(str::to_owned)).collect();
            (address, Arc::<[String]>::from(ids))
        })
        .collect();
    *ENDPOINTS.lock().unwrap_or_else(PoisonError::into_inner) = converted;
}

/// The endpoints of the device with this address, by their ids as the audio interfaces name them, as the last reading found them. Zero-allocation `Arc` clone on every 40 ms poll.
pub fn endpoints_of(address: &str) -> Arc<[String]> {
    ENDPOINTS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .iter()
        .find(|(of, _)| of == address)
        .map(|(_, found)| Arc::clone(found))
        .unwrap_or_else(empty_endpoints)
}

/// What one moment of sound was, from which a loudness is made: the sound before the volume, the volume as it is set, and of what the sound is made.
#[derive(Clone, Debug, PartialEq)]
pub struct Heard {
    /// The square of the peak of the moment, 0 to 1: the sound before the volume, the stronger the nearer to 1 (loud music a hundredth or so, a whisper a millionth or so).
    pub power: f64,
    /// The volume set on the endpoint, in decibels (0 at the top).
    pub gain_db: f32,
    /// The endpoint is muted.
    pub muted: bool,
    /// How loud each band of the moment's frequencies is, the lowest first: the sound before the volume, on the loudness's scale (`spectrum`). `None` until the endpoint's stream has heard a window of sound, and where the endpoint's sound is of no shape kept here.
    pub bands: Option<Vec<f32>>,
}

impl Heard {
    /// The sound of the moment before the volume, in decibels to full scale; nothing played is 0. The decibels of the sound to full scale and how loud full scale is taken to be, summed.
    pub fn signal_db(&self) -> f32 {
        if !(self.power > 0.0) {
            return 0.0;
        }
        (10.0 * self.power.log10() as f32 + FULLEST).clamp(0.0, FULLEST)
    }

    /// How loud the moment is: the sound's own decibels and the volume's, one sum; nothing played and a mute are nothing. (The meter keeps the two apart and makes them one for each column with the volume of now: this is for the tests.)
    #[cfg(test)]
    pub fn decibels(&self) -> f32 {
        loudness_of(self.signal_db(), self.gain_db, self.muted)
    }
}

/// How loud a sound is: the decibels of its sound before the volume and the volume's own, one sum; a mute, or nothing played, is nothing. Never over the fullest, never under nothing. (The two are kept apart until here, as the home page's meter needs them: its columns are the sound of earlier moments, and the volume of now.)
pub fn loudness_of(signal_db: f32, gain_db: f32, muted: bool) -> f32 {
    if muted || signal_db <= 0.0 {
        return 0.0;
    }
    (signal_db + gain_db).clamp(0.0, FULLEST)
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

/// An endpoint that is being read: its device, its meter and its volume, the stream that takes what it is sent, what was last read of the volume, and how many moments it has read.
struct Endpoint {
    id: String,
    device: Com,
    meter: Com,
    volume: Com,
    /// The reading of what the endpoint is sent, where Windows gives it in a shape kept here.
    stream: Option<Stream>,
    gain_db: f32,
    muted: bool,
    /// The moments read since it was opened.
    read: usize,
}

/// A stream on an endpoint that takes what the endpoint is sent, as the system mixes it for it, and the reading of its last sound as bands (`spectrum`). It has one on an endpoint that plays: a recording one is never opened for its own sound.
struct Stream {
    client: Com,
    capture: Com,
    analyser: Analyser,
    /// Frames in one 40 ms moment, used to advance silence without allocating a zero buffer.
    moment_frames: usize,
}

impl Drop for Stream {
    fn drop(&mut self) {
        // SAFETY: the client is alive until it is let go, after this; the call writes nothing.
        unsafe { (self.client.table::<IAudioClientVtbl>().Stop)(self.client.object) };
    }
}

impl Stream {
    /// Opens the stream on an endpoint and starts it: what the system mixes for the endpoint, as the endpoint itself says its sound is shaped. `None` where Windows opens it not, or where it mixes the sound in a shape not kept here: the endpoint is then read for its loudness alone.
    fn open(device: &Com) -> Option<Stream> {
        let client = activated(device, &IID_IAUDIO_CLIENT)?;
        let table = client.table::<IAudioClientVtbl>();
        let mut told: *mut WAVEFORMATEX = core::ptr::null_mut();
        // SAFETY: the client is alive, and the call writes one pointer: to the format the endpoint keeps, and gives back on request (`CoTaskMemFree`).
        if unsafe { (table.GetMixFormat)(client.object, &mut told) } < 0 || told.is_null() {
            return None;
        }
        let shape = shape_of(told);
        // SAFETY: the client is alive, its format is the one it just gave, the call reads it, and the session may be none's.
        let opened = unsafe { (table.Initialize)(client.object, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, BUFFER, 0, told, core::ptr::null()) };
        // SAFETY: the pointer is the one the client's call made, and is given back the once.
        unsafe { CoTaskMemFree(told.cast()) };
        if opened < 0 {
            return None;
        }
        let shape = shape?;
        let mut made: *mut c_void = core::ptr::null_mut();
        // SAFETY: the client is alive and opened, and the call writes one object.
        let served = unsafe { (table.GetService)(client.object, &IID_IAUDIO_CAPTURE_CLIENT, &mut made) } >= 0;
        // SAFETY: the object is the one the call made, where it made one.
        let capture = served.then(|| unsafe { Com::take(made) }).flatten()?;
        // SAFETY: the client is alive and opened; the call writes nothing.
        if unsafe { (table.Start)(client.object) } < 0 {
            return None;
        }
        let analyser = Analyser::new(shape);
        let moment_frames = (shape.rate() as usize * 40 / 1000).max(1);
        Some(Stream { client, capture, analyser, moment_frames })
    }

    /// Takes what the stream heard since the moment before and reads the bands once at the end.
    /// Draining all pending 10 ms packets before running one FFT cuts transform work by ~75%.
    /// Returns `false` if WASAPI reports an error (e.g. `AUDCLNT_E_DEVICE_INVALIDATED` on disconnect)
    /// so the endpoint is dropped immediately without reading a teardown peak glitch.
    fn listen(&mut self) -> bool {
        let capture = self.capture.table::<IAudioCaptureClientVtbl>();
        let mut came = false;
        let frame_bytes = self.analyser.frame();
        loop {
            let mut packet = 0u32;
            // SAFETY: the object is alive, and the call writes the one value it is given.
            let hr = unsafe { (capture.GetNextPacketSize)(self.capture.object, &mut packet) };
            if hr < 0 {
                return false;
            }
            if packet == 0 {
                break;
            }
            let (mut data, mut frames, mut flags) = (core::ptr::null_mut::<u8>(), 0u32, 0 as DWORD);
            // SAFETY: the object is alive, a packet waits, and the call writes the three values and gives a pointer into the packet; where the two positions are not asked for.
            let hr = unsafe { (capture.GetBuffer)(self.capture.object, &mut data, &mut frames, &mut flags, core::ptr::null_mut(), core::ptr::null_mut()) };
            if hr < 0 {
                return false;
            }
            if data.is_null() || frames == 0 {
                let _ = unsafe { (capture.ReleaseBuffer)(self.capture.object, frames) };
                break;
            }
            if flags & AUDCLNT_BUFFERFLAGS_SILENT != 0 {
                self.analyser.ingest_silence(frames as usize);
            } else {
                let bytes = frames as usize * frame_bytes;
                // SAFETY: the pointer is into the packet, which is the frames said of it and no less, and is good until the packet is let go below.
                let sound = unsafe { core::slice::from_raw_parts(data, bytes) };
                self.analyser.ingest(sound, false);
            }
            // SAFETY: the packet is the one got above, and let go with as many frames as it gave.
            unsafe { (capture.ReleaseBuffer)(self.capture.object, frames) };
            came = true;
        }
        if !came {
            self.analyser.ingest_silence(self.moment_frames);
        }
        self.analyser.analyze();
        true
    }
}

/// How many moments after an endpoint was opened are let go of: their peaks are not of a moment of the app's own. (As seen on 2026-12-14, where earbuds connect while music starts: the first few moments stood a little over the line, and the home page's meter showed columns in the warning colour for as long as it kept them.)
const WARM_UP: usize = 6;

impl Endpoint {
    /// Opens the endpoint with this id using a shared enumerator on this COM thread, and asks whether it plays.
    fn open(enumerator: &Com, id: &str) -> Opened {
        let wide: Vec<u16> = id.encode_utf16().chain([0]).collect();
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
        let (Some(meter), Some(volume)) = (activated(&device, &IID_IAUDIO_METER_INFORMATION), activated(&device, &IID_IAUDIO_ENDPOINT_VOLUME)) else {
            return Opened::Gone;
        };
        // The stream is a convenience: where Windows opens none, or mixes the sound in a shape not kept here, the endpoint is read for its loudness alone.
        let stream = Stream::open(&device);
        Opened::Playing(Endpoint { id: id.to_owned(), device, meter, volume, stream, gain_db: 0.0, muted: false, read: 0 })
    }

    /// Reads the endpoint for one moment. Checks `GetState == DEVICE_STATE_ACTIVE` every moment
    /// before reading volume or peak so disconnect is noticed within 40 ms and no teardown peak
    /// glitch is ever emitted. `None` where it went with its connection.
    fn hear(&mut self) -> Option<Heard> {
        let device = self.device.table::<IMMDeviceVtbl>();
        let meter = self.meter.table::<IAudioMeterInformationVtbl>();
        let volume = self.volume.table::<IAudioEndpointVolumeVtbl>();
        let mut state = 0 as DWORD;
        // SAFETY: the object is alive, and the call writes the one value it is given.
        if unsafe { (device.GetState)(self.device.object, &mut state) } < 0 || state != DEVICE_STATE_ACTIVE {
            return None;
        }
        let (mut gain_db, mut mute) = (0.0f32, 0 as BOOL);
        // SAFETY: the objects are alive, and each call writes the one value it is given.
        let turned = unsafe { (volume.GetMasterVolumeLevel)(self.volume.object, &mut gain_db) >= 0 && (volume.GetMute)(self.volume.object, &mut mute) >= 0 };
        if !turned || !gain_db.is_finite() {
            return None;
        }
        (self.gain_db, self.muted) = (gain_db, mute != 0);
        // The stream is taken every moment: if WASAPI reports device invalidation, drop the endpoint at once.
        if let Some(stream) = &mut self.stream
            && !stream.listen()
        {
            return None;
        }
        let bands = self.stream.as_ref().and_then(|stream| stream.analyser.bands()).map(<[f32]>::to_vec);
        // The first moments after the opening are not of a moment of their own: nothing is said of them, where they may stand above what is played.
        self.read += 1;
        if self.read <= WARM_UP {
            return Some(Heard { power: 0.0, gain_db: self.gain_db, muted: self.muted, bands: None });
        }
        let mut peak = 0.0f32;
        // SAFETY: the object is alive, and the call writes one value.
        if unsafe { (meter.GetPeakValue)(self.meter.object, &mut peak) } < 0 || !peak.is_finite() || !(0.0..=1.0).contains(&peak) {
            return None;
        }
        // Guard against Bluetooth audio teardown/profile-switch peak glitches: when the loopback
        // FFT spectrum is completely silent (< 1 dB across all 24 bands), a sudden near-full-scale
        // meter spike (>= 0.9) is an endpoint teardown artifact rather than real music.
        if peak >= 0.9
            && let Some(ref b) = bands
            && b.iter().copied().fold(0.0f32, f32::max) < 1.0
        {
            peak = 0.0;
        }
        Some(Heard { power: f64::from(peak) * f64::from(peak), gain_db: self.gain_db, muted: self.muted, bands })
    }
}

/// What the thread that reads keeps open from a moment to the next.
#[derive(Default)]
struct Open {
    /// Reused device enumerator on this COM thread, created lazily.
    enumerator: Option<Com>,
    /// The endpoints it reads, which play: an interface is used on the thread that made it, and let go there.
    playing: Vec<Endpoint>,
    /// The endpoints named that record: not opened again while they are named.
    recording: Vec<String>,
}

impl Open {
    fn enumerator(&mut self) -> Option<&Com> {
        if self.enumerator.is_none() {
            let mut made: *mut c_void = core::ptr::null_mut();
            // SAFETY: makes the enumerator, the one class of the audio interfaces, which writes one object.
            unsafe { CoCreateInstance(&CLSID_MM_DEVICE_ENUMERATOR, core::ptr::null_mut(), CLSCTX_ALL, &IID_IMM_DEVICE_ENUMERATOR, &mut made) };
            // SAFETY: the object is the one the call made, where it made one.
            self.enumerator = unsafe { Com::take(made) };
        }
        self.enumerator.as_ref()
    }

    /// One moment of what the endpoints with these ids play: each named since is opened, each named no longer is let go, and the loudest is said as it was. `None` where none of them is on the machine now.
    fn read(&mut self, ids: &[String]) -> Option<Heard> {
        if ids.is_empty() {
            self.close();
            return None;
        }
        // What is named no longer is let go; what is named since is opened.
        self.playing.retain(|endpoint| ids.contains(&endpoint.id));
        self.recording.retain(|id| ids.contains(id));
        for id in ids {
            if self.playing.iter().any(|endpoint| &endpoint.id == id) || self.recording.contains(id) {
                continue;
            }
            let Some(enumerator) = self.enumerator() else {
                break;
            };
            let opened = Endpoint::open(enumerator, id);
            match opened {
                Opened::Playing(endpoint) => self.playing.push(endpoint),
                Opened::Recording => self.recording.push(id.clone()),
                Opened::Gone => {}
            }
        }
        // The loudest of the endpoints that play is the one in use: the earbuds' own stream, or the one a call comes by.
        let mut loudest: Option<Heard> = None;
        let mut at = 0;
        while at < self.playing.len() {
            match self.playing[at].hear() {
                Some(heard) => {
                    if loudest.as_ref().is_none_or(|until| heard.power > until.power) {
                        loudest = Some(heard);
                    }
                    at += 1;
                }
                None => {
                    self.playing.swap_remove(at);
                    // An active Bluetooth render endpoint just invalidated (disconnect/unplugged):
                    // wake the Bluetooth watcher immediately instead of waiting for slower PnP removal.
                    crate::changes::nudge();
                }
            }
        }
        loudest
    }

    /// Lets every endpoint go, and its stream with it.
    fn close(&mut self) {
        self.playing.clear();
        self.recording.clear();
        self.enumerator = None;
    }
}

/// The way to the thread that reads: what it is asked by, and what it answers by.
struct Line {
    /// Takes the ids of one ask as a shared `Arc<[String]>`, eliminating per-moment `Vec`/`String` cloning.
    asked: mpsc::SyncSender<Arc<[String]>>,
    answered: mpsc::Receiver<Option<Heard>>,
}

/// The thread that reads the endpoints, the one there is. An interface is used on the thread that made it, and a stream is let go on it too (until 2026-12-14 each thread that came to read kept what it opened, and which thread came was not to be chosen: a stream opened so could stay open with no one reading it, and each time another thread came the endpoints were opened anew).
static READER: Mutex<Option<Line>> = Mutex::new(None);

/// How long the thread waits to be asked before it lets what it has open go and ends. The reading ends with the last ask: what the next asks for is opened again.
const IDLE: Duration = Duration::from_secs(2);

/// Makes the thread that reads, and the way to it: `None` where the thread is not made.
fn reader() -> Option<Line> {
    let (asked, asks) = mpsc::sync_channel::<Arc<[String]>>(1);
    let (answer, answered) = mpsc::channel::<Option<Heard>>();
    std::thread::Builder::new()
        .name("earbuddy-sound".into())
        .spawn(move || {
            // SAFETY: COM is entered on this thread the once, as on any thread that uses it. The apartment is free to be any, since none of these interfaces calls back.
            unsafe { CoInitializeEx(core::ptr::null_mut(), COINIT_MULTITHREADED) };
            let mut open = Open::default();
            while let Ok(ids) = asks.recv_timeout(IDLE) {
                let _ = answer.send(open.read(&ids));
            }
            // Asked of nothing for a while (or the way to it let go): what is open is let go, on the thread that opened it.
            open.close();
        })
        .ok()
        .map(|_| Line { asked, answered })
}

/// Reads one moment of what the endpoints with these ids play, as the thread that reads them does it, and says it as it was: the sound before the volume, the volume, and of what the sound is made. `None` where none of them is on the machine now. Named nothing, everything the thread has open is let go at the end of the moment. Thread-safe: the way to the thread is held by one ask at a time.
pub fn sound(ids: &Arc<[String]>) -> Option<Heard> {
    let mut way = READER.lock().unwrap_or_else(PoisonError::into_inner);
    // Closing when no reader thread is alive needs no thread to be spawned.
    if ids.is_empty() {
        if let Some(line) = way.take() {
            if line.asked.send(empty_endpoints()).is_ok() {
                let _ = line.answered.recv();
            }
        }
        return None;
    }
    // Twice at the most: the thread may have ended after `IDLE` right as this ask came, and is made again.
    // Crucially, `Ok(None)` means the thread is alive and found no active endpoint right now — reuse it rather than respawning.
    for _ in 0..2 {
        if way.is_none() {
            *way = reader();
        }
        let Some(line) = way.as_ref() else {
            return None;
        };
        if line.asked.send(Arc::clone(ids)).is_ok() {
            if let Ok(answer) = line.answered.recv() {
                return answer;
            }
        }
        *way = None;
    }
    None
}

/// Releases any open audio endpoints without allocating.
pub fn close_sound() {
    let _ = sound(&empty_endpoints());
}

/// The sound of the moment as the home page's meter shows it: of what it is made, as the bands of its frequencies (`spectrum`; until 2026-12-14 a place for each of the last two seconds' moments, there being one loudness a moment); the level of the whole of it, followed up at once and let down slowly; and the volume as it was last read. How loud a band is taken to be is `loudness_of` with the volume of now, so that a turn of the knob or the mute moves the columns all together (until 2026-12-14 each moment carried the volume of its own time, read a sixteenth of the moments: the knob came in steps, and a mute went out of the columns one by one).
#[derive(Debug, PartialEq)]
pub struct Followed {
    bands: Vec<f32>,
    followed: f32,
    volume: (f32, bool),
}

/// How much of the way to the sound of the moment the level moves in one moment: a quarter up, so that a beat is with it in three, and a sixteenth down, so that it keeps between two beats and sinks to nothing over two seconds.
const RISE: f32 = 0.25;
const FALL: f32 = 0.0625;

impl Followed {
    /// With no band read yet.
    pub fn new() -> Followed {
        Followed { bands: Vec::new(), followed: 0.0, volume: (0.0, false) }
    }

    /// Takes one moment as it was read; `None` where nothing could be read.
    pub fn push(&mut self, read: Option<Heard>) {
        // The bands are those of the last moment that had them, in tenths (as the level is): a moment without any (where the stream was but just opened, or is of a shape not kept here) leaves them as they were, and what changed by less than a tenth is no change.
        // The volume is the one of now, whatever a moment's had: it is kept from the last moment that read it.
        if let Some(heard) = read.as_ref() {
            if let Some(bands) = heard.bands.as_ref().filter(|bands| bands.len() == BANDS) {
                self.bands.clear();
                self.bands.extend(bands.iter().map(|loud| (loud.clamp(0.0, FULLEST) * 10.0).round() / 10.0));
            }
            self.volume = (heard.gain_db, heard.muted);
        }
        // The level is of the moment's whole sound.
        let now = read.map(|read| read.signal_db()).unwrap_or(0.0);
        self.followed += (now - self.followed) * if now >= self.followed { RISE } else { FALL };
        // What is let down lands at nothing: a level creeping to it by sixteenths would read as sound.
        if self.followed < 0.5 {
            self.followed = 0.0;
        }
    }

    /// The bands of the last moment that had them, the lowest first; none until one did.
    pub fn bands(&self) -> &[f32] {
        &self.bands
    }

    /// The volume of the endpoint, in decibels, and whether it is muted, as last read.
    pub fn volume(&self) -> (f32, bool) {
        self.volume
    }

    /// How loud the sound of the moment is with the volume as it is set now: the sound's own level, followed (the volume's own is not: a turn of the knob and the mute are the person's, and show at once). In decibels; a mute is nothing.
    pub fn level(&self) -> f32 {
        (loudness_of(self.followed, self.volume.0, self.volume.1) * 10.0).round() / 10.0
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
        // The stream's (`audioclient.h`), and how it is asked for (`audiosessiontypes.h`, `audioclient.h`).
        assert_eq!(digits(IID_IAUDIO_CLIENT), "1cb9ad4c-dbfa-4c32-b178-c2f568a703b2");
        assert_eq!(digits(IID_IAUDIO_CAPTURE_CLIENT), "c8adbd64-e71e-48a0-a4de-185c395cd317");
        assert_eq!((AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, AUDCLNT_BUFFERFLAGS_SILENT), (0, 0x0002_0000, 0x2));
        assert_eq!((WAVE_FORMAT_PCM, WAVE_FORMAT_IEEE_FLOAT, WAVE_FORMAT_EXTENSIBLE), (1, 3, 0xFFFE));
        // The two forms of a format as the header packs them (`mmreg.h`, under `pshpack1.h` by `mmsystem.h`): 18 bytes, and the long one with its 22 more, the GUID of the sample's kind at the 24th.
        assert_eq!((core::mem::size_of::<WAVEFORMATEX>(), core::mem::size_of::<WAVEFORMATEXTENSIBLE>(), core::mem::offset_of!(WAVEFORMATEXTENSIBLE, sub)), (18, 40, 24));
        // `EDataFlow` (`mmdeviceapi.h`): `eRender` first, which is why an endpoint that says other than 0 records.
        assert_eq!(E_RENDER, 0);
    }

    /// A format as an endpoint hands it out: its tag, its channels, its rate, the bits a sample has, and where the tag is the long form's the word of its GUID that tells of the kind, and how many bytes of its own it says to have.
    fn format(tag: u16, channels: u16, rate: u32, bits: u16, kind: u32, extra: u16) -> [u8; 40] {
        let mut bytes = [0u8; 40];
        bytes[0..2].copy_from_slice(&tag.to_le_bytes());
        bytes[2..4].copy_from_slice(&channels.to_le_bytes());
        bytes[4..8].copy_from_slice(&rate.to_le_bytes());
        bytes[12..14].copy_from_slice(&(((channels as u32) * ((bits as u32 + 7) / 8)) as u16).to_le_bytes());
        bytes[14..16].copy_from_slice(&bits.to_le_bytes());
        bytes[16..18].copy_from_slice(&extra.to_le_bytes());
        // The long form: the GUID of a kind is the format's own `{0000000x-0000-0010-8000-00aa00389b71}` (`DEFINE_WAVEFORMATEX_GUID`).
        let kind = guid(kind, 0x0000, 0x0010, [0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71]);
        let (data1, data2, data3, data4) = (kind.Data1.to_le_bytes(), kind.Data2.to_le_bytes(), kind.Data3.to_le_bytes(), kind.Data4);
        bytes[24..28].copy_from_slice(&data1);
        bytes[28..30].copy_from_slice(&data2);
        bytes[30..32].copy_from_slice(&data3);
        bytes[32..40].copy_from_slice(&data4);
        bytes
    }

    /// The shape of the sound is read off a format as the endpoint writes it, and a shape not kept here is none: such an endpoint is read for its loudness alone.
    #[test]
    fn reads_the_shape_of_a_format_and_none_of_one_not_kept() {
        let floating = format(WAVE_FORMAT_IEEE_FLOAT, 2, 48_000, 32, 0, 0);
        assert_eq!(shape_of(floating.as_ptr().cast::<WAVEFORMATEX>()), Some(Shape::Float { channels: 2, rate: 48_000 }));
        let whole = format(WAVE_FORMAT_PCM, 1, 16_000, 16, 0, 0);
        assert_eq!(shape_of(whole.as_ptr().cast::<WAVEFORMATEX>()), Some(Shape::Sixteen { channels: 1, rate: 16_000 }));
        // What a machine mixes in, as a rule: the long form of the floating point, stereo.
        let long = format(WAVE_FORMAT_EXTENSIBLE, 2, 48_000, 32, WAVE_FORMAT_IEEE_FLOAT as u32, 22);
        assert_eq!(shape_of(long.as_ptr().cast::<WAVEFORMATEX>()), Some(Shape::Float { channels: 2, rate: 48_000 }));
        // The long form says its kind by its GUID alone: the tag of the whole numbers is it, here.
        let long_whole = format(WAVE_FORMAT_EXTENSIBLE, 2, 44_100, 16, WAVE_FORMAT_PCM as u32, 22);
        assert_eq!(shape_of(long_whole.as_ptr().cast::<WAVEFORMATEX>()), Some(Shape::Sixteen { channels: 2, rate: 44_100 }));
        // The long form with less of it than it has is taken as the short one, which says by its tag: and the tag is none kept here.
        let short = format(WAVE_FORMAT_EXTENSIBLE, 2, 48_000, 32, WAVE_FORMAT_IEEE_FLOAT as u32, 0);
        assert_eq!(shape_of(short.as_ptr().cast::<WAVEFORMATEX>()), None);
        // Twenty-four bits, and a kind the reading does not keep.
        let deep = format(WAVE_FORMAT_EXTENSIBLE, 2, 48_000, 24, WAVE_FORMAT_PCM as u32, 22);
        assert_eq!(shape_of(deep.as_ptr().cast::<WAVEFORMATEX>()), None);
    }

    #[test]
    fn takes_the_last_part_of_a_node_s_id_as_the_endpoint_s_id() {
        assert_eq!(endpoint_id(r"SWD\MMDEVAPI\{0.0.0.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"), Some("{0.0.0.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"));
        assert_eq!(endpoint_id(r"SWD\MMDEVAPI\{0.0.1.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"), Some("{0.0.1.00000000}.{5D1B281B-8C22-4BCC-AB33-7125E7C9DFB5}"));
        assert_eq!(endpoint_id("{bare}"), Some("{bare}"));
        assert_eq!(endpoint_id("BTHENUM\\DEV"), None);
    }

    /// A moment whose sound before the volume is these decibels, the volume at the top, its bands not read.
    fn signal(db: f32) -> Heard {
        Heard { power: 10f64.powf(f64::from((db - FULLEST) / 10.0)), gain_db: 0.0, muted: false, bands: None }
    }

    /// A moment of a sound whose square of a peak it is, with the volume and the mute as said, its bands not read.
    fn moment(power: f64, gain_db: f32, muted: bool) -> Heard {
        Heard { power, gain_db, muted, bands: None }
    }

    /// The sound's own decibels and the volume's are one sum; nothing played and a mute are nothing.
    #[test]
    fn adds_the_volume_to_the_sound() {
        assert_eq!(moment(1.0, 0.0, false).decibels(), 100.0);
        let full_at_half = moment(0.25, 0.0, false).decibels();
        assert!((full_at_half - 93.97).abs() < 0.01, "{full_at_half}");
        // As seen on a machine: a peak of 0.25 with the volume at -15.1 dB.
        let heard = moment(0.0625, -15.1, false).decibels();
        assert!((heard - 72.9).abs() < 0.1, "{heard}");
        // A pause in loud music: a peak of a ten-thousandth.
        let pause = moment(1e-8, -15.1, false).decibels();
        assert!((pause - 4.9).abs() < 0.1, "{pause}");
        assert_eq!(moment(1.0, 0.0, true).decibels(), 0.0);
        assert_eq!(moment(0.0, 0.0, false).decibels(), 0.0);
        assert_eq!(moment(f64::NAN, 0.0, false).decibels(), 0.0);
        assert_eq!(moment(-1.0, 0.0, false).decibels(), 0.0);
        // Never over the fullest, never under nothing.
        assert_eq!(moment(4.0, 6.0, false).decibels(), 100.0);
        assert_eq!(moment(1e-8, -96.0, false).decibels(), 0.0);
        // The sound and the volume are each kept, for the meter to make loudness of with the volume of now.
        assert!((signal(60.0).signal_db() - 60.0).abs() < 0.001);
        assert_eq!(loudness_of(60.0, -10.0, false), 50.0);
        assert_eq!(loudness_of(60.0, -10.0, true), 0.0);
        assert_eq!(loudness_of(0.0, 0.0, false), 0.0);
        assert_eq!(loudness_of(60.0, 60.0, false), 100.0);
    }

    /// A moment whose bands are these, the sound before the volume being what its loudest band says.
    fn spectred(bands: Vec<f32>) -> Heard {
        let loudest = bands.iter().copied().fold(0.0f32, f32::max);
        Heard { bands: Some(bands), ..moment(10f64.powf(f64::from((loudest - FULLEST) / 10.0)), 0.0, false) }
    }

    /// The level follows the sound up at once and down slowly, and stands with the volume of now; the bands are those of the last moment that had them, in tenths.
    #[test]
    fn follows_the_sound_up_at_once_and_down_slowly_and_keeps_the_bands() {
        let mut followed = Followed::new();
        followed.push(Some(signal(60.0)));
        assert_eq!(followed.level(), 15.0);
        for _ in 0..10 {
            followed.push(Some(signal(60.0)));
        }
        assert!((followed.level() - 57.5).abs() < 0.2, "{}", followed.level());
        // The volume is now's, as soon as it is read. The mute is nothing at once, and unmuted the sound is back.
        for _ in 0..10 {
            followed.push(Some(Heard { gain_db: -10.0, ..signal(60.0) }));
        }
        assert_eq!(followed.volume(), (-10.0, false));
        // Ten of so much: moved at once by the ten the knob turned.
        assert!((followed.level() - 49.9).abs() < 0.1, "{}", followed.level());
        followed.push(Some(Heard { gain_db: -10.0, muted: true, ..signal(60.0) }));
        assert_eq!(followed.level(), 0.0);
        followed.push(Some(signal(60.0)));
        assert!((followed.level() - 59.9).abs() < 0.1, "{}", followed.level());
        for _ in 0..10 {
            followed.push(Some(signal(60.0)));
        }
        assert!((followed.level() - 60.0).abs() < 0.1, "{}", followed.level());
        let high = followed.level();
        followed.push(Some(signal(0.0)));
        assert!(followed.level() < high && followed.level() > high - 5.0, "{}", followed.level());
        for _ in 0..130 {
            followed.push(Some(signal(0.0)));
        }
        assert_eq!(followed.level(), 0.0);
        // Where no moment was read, the volume of the last that was read stands.
        followed.push(None);
        assert_eq!(followed.volume(), (0.0, false));

        // The bands: none until a moment has them; then those of the last that did, in tenths; a moment with none (its stream but just opened, or a shape not kept here) and a moment read not at all leave them as they were; and a reading of other than all the bands is none.
        let bands: Vec<f32> = (0..BANDS).map(|band| 20.0 + band as f32 * 2.44).collect();
        let mut heard = Followed::new();
        assert!(heard.bands().is_empty());
        heard.push(Some(Heard { bands: Some(vec![50.0; BANDS - 1]), ..signal(60.0) }));
        assert!(heard.bands().is_empty());
        heard.push(Some(spectred(bands.clone())));
        assert_eq!(heard.bands().len(), BANDS);
        assert!((heard.bands()[0] - 20.0).abs() < 1e-5 && (heard.bands()[BANDS - 1] - 76.1).abs() < 1e-5, "{:?}", heard.bands());
        for (band, (kept, read)) in heard.bands().iter().zip(bands.iter()).enumerate() {
            assert!((kept - read).abs() < 0.051, "{band}: {kept} for {read}");
        }
        heard.push(None);
        heard.push(Some(signal(50.0)));
        assert!((heard.bands()[BANDS - 1] - 76.1).abs() < 1e-5);
        // What is over the fullest is the fullest.
        heard.push(Some(spectred(vec![120.0; BANDS])));
        assert_eq!(heard.bands(), vec![FULLEST; BANDS].as_slice());
    }

    /// Empty endpoint asks never spawn a reader thread, and missing endpoints reuse the existing thread instead of respawning.
    #[test]
    fn empty_or_missing_endpoints_do_not_spawn_extra_threads() {
        let empty = empty_endpoints();
        assert!(sound(&empty).is_none());
        assert!(READER.lock().unwrap_or_else(PoisonError::into_inner).is_none());
        // Asking for a nonexistent endpoint creates one reader thread and keeps reusing it.
        let fake: Arc<[String]> = Arc::from(vec!["{0.0.0.00000000}.{00000000-0000-0000-0000-000000000000}".to_owned()]);
        assert!(sound(&fake).is_none());
        assert!(READER.lock().unwrap_or_else(PoisonError::into_inner).is_some());
        assert!(sound(&fake).is_none());
        assert!(READER.lock().unwrap_or_else(PoisonError::into_inner).is_some());
        // Closing tears down the reader cleanly.
        close_sound();
        assert!(READER.lock().unwrap_or_else(PoisonError::into_inner).is_none());
    }

    /// Not a check: what the endpoints named on the command line read as (the earbuds connected and playing), their bands from the lowest to the highest, and what a reading costs: for the developer.
    ///   cargo test reads_its_endpoints -- --ignored --nocapture
    #[test]
    #[ignore]
    fn reads_its_endpoints() {
        let ids: Arc<[String]> = Arc::from(std::env::args().skip(1).filter_map(|node| endpoint_id(&node).map(str::to_owned)).collect::<Vec<_>>());
        let mut followed = Followed::new();
        let (mut taken, mut most) = (0u128, 0u128);
        for at in 0..250 {
            let started = Instant::now();
            let heard = sound(&ids);
            let cost = started.elapsed();
            if at > 0 {
                taken += cost.as_micros();
                most = most.max(cost.as_micros());
            }
            followed.push(heard);
            let (gain, muted) = followed.volume();
            let bands = followed.bands().iter().map(|loud| format!(" {loud:5.1}")).collect::<String>();
            println!("{:5.1} dB {}{}", followed.level(), followed.bands().iter().map(|loud| format!("|{}", "#".repeat((loud / 2.0) as usize))).collect::<String>(), if at % 25 == 4 { format!("  volume {gain:6.1} dB, muted {muted}:{bands}") } else { String::new() });
            std::thread::sleep(MOMENT.saturating_sub(started.elapsed()));
        }
        println!("one moment's reading: {} µs, the most {} µs", taken / 249, most);
    }

    /// Not a check, for the developer only: what one endpoint's stream hears of its sound, band by band (each as the loudest of its frequencies says of it), as read and as followed, that the meter's way with it may be chosen from real sound. The endpoint's id is the first argument; it is to be playing.
    ///   cargo test says_each_band -- --ignored --nocapture "<the endpoint's id>"
    #[test]
    #[ignore]
    fn says_each_band() {
        let Some(id) = std::env::args().skip(1).find_map(|node| endpoint_id(&node).map(str::to_owned)) else {
            panic!("the id of an endpoint that plays, as the first argument");
        };
        // SAFETY: COM is entered on this thread the once, as on any thread that uses it.
        unsafe { CoInitializeEx(core::ptr::null_mut(), COINIT_MULTITHREADED) };
        let mut open = Open::default();
        let enumerator = open.enumerator().expect("COM enumerator");
        let Opened::Playing(mut endpoint) = Endpoint::open(enumerator, &id) else {
            panic!("the endpoint is not one that plays now");
        };
        let row = |bands: &[f32]| bands.iter().map(|loud| format!(" {loud:5.1}")).collect::<Vec<_>>().join("");
        for _ in 0..300 {
            let started = Instant::now();
            let _ = endpoint.hear();
            if let Some(stream) = endpoint.stream.as_ref().filter(|stream| stream.analyser.bands().is_some()) {
                println!("L{}\nF{}", row(stream.analyser.said()), row(stream.analyser.bands().unwrap_or(&[])));
            }
            std::thread::sleep(MOMENT.saturating_sub(started.elapsed()));
        }
    }
}
