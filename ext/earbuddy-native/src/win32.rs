//! The Win32 calls the monitor makes, declared here so the crate needs no
//! Windows bindings: SetupAPI, which lists the devices and the properties
//! Windows keeps for them, the registry, for the desktop's appearance and
//! the taskbar's icons, the opening of a file, to ask whether it could be
//! renamed, and COM, through which the sound endpoints are read.

#![allow(non_snake_case)]

use core::ffi::c_void;
use std::sync::OnceLock;

pub type HANDLE = *mut c_void;
pub type HDEVINFO = HANDLE;
pub type DWORD = u32;
pub type DEVPROPTYPE = u32;
pub type DEVINST = u32;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(C)]
pub struct GUID {
    pub Data1: u32,
    pub Data2: u16,
    pub Data3: u16,
    pub Data4: [u8; 8],
}

pub(crate) const fn guid(Data1: u32, Data2: u16, Data3: u16, Data4: [u8; 8]) -> GUID {
    GUID { Data1, Data2, Data3, Data4 }
}

/// A device property's key: the property set and the property's id in it.
#[derive(Clone, Copy)]
#[repr(C)]
pub struct DEVPROPKEY {
    pub fmtid: GUID,
    pub pid: u32,
}

pub(crate) const fn key(fmtid: GUID, pid: u32) -> DEVPROPKEY {
    DEVPROPKEY { fmtid, pid }
}

#[derive(Clone, Copy)]
#[repr(C)]
pub struct SP_DEVINFO_DATA {
    pub cbSize: DWORD,
    pub ClassGuid: GUID,
    pub DevInst: DEVINST,
    pub Reserved: usize,
}

pub const INVALID_HANDLE_VALUE: HANDLE = usize::MAX as HANDLE;
pub const DIGCF_PRESENT: DWORD = 0x0000_0002;
pub const DIGCF_ALLCLASSES: DWORD = 0x0000_0004;

// DEVPROP_TYPEMOD_*: how many values a property holds.
pub const DEVPROP_TYPEMOD_ARRAY: DEVPROPTYPE = 0x0000_1000;
pub const DEVPROP_TYPEMOD_LIST: DEVPROPTYPE = 0x0000_2000;
pub const DEVPROP_MASK_TYPE: DEVPROPTYPE = 0x0000_0FFF;
pub const DEVPROP_MASK_TYPEMOD: DEVPROPTYPE = 0x0000_F000;
// DEVPROP_TYPE_* (`devpropdef.h`): a value's base type.
pub const DEVPROP_TYPE_SINT8: DEVPROPTYPE = 0x0000_0002;
pub const DEVPROP_TYPE_BYTE: DEVPROPTYPE = 0x0000_0003;
pub const DEVPROP_TYPE_SINT16: DEVPROPTYPE = 0x0000_0004;
pub const DEVPROP_TYPE_UINT16: DEVPROPTYPE = 0x0000_0005;
pub const DEVPROP_TYPE_SINT32: DEVPROPTYPE = 0x0000_0006;
pub const DEVPROP_TYPE_UINT32: DEVPROPTYPE = 0x0000_0007;
pub const DEVPROP_TYPE_SINT64: DEVPROPTYPE = 0x0000_0008;
pub const DEVPROP_TYPE_UINT64: DEVPROPTYPE = 0x0000_0009;
pub const DEVPROP_TYPE_GUID: DEVPROPTYPE = 0x0000_000D;
pub const DEVPROP_TYPE_FILETIME: DEVPROPTYPE = 0x0000_0010;
pub const DEVPROP_TYPE_BOOLEAN: DEVPROPTYPE = 0x0000_0011;
pub const DEVPROP_TYPE_STRING: DEVPROPTYPE = 0x0000_0012;

pub const GUID_DEVCLASS_BLUETOOTH: GUID = guid(
    0xe0cb_f06c,
    0xcd8b,
    0x4647,
    [0xbb, 0x8a, 0x26, 0x3b, 0x43, 0xf0, 0xf9, 0x74],
);
/// The class of the sound endpoints (`SWD\MMDEVAPI\…`), as Windows names
/// it in each one's `DEVPKEY_Device_ClassGuid`. (Once a digit out here, when
/// written from memory, which found no endpoint at all, without a word.)
pub const GUID_DEVCLASS_AUDIOENDPOINT: GUID = guid(
    0xc166_523c,
    0xfe0c,
    0x4a94,
    [0xa5, 0x86, 0xf1, 0xa8, 0x0c, 0xfb, 0xbf, 0x3e],
);

// The property sets of `devpropdef.h`, as that header defines them: a key is
// one of these and an id in it. (Written from the header itself, and kept to
// it by a test: three of them were once a digit out from memory, and what was
// read through them was nothing, which looked like Windows keeping nothing.)
const SET_DEVICE: GUID = guid(
    0xa45c_254e,
    0xdf1c,
    0x4efd,
    [0x80, 0x20, 0x67, 0xd1, 0x46, 0xa8, 0x50, 0xe0],
);
const SET_PNP: GUID = guid(
    0x4340_a6c5,
    0x93fa,
    0x4706,
    [0x97, 0x2c, 0x7b, 0x64, 0x80, 0x08, 0xa5, 0xa7],
);
const SET_PRESENCE: GUID = guid(
    0x540b_947e,
    0x8b40,
    0x45bc,
    [0xa8, 0xa2, 0x6a, 0x0b, 0x89, 0x4c, 0xbd, 0xa2],
);
const SET_CONTAINER: GUID = guid(
    0x8c7e_d206,
    0x3f8a,
    0x4827,
    [0xb3, 0xab, 0xae, 0x9e, 0x1f, 0xae, 0xfc, 0x6c],
);
const SET_CONTAINER_INFO: GUID = guid(
    0x78c3_4fc8,
    0x104a,
    0x4aca,
    [0x9e, 0xa4, 0x52, 0x4d, 0x52, 0x99, 0x6e, 0x57],
);
const SET_ARRIVAL: GUID = guid(
    0x83da_6326,
    0x97a6,
    0x4088,
    [0x94, 0x53, 0xa1, 0x92, 0x3f, 0x57, 0x3b, 0x29],
);
const SET_DRIVER: GUID = guid(
    0xa8b8_65dd,
    0x2e3d,
    0x4094,
    [0xad, 0x97, 0xe5, 0x93, 0xa7, 0x0c, 0x75, 0xd6],
);
const SET_BLUETOOTH: GUID = guid(
    0x2bd6_7d8b,
    0x8beb,
    0x48d5,
    [0x87, 0xe0, 0x6c, 0xda, 0x34, 0x28, 0x04, 0x0a],
);
const SET_CORE: GUID = guid(
    0xb725_f130,
    0x47ef,
    0x101a,
    [0xa5, 0xf1, 0x02, 0x60, 0x8c, 0x9e, 0xeb, 0xac],
);
const SET_BATTERY: GUID = guid(
    0x1040_ad65,
    0x9cbc,
    0x4c66,
    [0x8d, 0x10, 0x4d, 0xce, 0x15, 0x0a, 0xcb, 0x05],
);

/// The device's name: a paired Bluetooth device's is the name it gave when
/// it paired ("AirPlus Pro"), also while it is away. (What the kind of
/// device is called, `DEVPKEY_Device_DeviceDesc`, is no name: "Bluetooth
/// Device" for every one.)
pub const DEVPKEY_NAME: DEVPROPKEY = key(SET_CORE, 10);
/// The name the person gave the device, where they renamed it.
pub const DEVPKEY_DEVICE_FRIENDLY_NAME: DEVPROPKEY = key(SET_DEVICE, 14);
/// The device node's problem code, 0 without one.
pub const DEVPKEY_DEVICE_PROBLEM_CODE: DEVPROPKEY = key(SET_PNP, 3);
/// The device node's status flags, as `CM_Get_DevNode_Status` gives them.
pub const DEVPKEY_DEVICE_DEVNODE_STATUS: DEVPROPKEY = key(SET_PNP, 2);
/// `CM_PROB_PHANTOM`: Windows had this device and does not now, which is how
/// it keeps a Bluetooth LE device that is paired but switched off.
pub const CM_PROB_PHANTOM: u32 = 45;
/// Whether the device node is on the machine. A paired device that is away
/// keeps its nodes too (its problem code says phantom, for an LE one, and
/// nothing for a Classic one): this is no word on whether it is connected.
pub const DEVPKEY_DEVICE_IS_PRESENT: DEVPROPKEY = key(SET_PRESENCE, 5);
/// The device node this one hangs under, by its instance id.
pub const DEVPKEY_DEVICE_PARENT: DEVPROPKEY = key(SET_PNP, 8);
/// The physical device (the mouse, the earbuds) a device node belongs to:
/// its nodes for sound, hands-free and Bluetooth all share one.
pub const DEVPKEY_PNP_CONTAINER_ID: DEVPROPKEY = key(SET_CONTAINER, 2);
/// When the node last arrived, a FILETIME by UTC. An audio endpoint of a
/// Bluetooth device arrives with each connection that makes it.
pub const DEVPKEY_DEVICE_LAST_ARRIVAL_DATE: DEVPROPKEY = key(SET_ARRIVAL, 102);
/// Of a node's driver: when it was made (a FILETIME by UTC), its version,
/// the id it was matched by, and who provided it.
pub const DEVPKEY_DEVICE_DRIVER_DATE: DEVPROPKEY = key(SET_DRIVER, 2);
pub const DEVPKEY_DEVICE_DRIVER_VERSION: DEVPROPKEY = key(SET_DRIVER, 3);
pub const DEVPKEY_DEVICE_MATCHING_DEVICE_ID: DEVPROPKEY = key(SET_DRIVER, 8);
pub const DEVPKEY_DEVICE_DRIVER_PROVIDER: DEVPROPKEY = key(SET_DRIVER, 9);
pub const DEVPKEY_DEVICE_MANUFACTURER: DEVPROPKEY = key(SET_DEVICE, 13);

/// The remote device's address as Windows writes it: `AABBCCDDEEFF`.
pub const DEVPKEY_BLUETOOTH_DEVICE_ADDRESS: DEVPROPKEY = key(SET_BLUETOOTH, 1);
/// The device's class of device; major class 4 is audio and video.
pub const DEVPKEY_BLUETOOTH_CLASS_OF_DEVICE: DEVPROPKEY = key(SET_BLUETOOTH, 4);
/// When the device last connected, a FILETIME, where Windows keeps note of
/// it: a Windows of a newer build keeps it of none of its devices.
pub const DEVPKEY_BLUETOOTH_LAST_CONNECTED_TIME: DEVPROPKEY = key(SET_BLUETOOTH, 11);

/// The percentages of the device's batteries, one byte each (0 is "unknown"
/// to the device that reported it): set while the device is connected and
/// reports its battery, and removed when it goes away.
pub const DEVPKEY_BLUETOOTH_BATTERY: DEVPROPKEY = key(SET_BATTERY, 2);
/// What those batteries are called ("Left", "Right", "Case"), one string per
/// percentage, where the device names them.
pub const DEVPKEY_BLUETOOTH_BATTERY_NAME: DEVPROPKEY = key(SET_BATTERY, 3);

// The other places Windows keeps a Bluetooth device's charge. None of these
// is in the SDK's headers: each is known from what Windows writes.
const SET_HANDSFREE_BATTERY: GUID = guid(
    0x104e_a319,
    0x6ee2,
    0x4701,
    [0xbd, 0x47, 0x8d, 0xdb, 0xf4, 0x25, 0xbb, 0xe5],
);
const SET_BATTERY_LEVEL: GUID = guid(
    0x104e_a375,
    0x3209,
    0x4873,
    [0x8a, 0xa4, 0x41, 0x4a, 0x67, 0xef, 0xe9, 0x90],
);
const SET_BATTERY_FIRST: GUID = guid(
    0x1040_ad65,
    0xb4c1,
    0x4eb5,
    [0x9a, 0x80, 0xee, 0x0a, 0xbf, 0x01, 0x77, 0x0b],
);

/// The charge of a device that talks the hands-free profile, on its
/// "Hands-Free" node (`BTHHFENUM\…`, and its `…111E…` service node): where
/// earbuds that say their charge the way they say it to a phone have it,
/// while the device's own node has none.
pub const DEVPKEY_HANDSFREE_BATTERY: DEVPROPKEY = key(SET_HANDSFREE_BATTERY, 2);
/// When that node last heard the device say its charge, a FILETIME: written
/// while the device is connected and keeps saying it, and kept after.
pub const DEVPKEY_HANDSFREE_CHARGE_TIME: DEVPROPKEY = key(SET_HANDSFREE_BATTERY, 7);
/// A charge of devices that report theirs to Windows in a way of their own
/// (a HID device's battery strength), where Windows keeps it in this set.
pub const DEVPKEY_BATTERY_LEVEL: DEVPROPKEY = key(SET_BATTERY_LEVEL, 2);
/// The first `DEVPKEY_Bluetooth_Battery`, of older Windows.
pub const DEVPKEY_BLUETOOTH_BATTERY_FIRST: DEVPROPKEY = key(SET_BATTERY_FIRST, 2);
/// Whether the device as a whole (the earbuds, with all their nodes) is
/// connected; a Boolean where Windows says, and nothing where it does not.
pub const DEVPKEY_CONTAINER_IS_CONNECTED: DEVPROPKEY = key(SET_CONTAINER_INFO, 55);

// The registry: the desktop's appearance, and where the taskbar keeps its icons.
pub type HKEY = HANDLE;
pub const HKEY_CURRENT_USER: HANDLE = 0x8000_0001usize as HANDLE;
/// The value has to be a `REG_DWORD`.
pub const RRF_RT_REG_DWORD: DWORD = 0x0000_0010;
/// The value has to be a `REG_SZ`.
pub const RRF_RT_REG_SZ: DWORD = 0x0000_0002;
/// `ERROR_MORE_DATA`: what `RegGetValueW` says with a buffer too short.
const ERROR_MORE_DATA: i32 = 234;
/// Under `HKEY_CURRENT_USER`: where Windows keeps the settings of the web proxy, the ones its own settings page changes.
const INTERNET_SETTINGS: &str = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings";
/// `STANDARD_RIGHTS_READ | KEY_QUERY_VALUE | KEY_ENUMERATE_SUB_KEYS`.
pub const KEY_READ: DWORD = 0x0002_0009;
pub const KEY_SET_VALUE: DWORD = 0x0000_0002;
pub const REG_SZ: DWORD = 1;
pub const REG_DWORD: DWORD = 4;
/// `SM_CXSMICON` (49): the side of a small icon, in pixels. (`17`, which it
/// is easy to take it for, is `SM_CYFULLSCREEN`.)
pub const SM_CXSMICON: i32 = 49;

/// `DELETE`: the right a file or a folder is opened with to be renamed.
pub const DELETE: DWORD = 0x0001_0000;
/// `FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE`: an opening that keeps nothing from any other.
pub const FILE_SHARE_ALL: DWORD = 0x0000_0007;
/// `OPEN_EXISTING`: what is there is opened, and nothing is made.
pub const OPEN_EXISTING: DWORD = 3;
/// `FILE_FLAG_OPEN_REPARSE_POINT`: a link is opened as the link it is, not as what it names.
pub const FILE_FLAG_OPEN_REPARSE_POINT: DWORD = 0x0020_0000;
/// `FILE_FLAG_BACKUP_SEMANTICS`: a folder is opened too, as a file is.
pub const FILE_FLAG_BACKUP_SEMANTICS: DWORD = 0x0200_0000;

#[link(name = "setupapi")]
unsafe extern "system" {
    pub unsafe fn SetupDiGetClassDevsW(
        class_guid: *const GUID,
        enumerator: *const u16,
        hwnd_parent: HANDLE,
        flags: DWORD,
    ) -> HDEVINFO;
    pub unsafe fn SetupDiEnumDeviceInfo(
        device_info_set: HDEVINFO,
        member_index: DWORD,
        device_info_data: *mut SP_DEVINFO_DATA,
    ) -> i32;
    pub unsafe fn SetupDiGetDeviceInstanceIdW(
        device_info_set: HDEVINFO,
        device_info_data: *mut SP_DEVINFO_DATA,
        device_instance_id: *mut u16,
        device_instance_id_size: DWORD,
        required_size: *mut DWORD,
    ) -> i32;
    pub unsafe fn SetupDiGetDevicePropertyW(
        device_info_set: HDEVINFO,
        device_info_data: *const SP_DEVINFO_DATA,
        property_key: *const DEVPROPKEY,
        property_type: *mut DEVPROPTYPE,
        property_buffer: *mut u8,
        property_buffer_size: DWORD,
        required_size: *mut DWORD,
        flags: DWORD,
    ) -> i32;
    pub unsafe fn SetupDiDestroyDeviceInfoList(device_info_set: HDEVINFO) -> i32;
}

// What Windows tells of its devices as they come, start and go: `cfgmgr32.h`.

/// `CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE` (a filter by a device interface class).
pub const CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE: i32 = 0;
/// `CM_NOTIFY_FILTER_TYPE_DEVICEINSTANCE` (a filter by a device instance) and `CM_NOTIFY_FILTER_FLAG_ALL_DEVICE_INSTANCES` (for every device there is).
pub const CM_NOTIFY_FILTER_TYPE_DEVICEINSTANCE: i32 = 2;
pub const CM_NOTIFY_FILTER_FLAG_ALL_DEVICE_INSTANCES: DWORD = 0x0000_0002;
/// `CM_NOTIFY_ACTION_DEVICEINTERFACEARRIVAL` and `…_DEVICEINTERFACEREMOVAL`: fired immediately when an audio or Bluetooth interface comes or goes.
pub const CM_NOTIFY_ACTION_DEVICEINTERFACEARRIVAL: i32 = 0x0000_0000;
pub const CM_NOTIFY_ACTION_DEVICEINTERFACEREMOVAL: i32 = 0x0000_0001;
/// `DEVINTERFACE_AUDIO_RENDER` (`mmdeviceapi.h`): fires immediately as an audio render endpoint becomes active or unplugged/removed.
pub const DEVINTERFACE_AUDIO_RENDER: GUID = guid(0xe632_7cad, 0xdcec, 0x4949, [0xae, 0x8a, 0x99, 0x1e, 0x97, 0x6a, 0x79, 0xd2]);
/// `KSCATEGORY_AUDIO` (`ksmedia.h`): fires immediately as Bluetooth A2DP/HFP audio driver interfaces arrive or tear down.
pub const KSCATEGORY_AUDIO: GUID = guid(0x6994_ad04, 0x93ef, 0x11d0, [0xa3, 0xcc, 0x00, 0xa0, 0xc9, 0x22, 0x31, 0x96]);
/// `CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED`, `…_DEVICEINSTANCESTARTED` and `…_DEVICEINSTANCEREMOVED`: what a filter of that type is told.
pub const CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED: i32 = 0x0000_0007;
pub const CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED: i32 = 0x0000_0008;
pub const CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED: i32 = 0x0000_0009;
/// `CR_SUCCESS`, what `CM_Register_Notification` returns when it is asked, and `ERROR_SUCCESS`, what its callback is to return.
pub const CR_SUCCESS: DWORD = 0x0000_0000;
/// `CR_BUFFER_SMALL`: `CM_Get_DevNode_PropertyW` needs a larger output buffer.
pub const CR_BUFFER_SMALL: DWORD = 0x0000_001A;
/// `CM_LOCATE_DEVNODE_PHANTOM`: locate a device node even when remembered/offline.
pub const CM_LOCATE_DEVNODE_PHANTOM: DWORD = 0x0000_0001;
pub const ERROR_SUCCESS: DWORD = 0x0000_0000;
/// `MAX_DEVICE_ID_LEN`, as the filter names it: `General size definitions`.
pub const MAX_DEVICE_ID_LEN: usize = 200;

/// `CM_NOTIFY_FILTER`: its size, its flags, the type it filters by, and what that type goes by, in one place: a GUID, a handle, or an instance id, which is the widest. (Where every device is asked after, the instance id is to be an empty string.)
#[repr(C)]
pub struct CM_NOTIFY_FILTER {
    pub cbSize: DWORD,
    pub Flags: DWORD,
    pub FilterType: i32,
    pub Reserved: DWORD,
    pub u: [u16; MAX_DEVICE_ID_LEN],
}

/// `CM_NOTIFY_EVENT_DATA`: the type the filter had, a word kept back, and in a union what is told (a GUID with a symbolic link, a handle's event, or an instance id). What the union holds is read from the bytes an event's size bounds: the id is as long as it says, not as this one unit.
#[repr(C)]
pub struct CM_NOTIFY_EVENT_DATA {
    pub FilterType: i32,
    pub Reserved: DWORD,
    pub u: [u16; 1],
}
#[link(name = "cfgmgr32")]
unsafe extern "system" {
    /// Asks to be told of the PnP events the filter names. The callback is to return at once with `ERROR_SUCCESS`, starting a thread for anything that may block; `CR_SUCCESS` says it is asked. It is called on a thread of Windows' own with the registration, nothing or the context given, the action, the data and that data's size.
    pub unsafe fn CM_Register_Notification(
        pFilter: *mut CM_NOTIFY_FILTER,
        pContext: *mut c_void,
        pCallback: Option<unsafe extern "system" fn(hNotify: HANDLE, Context: *mut c_void, Action: i32, EventData: *mut CM_NOTIFY_EVENT_DATA, EventDataSize: DWORD) -> DWORD>,
        pNotifyContext: *mut HANDLE,
    ) -> DWORD;
    pub unsafe fn CM_Locate_DevNodeW(pdnDevInst: *mut DEVINST, pDeviceID: *const u16, ulFlags: DWORD) -> DWORD;
    pub unsafe fn CM_Get_DevNode_PropertyW(
        dnDevInst: DEVINST,
        PropertyKey: *const DEVPROPKEY,
        PropertyType: *mut DEVPROPTYPE,
        PropertyBuffer: *mut u8,
        PropertyBufferSize: *mut DWORD,
        ulFlags: DWORD,
    ) -> DWORD;
}

#[link(name = "user32")]
unsafe extern "system" {
    pub unsafe fn GetDpiForSystem() -> u32;
    pub unsafe fn GetSystemMetricsForDpi(index: i32, dpi: u32) -> i32;
    unsafe fn EnumWindows(proc: unsafe extern "system" fn(HANDLE, isize) -> i32, param: isize) -> i32;
    unsafe fn GetWindowThreadProcessId(hwnd: HANDLE, pid: *mut u32) -> u32;
    unsafe fn IsWindowVisible(hwnd: HANDLE) -> i32;
    unsafe fn IsIconic(hwnd: HANDLE) -> i32;
    unsafe fn GetClassNameW(hwnd: HANDLE, name: *mut u16, max: i32) -> i32;
    unsafe fn GetForegroundWindow() -> HANDLE;
    unsafe fn SetForegroundWindow(hwnd: HANDLE) -> i32;
    unsafe fn BringWindowToTop(hwnd: HANDLE) -> i32;
    unsafe fn ShowWindow(hwnd: HANDLE, cmd: i32) -> i32;
    unsafe fn SetWindowPos(hwnd: HANDLE, after: HANDLE, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
    unsafe fn AttachThreadInput(attach: u32, attach_to: u32, flag: i32) -> i32;
}

#[link(name = "advapi32")]
unsafe extern "system" {
    pub unsafe fn RegGetValueW(
        hkey: HANDLE,
        sub_key: *const u16,
        value: *const u16,
        flags: DWORD,
        ty: *mut DWORD,
        data: *mut c_void,
        size: *mut DWORD,
    ) -> i32;
    pub unsafe fn RegOpenKeyExW(hkey: HKEY, sub_key: *const u16, options: DWORD, access: DWORD, result: *mut HKEY) -> i32;
    pub unsafe fn RegCloseKey(hkey: HKEY) -> i32;
    pub unsafe fn RegEnumKeyExW(
        hkey: HKEY,
        index: DWORD,
        name: *mut u16,
        name_size: *mut DWORD,
        reserved: *mut DWORD,
        class: *mut u16,
        class_size: *mut DWORD,
        last_write_time: *mut u32,
    ) -> i32;
    pub unsafe fn RegQueryValueExW(hkey: HKEY, value: *const u16, reserved: *mut DWORD, ty: *mut DWORD, data: *mut u8, size: *mut DWORD) -> i32;
    pub unsafe fn RegSetValueExW(hkey: HKEY, value: *const u16, reserved: DWORD, ty: DWORD, data: *const u8, size: DWORD) -> i32;
}

#[link(name = "kernel32")]
unsafe extern "system" {
    pub unsafe fn GetLongPathNameW(short: *const u16, long: *mut u16, length: u32) -> u32;
    pub unsafe fn CompareStringOrdinal(a: *const u16, a_length: i32, b: *const u16, b_length: i32, ignore_case: i32) -> i32;
    pub unsafe fn CreateFileW(name: *const u16, access: DWORD, share: DWORD, security: *const c_void, disposition: DWORD, flags: DWORD, template: HANDLE) -> HANDLE;
    pub unsafe fn CloseHandle(handle: HANDLE) -> i32;
    unsafe fn GetCurrentProcessId() -> u32;
    unsafe fn GetTimeZoneInformation(zone: *mut TimeZoneInformation) -> u32;
    unsafe fn FileTimeToLocalFileTime(utc: *const FileTime, local: *mut FileTime) -> i32;
    #[cfg(test)]
    unsafe fn GetSystemTimeAsFileTime(now: *mut FileTime);
}

#[repr(C)]
struct OSVERSIONINFOW {
    size: DWORD,
    major: DWORD,
    minor: DWORD,
    build: DWORD,
    platform: DWORD,
    service_pack: [u16; 128],
}

#[link(name = "ntdll")]
unsafe extern "system" {
    fn RtlGetVersion(info: *mut OSVERSIONINFOW) -> i32;
}

pub type HRESULT = i32;
pub type BOOL = i32;

/// `COINIT_MULTITHREADED` (`objbase.h`): `COINITBASE_MULTITHREADED`, which is 0 (`combaseapi.h`).
pub const COINIT_MULTITHREADED: DWORD = 0;
/// `CLSCTX_ALL` (`combaseapi.h`): `CLSCTX_INPROC_SERVER | CLSCTX_INPROC_HANDLER | CLSCTX_LOCAL_SERVER | CLSCTX_REMOTE_SERVER`, as `wtypesbase.idl` values them (1, 2, 4 and 16).
pub const CLSCTX_ALL: DWORD = 0x1 | 0x2 | 0x4 | 0x10;
/// `eRender` (`EDataFlow`, `mmdeviceapi.h`): an endpoint that plays; one that records says `eCapture`, 1.
pub const E_RENDER: u32 = 0;
/// `DEVICE_STATE_ACTIVE` (`mmdeviceapi.h`): the endpoint is on the machine.
pub const DEVICE_STATE_ACTIVE: DWORD = 0x0000_0001;

#[link(name = "ole32")]
unsafe extern "system" {
    pub unsafe fn CoInitializeEx(reserved: *mut c_void, co_init: DWORD) -> HRESULT;
    pub unsafe fn CoCreateInstance(class: *const GUID, outer: *mut c_void, context: DWORD, interface: *const GUID, out: *mut *mut c_void) -> HRESULT;
    /// Gives back what an interface's call made for the caller (`combaseapi.h`): the format an endpoint tells its sound by.
    pub unsafe fn CoTaskMemFree(made: *mut c_void);
}

/// The three ways every COM object answers (`unknwn.h`), which are the first three of every interface's table.
#[repr(C)]
pub struct IUnknownVtbl {
    pub QueryInterface: unsafe extern "system" fn(This: *mut c_void, interface: *const GUID, out: *mut *mut c_void) -> HRESULT,
    pub AddRef: unsafe extern "system" fn(This: *mut c_void) -> u32,
    pub Release: unsafe extern "system" fn(This: *mut c_void) -> u32,
}

/// A COM object: the object, and the table of its ways. It is let go, the once, on the thread that made it, when this is.
pub struct Com {
    pub(crate) object: *mut c_void,
    pub(crate) table: *const IUnknownVtbl,
}

impl Com {
    /// Takes the object a call made, where the call made one.
    ///
    /// # Safety
    ///
    /// `object` is a live COM object whose reference the caller hands over here.
    pub(crate) unsafe fn take(object: *mut c_void) -> Option<Com> {
        if object.is_null() {
            return None;
        }
        // A COM object is a pointer to the pointer to its table.
        // SAFETY: as just said, and the table lives as long as the object.
        let table = unsafe { *(object as *const *const IUnknownVtbl) };
        Some(Com { object, table })
    }

    /// Its table as that of another interface: every interface's table starts with IUnknown's three ways.
    pub(crate) fn table<V>(&self) -> &V {
        // SAFETY: the table is as long as the interface's that `V` is, and lives as long as the object.
        unsafe { &*self.table.cast::<V>() }
    }
}

impl Drop for Com {
    fn drop(&mut self) {
        // SAFETY: the object is alive until this releases it, the once.
        unsafe { ((*self.table).Release)(self.object) };
    }
}

/// Cached Windows version `(major, minor, build)` from `RtlGetVersion`: immutable for the life of the process.
fn cached_version() -> Option<(u32, u32, u32)> {
    static VERSION: OnceLock<Option<(u32, u32, u32)>> = OnceLock::new();
    *VERSION.get_or_init(|| {
        let mut info = OSVERSIONINFOW { size: size_of::<OSVERSIONINFOW>() as DWORD, major: 0, minor: 0, build: 0, platform: 0, service_pack: [0; 128] };
        // SAFETY: the struct is as long as it says, and the call only writes it.
        let status = unsafe { RtlGetVersion(&mut info) };
        (status == 0).then_some((info.major, info.minor, info.build))
    })
}

/// The Windows version, as `major.minor.build`: what a report of what was
/// read should say, since what a device keeps where differs by version.
pub fn windows_version() -> Option<String> {
    static TEXT: OnceLock<Option<String>> = OnceLock::new();
    TEXT.get_or_init(|| cached_version().map(|(major, minor, build)| format!("{major}.{minor}.{build}"))).clone()
}

/// The Windows build (19045, 22631, 26300): what says which materials the
/// window manager can draw behind a window. `None` where it cannot be read.
pub fn windows_build() -> Option<u32> {
    cached_version().map(|(_, _, build)| build)
}

/// `path` (UTF-16) as its long name, without a NUL: the same for a file
/// however its name was written, where the volume makes short ones
/// (`PROGRA~1`). In the casing it was given, which a comparison leaves
/// aside (`same_text`). `None` where there is no such file.
pub fn long_path(path: &[u16]) -> Option<Vec<u16>> {
    // A path is at most 32,767 UTF-16 units, its NUL with it.
    let mut long = vec![0u16; 32_768];
    // SAFETY: the string ends in a NUL, and the buffer is as long as said.
    let length = unsafe { GetLongPathNameW(path.as_ptr(), long.as_mut_ptr(), long.len() as DWORD) };
    (length > 0).then(|| long[..length as usize].to_vec())
}

/// Whether two UTF-16 strings are the same letter for letter, case aside:
/// an ordinal comparison, as file names are told apart.
pub fn same_text(a: &[u16], b: &[u16]) -> bool {
    // `CSTR_EQUAL`: what `CompareStringOrdinal` returns for the same text.
    const CSTR_EQUAL: i32 = 2;
    // SAFETY: plain reads of two slices, as long as said.
    unsafe { CompareStringOrdinal(a.as_ptr(), a.len() as i32, b.as_ptr(), b.len() as i32, 1) == CSTR_EQUAL }
}

/// Whether a file or a folder could be renamed now, as things stand: it is
/// opened as a rename opens it, for the right to delete it, keeping nothing
/// from any other and closing it the next moment. `Err` with what Windows
/// said where that was refused, as another having it open in a way a rename
/// clashes with is (`os error 32`), or its being gone.
pub fn renameable(path: &std::path::Path) -> std::io::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    let name: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    // SAFETY: the string ends in a NUL, and the call only reads it.
    let handle = unsafe { CreateFileW(name.as_ptr(), DELETE, FILE_SHARE_ALL, core::ptr::null(), OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS, core::ptr::null_mut()) };
    if handle == INVALID_HANDLE_VALUE {
        return Err(std::io::Error::last_os_error());
    }
    // SAFETY: a handle the call gave, closed here the once.
    unsafe { CloseHandle(handle) };
    Ok(())
}

/// The side of a small icon on the taskbar's display, in pixels: what the
/// taskbar gives an icon (`GetSystemMetricsForDpi` at the system's DPI).
pub fn small_icon_side() -> u32 {
    // SAFETY: plain queries.
    unsafe { GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForSystem()).max(16) as u32 }
}

/// A string as Windows' APIs take it: UTF-16, ending in a NUL.
pub fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

/// The `REG_DWORD` called `name` under the registry key `path` of `hkey` (pre-encoded NUL-terminated UTF-16);
/// `None` when it is not there.
pub fn registry_dword_wide(hkey: HANDLE, path: &[u16], name: &[u16]) -> Option<u32> {
    let (mut value, mut size) = (0u32, size_of::<u32>() as DWORD);
    // SAFETY: the strings end in a NUL, and the buffer is as long as said.
    let status = unsafe {
        RegGetValueW(hkey, path.as_ptr(), name.as_ptr(), RRF_RT_REG_DWORD, core::ptr::null_mut(), (&mut value as *mut u32).cast(), &mut size)
    };
    // `ERROR_SUCCESS`, which every Win32 call returns as a `LONG`.
    (status == 0).then_some(value)
}

/// The `REG_DWORD` called `name` under the registry key `path` of `hkey`;
/// `None` when it is not there.
pub fn registry_dword(hkey: HANDLE, path: &str, name: &str) -> Option<u32> {
    let (path, name) = (wide(path), wide(name));
    registry_dword_wide(hkey, &path, &name)
}

/// The `REG_SZ` called `name` under the registry key `path` of `hkey`, without
/// its NUL; `None` when it is not there.
pub fn registry_string(hkey: HANDLE, path: &str, name: &str) -> Option<String> {
    let (path, name) = (wide(path), wide(name));
    let mut size: DWORD = 0;
    // SAFETY: the strings end in a NUL, and with no buffer the call only says how long the value is.
    let asked = unsafe {
        RegGetValueW(hkey, path.as_ptr(), name.as_ptr(), RRF_RT_REG_SZ, core::ptr::null_mut(), core::ptr::null_mut(), &mut size)
    };
    if asked != 0 && asked != ERROR_MORE_DATA {
        return None;
    }
    // A setting of Windows' is a line, not a document.
    let mut buffer = vec![0u8; size.clamp(2, 65_536) as usize];
    // SAFETY: as above, and the buffer is as long as the length the call gave.
    let read = unsafe {
        RegGetValueW(hkey, path.as_ptr(), name.as_ptr(), RRF_RT_REG_SZ, core::ptr::null_mut(), buffer.as_mut_ptr().cast(), &mut size)
    };
    if read != 0 {
        return None;
    }
    let units: Vec<u16> = buffer.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|&c| c != 0).collect();
    Some(String::from_utf16_lossy(&units))
}

/// The proxy Windows is set to send what goes on the web through, as what a
/// program connects to (`http://127.0.0.1:8080`): `None` where none is set,
/// or a script names it (an automatic configuration script), which only the
/// programs that run such a script can ask.
pub fn system_proxy() -> Option<String> {
    if registry_dword(HKEY_CURRENT_USER, INTERNET_SETTINGS, "ProxyEnable") != Some(1) {
        return None;
    }
    proxy_address(&registry_string(HKEY_CURRENT_USER, INTERNET_SETTINGS, "ProxyServer")?)
}

/// The address in the setting's spelling: `host:port`, which stands for every
/// kind of traffic; or one per kind (`https=…;http=…;socks=…`), from which
/// the secure kind is taken and else the plain one. Socks is left out: it is
/// not what an HTTP proxy is asked as.
fn proxy_address(setting: &str) -> Option<String> {
    let kinds: Vec<(&str, &str)> = setting.split(';').filter_map(|part| part.trim().split_once('=')).map(|(kind, address)| (kind.trim(), address.trim())).collect();
    let chosen = if kinds.is_empty() {
        setting.trim()
    } else if let Some((_, address)) = kinds.iter().find(|(kind, _)| kind.eq_ignore_ascii_case("https")).or_else(|| kinds.iter().find(|(kind, _)| kind.eq_ignore_ascii_case("http"))) {
        *address
    } else {
        return None;
    };
    let chosen = chosen.trim().trim_matches('"').trim();
    let address = chosen.strip_prefix("http://").unwrap_or(chosen);
    // An address is a host and a port: anything else names nothing to connect to.
    if address.is_empty() || address.contains(['/', ' ', '=']) {
        return None;
    }
    Some(format!("http://{address}"))
}

/// A device property as the property store holds it.
#[derive(Clone, Debug, PartialEq)]
pub enum Property {
    String(String),
    Strings(Vec<String>),
    U32(u32),
    /// A signed number, whatever its width.
    Signed(i64),
    Boolean(bool),
    /// A FILETIME: 100 ns intervals since 1601-01-01.
    Filetime(u64),
    Guid(GUID),
    Bytes(Vec<u8>),
    Other,
}

impl Property {
    /// Reads `buf`, a value of `ty`; `None` when the buffer ends too soon.
    pub(crate) fn parse(ty: DEVPROPTYPE, buf: &[u8]) -> Option<Property> {
        let base = ty & DEVPROP_MASK_TYPE;
        let modifier = ty & DEVPROP_MASK_TYPEMOD;
        let u32_at = |at: usize| buf.get(at..at + 4).and_then(|b| <[u8; 4]>::try_from(b).ok()).map(u32::from_le_bytes);
        // The little-endian number of `N` bytes at the start.
        let number = |n: usize| -> Option<i128> {
            match n {
                1 => buf.first().map(|&b| i128::from(b)),
                2 => buf.first_chunk::<2>().map(|b| i128::from(u16::from_le_bytes(*b))),
                4 => buf.first_chunk::<4>().map(|b| i128::from(u32::from_le_bytes(*b))),
                _ => buf.first_chunk::<8>().map(|b| i128::from(u64::from_le_bytes(*b))),
            }
        };
        // The string at `at`, to its terminating NUL.
        let wide = |at: usize| -> Option<String> {
            let rest = buf.get(at..)?;
            let units: Vec<u16> = rest
                .chunks_exact(2)
                .map(|c| u16::from_le_bytes([c[0], c[1]]))
                .take_while(|&c| c != 0)
                .collect();
            Some(String::from_utf16_lossy(&units))
        };
        match (base, modifier) {
            (DEVPROP_TYPE_STRING, 0) => wide(0).map(Property::String),
            // A list of strings as a `REG_MULTI_SZ` holds them: each ends in
            // a NUL, and an empty one ends the list.
            (DEVPROP_TYPE_STRING, DEVPROP_TYPEMOD_LIST) => {
                let units: Vec<u16> = buf.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
                let strings = units.split(|&c| c == 0).filter(|part| !part.is_empty()).map(|part| String::from_utf16_lossy(part)).collect();
                Some(Property::Strings(strings))
            }
            // An array: its size in bytes (the whole buffer), then its elements.
            (DEVPROP_TYPE_BYTE, DEVPROP_TYPEMOD_ARRAY) => Some(Property::Bytes(buf.get(4..)?.to_vec())),
            (DEVPROP_TYPE_BYTE, 0) => buf.first().map(|&b| Property::Bytes(vec![b])),
            (DEVPROP_TYPE_UINT32, 0) => u32_at(0).map(Property::U32),
            (DEVPROP_TYPE_UINT16, 0) => buf.first_chunk::<2>().map(|b| Property::U32(u32::from(u16::from_le_bytes(*b)))),
            (DEVPROP_TYPE_UINT64, 0) => number(8).and_then(|n| u32::try_from(n).ok()).map(Property::U32),
            // A charge someone keeps as a signed number, or as a string with a sign.
            (DEVPROP_TYPE_SINT8 | DEVPROP_TYPE_SINT16 | DEVPROP_TYPE_SINT32 | DEVPROP_TYPE_SINT64, 0) => {
                let bytes = match base {
                    DEVPROP_TYPE_SINT8 => 1,
                    DEVPROP_TYPE_SINT16 => 2,
                    DEVPROP_TYPE_SINT32 => 4,
                    _ => 8,
                };
                let n = number(bytes)?;
                // The sign is the top bit of as many bytes as the type has.
                let bits = bytes * 8;
                let signed = if n >> (bits - 1) & 1 == 1 { n - (1i128 << bits) } else { n };
                Some(Property::Signed(i64::try_from(signed).unwrap_or(i64::MIN)))
            }
            (DEVPROP_TYPE_BOOLEAN, 0) => buf.first().map(|&b| Property::Boolean(b != 0)),
            (DEVPROP_TYPE_FILETIME, 0) => Some(Property::Filetime(u64::from_le_bytes(buf.get(..8)?.try_into().ok()?))),
            (DEVPROP_TYPE_GUID, 0) => Some(Property::Guid(GUID {
                Data1: u32_at(0)?,
                Data2: u16::from_le_bytes(buf.get(4..6)?.try_into().ok()?),
                Data3: u16::from_le_bytes(buf.get(6..8)?.try_into().ok()?),
                Data4: buf.get(8..16)?.try_into().ok()?,
            })),
            _ => Some(Property::Other),
        }
    }

    pub fn as_str(&self) -> Option<&str> {
        match self {
            Property::String(s) => Some(s),
            _ => None,
        }
    }
}

/// Converts a FILETIME (since 1601) to Unix seconds (since 1970); 0 stays 0.
pub fn filetime_to_unix(filetime: u64) -> f64 {
    const UNIX_EPOCH_FILETIME: u64 = 116_444_736_000_000_000;
    filetime.saturating_sub(UNIX_EPOCH_FILETIME) as f64 / 1e7
}

/// A FILETIME's halves, as the Win32 calls take and give them.
#[repr(C)]
#[derive(Clone, Copy)]
struct FileTime {
    low: u32,
    high: u32,
}

impl FileTime {
    fn of(ticks: u64) -> Self {
        Self { low: ticks as u32, high: (ticks >> 32) as u32 }
    }

    fn ticks(self) -> u64 {
        self.low as u64 | (self.high as u64) << 32
    }
}

/// `SYSTEMTIME`, as a time zone's rules name the day its rules change on.
#[repr(C)]
struct SystemTime {
    year: u16,
    week_day: u16,
    month: u16,
    day: u16,
    hour: u16,
    minute: u16,
    second: u16,
    milliseconds: u16,
}

/// `TIME_ZONE_INFORMATION`: what is added to the clock of the zone to have UTC
/// (`bias`, in minutes; negative east of Greenwich), and the two biases of
/// its standard and its daylight time, with the days they change on.
#[repr(C)]
struct TimeZoneInformation {
    bias: i32,
    standard_name: [u16; 32],
    standard_date: SystemTime,
    standard_bias: i32,
    daylight_name: [u16; 32],
    daylight_date: SystemTime,
    daylight_bias: i32,
}

/// A FILETIME as the clock where the computer is says it, as one by UTC.
///
/// Windows notes a Bluetooth device's last connection by the clock of the
/// zone the computer is in, written as a FILETIME as if that clock were
/// UTC's: on a computer at UTC+8 it reads a moment eight hours later than
/// the one it names (seen on Windows 11 26300: a device that went away at
/// 23:09 was noted at `07:09` the day after). What a hands-free node heard
/// of a device's charge is by UTC, as a FILETIME usually is, and is not
/// passed here (seen on the same Windows: while a device was connected and
/// reporting, it read as the moment itself). The rest takes a FILETIME to be
/// by UTC, so the note is said here as the moment it was, by the zone as it
/// is set now.
pub fn local_filetime(filetime: u64) -> u64 {
    const MINUTE: u64 = 10_000_000 * 60;
    let whole = filetime / MINUTE * MINUTE;
    // SAFETY: each call takes only the struct it names, and reads or writes no more of it than its type says.
    unsafe {
        let mut zone: TimeZoneInformation = core::mem::zeroed();
        if GetTimeZoneInformation(&mut zone) != u32::MAX {
            // A zone has one clock in its standard time and another in its daylight time, so the clock given may be either: one candidate by each, and the conversion
            // the other way says which of them is a moment whose clock there is the one given (the other lands outside that time by the hour between them).
            for bias in [zone.standard_bias, zone.daylight_bias] {
                let candidate = (whole as i64 + (zone.bias as i64 + bias as i64) * MINUTE as i64) as u64;
                let mut back = FileTime::of(candidate);
                if FileTimeToLocalFileTime(&back, &mut back) != 0 && back.ticks() == whole {
                    return candidate + (filetime % MINUTE);
                }
            }
            // A clock that comes in no year (in the hour a zone skips when its daylight time begins): the standard clock's moment.
            return (whole as i64 + (zone.bias as i64 + zone.standard_bias as i64) * MINUTE as i64) as u64 + (filetime % MINUTE);
        }
    }
    filetime
}

/// A device of an enumeration, to read its properties while it is open.
pub struct Device<'a> {
    info_set: HDEVINFO,
    data: SP_DEVINFO_DATA,
    range: core::marker::PhantomData<&'a ()>,
}

/// Locates a PnP device node (present or phantom) by its NUL-terminated UTF-16 instance id, returning its `DEVINST`.
pub fn locate_devnode(instance_id_wide: &[u16]) -> Option<DEVINST> {
    let mut devinst: DEVINST = 0;
    // SAFETY: `instance_id_wide` is NUL-terminated and `CM_Locate_DevNodeW` only reads it.
    let status = unsafe { CM_Locate_DevNodeW(&mut devinst, instance_id_wide.as_ptr(), CM_LOCATE_DEVNODE_PHANTOM) };
    (status == CR_SUCCESS).then_some(devinst)
}

/// Reads a single property directly from a `DEVINST` via `CM_Get_DevNode_PropertyW` using a stack buffer
/// so 99% of reads take a single kernel call and zero heap allocations.
pub fn devnode_property(devinst: DEVINST, key: &DEVPROPKEY) -> Option<Property> {
    let mut ty: DEVPROPTYPE = 0;
    let mut stack = [0u8; 256];
    let mut size = stack.len() as DWORD;
    // SAFETY: `stack` is writable for `size` bytes.
    let status = unsafe { CM_Get_DevNode_PropertyW(devinst, key, &mut ty, stack.as_mut_ptr(), &mut size, 0) };
    if status == CR_SUCCESS {
        return Property::parse(ty, &stack[..size as usize]);
    }
    if status != CR_BUFFER_SMALL || size == 0 {
        return None;
    }
    let mut heap = vec![0u8; size as usize];
    // SAFETY: `heap` is allocated to the exact `size` requested by `CM_Get_DevNode_PropertyW`.
    if unsafe { CM_Get_DevNode_PropertyW(devinst, key, &mut ty, heap.as_mut_ptr(), &mut size, 0) } != CR_SUCCESS {
        return None;
    }
    Property::parse(ty, &heap[..size as usize])
}

impl Device<'_> {
    /// Its instance id, such as `BTHENUM\DEV_AABBCCDDEEFF\7&…`, read in one call via a stack buffer.
    pub fn instance_id(&self) -> Option<String> {
        let mut stack = [0u16; 256];
        let mut data = self.data;
        let mut needed: DWORD = 0;
        // SAFETY: `stack` is writable for `stack.len()` UTF-16 units.
        unsafe {
            if SetupDiGetDeviceInstanceIdW(self.info_set, &mut data, stack.as_mut_ptr(), stack.len() as DWORD, &mut needed) != 0 {
                let len = (needed as usize).min(stack.len());
                let end = stack[..len].iter().position(|&c| c == 0).unwrap_or(len);
                return Some(String::from_utf16_lossy(&stack[..end]));
            }
            if needed as usize <= stack.len() {
                return None;
            }
            let mut heap = vec![0u16; needed as usize];
            if SetupDiGetDeviceInstanceIdW(self.info_set, &mut data, heap.as_mut_ptr(), needed, core::ptr::null_mut()) == 0 {
                return None;
            }
            let end = heap.iter().position(|&c| c == 0).unwrap_or(heap.len());
            Some(String::from_utf16_lossy(&heap[..end]))
        }
    }

    /// One of its properties; `None` when the device has no such property.
    /// Uses a stack buffer to satisfy 99% of reads in one syscall with zero heap allocation.
    pub fn property(&self, key: &DEVPROPKEY) -> Option<Property> {
        let mut ty: DEVPROPTYPE = 0;
        let mut stack = [0u8; 256];
        let mut needed: DWORD = 0;
        // SAFETY: `stack` is writable for `stack.len()` bytes.
        unsafe {
            if SetupDiGetDevicePropertyW(self.info_set, &self.data, key, &mut ty, stack.as_mut_ptr(), stack.len() as DWORD, &mut needed, 0) != 0 {
                return Property::parse(ty, &stack[..(needed as usize).min(stack.len())]);
            }
            if needed as usize <= stack.len() {
                return None;
            }
            let mut heap = vec![0u8; needed as usize];
            if SetupDiGetDevicePropertyW(self.info_set, &self.data, key, &mut ty, heap.as_mut_ptr(), needed, &mut needed, 0) == 0 {
                return None;
            }
            Property::parse(ty, &heap[..(needed as usize).min(heap.len())])
        }
    }

    /// One of its properties as the store holds it: its type and its bytes;
    /// `None` when the device has no such property.
    pub fn property_raw(&self, key: &DEVPROPKEY) -> Option<(DEVPROPTYPE, Vec<u8>)> {
        let mut ty: DEVPROPTYPE = 0;
        let mut stack = [0u8; 256];
        let mut needed: DWORD = 0;
        // SAFETY: `stack` is writable for `stack.len()` bytes.
        unsafe {
            if SetupDiGetDevicePropertyW(self.info_set, &self.data, key, &mut ty, stack.as_mut_ptr(), stack.len() as DWORD, &mut needed, 0) != 0 {
                let len = (needed as usize).min(stack.len());
                return Some((ty, stack[..len].to_vec()));
            }
            if needed as usize <= stack.len() {
                return None;
            }
            let mut heap = vec![0u8; needed as usize];
            if SetupDiGetDevicePropertyW(self.info_set, &self.data, key, &mut ty, heap.as_mut_ptr(), needed, &mut needed, 0) == 0 {
                return None;
            }
            heap.truncate(needed as usize);
            Some((ty, heap))
        }
    }
}

/// Lists Windows' devices of `class`: only those on the machine now with
/// `present_only`, remembered ones too (a Bluetooth device that is switched
/// off) without it. Each is handed to `visit` while the enumeration is open.
pub fn with_devices_in<T>(class: &GUID, present_only: bool, mut visit: impl FnMut(Device<'_>) -> Option<T>) -> Vec<T> {
    let mut found = Vec::new();
    // SAFETY: the set opened here is destroyed before this returns, after
    // every device read through it.
    unsafe {
        let info_set = SetupDiGetClassDevsW(
            class,
            core::ptr::null(),
            core::ptr::null_mut(),
            if present_only { DIGCF_PRESENT } else { 0 },
        );
        if info_set.is_null() || info_set == INVALID_HANDLE_VALUE {
            return Vec::new();
        }
        for index in 0u32.. {
            let mut data = SP_DEVINFO_DATA { cbSize: size_of::<SP_DEVINFO_DATA>() as DWORD, ClassGuid: GUID::ZERO, DevInst: 0, Reserved: 0 };
            if SetupDiEnumDeviceInfo(info_set, index, &mut data) == 0 {
                break;
            }
            if let Some(value) = visit(Device { info_set, data, range: core::marker::PhantomData }) {
                found.push(value);
            }
        }
        SetupDiDestroyDeviceInfoList(info_set);
    }
    found
}

/// Lists the devices of an enumerator (`BTHENUM`, `BTHHFENUM`, …), of every
/// class: by `enumerator` (`DIGCF_ALLCLASSES`), only those on the machine
/// now with `present_only`. Each is handed to `visit` while it is open.
pub fn with_enumerated<T>(enumerator: &str, present_only: bool, mut visit: impl FnMut(Device<'_>) -> Option<T>) -> Vec<T> {
    let mut found = Vec::new();
    let enumerator = wide(enumerator);
    // SAFETY: as `with_devices_in`.
    unsafe {
        let info_set = SetupDiGetClassDevsW(
            core::ptr::null(),
            enumerator.as_ptr(),
            core::ptr::null_mut(),
            DIGCF_ALLCLASSES | if present_only { DIGCF_PRESENT } else { 0 },
        );
        if info_set.is_null() || info_set == INVALID_HANDLE_VALUE {
            return Vec::new();
        }
        for index in 0u32.. {
            let mut data = SP_DEVINFO_DATA { cbSize: size_of::<SP_DEVINFO_DATA>() as DWORD, ClassGuid: GUID::ZERO, DevInst: 0, Reserved: 0 };
            if SetupDiEnumDeviceInfo(info_set, index, &mut data) == 0 {
                break;
            }
            if let Some(value) = visit(Device { info_set, data, range: core::marker::PhantomData }) {
                found.push(value);
            }
        }
        SetupDiDestroyDeviceInfoList(info_set);
    }
    found
}

/// Brings this process's visible `NshWindow` (the main EarBuddy window) reliably to the
/// foreground on Windows, working around Windows' foreground-lock when raised asynchronously
/// after a taskbar tray click or tray menu selection. Never leaves `WS_EX_TOPMOST` set.
pub fn bring_window_to_front() -> bool {
    const SW_SHOW: i32 = 5;
    const SW_RESTORE: i32 = 9;
    const HWND_TOPMOST: HANDLE = -1isize as HANDLE;
    const HWND_NOTOPMOST: HANDLE = -2isize as HANDLE;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_SHOWWINDOW: u32 = 0x0040;

    struct Search {
        pid: u32,
        found: HANDLE,
    }

    unsafe extern "system" fn find_main(hwnd: HANDLE, param: isize) -> i32 {
        // SAFETY: `param` points to our stack-allocated `Search` for the duration of `EnumWindows`.
        let search = unsafe { &mut *(param as *mut Search) };
        let mut pid = 0u32;
        unsafe { GetWindowThreadProcessId(hwnd, &mut pid) };
        if pid != search.pid {
            return 1;
        }
        if unsafe { IsWindowVisible(hwnd) } == 0 {
            return 1;
        }
        let mut cls = [0u16; 32];
        let len = unsafe { GetClassNameW(hwnd, cls.as_mut_ptr(), cls.len() as i32) };
        if len > 0 {
            let name = String::from_utf16_lossy(&cls[..len as usize]);
            if name == "NshWindow" {
                search.found = hwnd;
                return 0;
            }
        }
        1
    }

    // SAFETY: only operates on a visible window owned by this process.
    unsafe {
        let mut search = Search { pid: GetCurrentProcessId(), found: core::ptr::null_mut() };
        EnumWindows(find_main, (&mut search as *mut Search) as isize);
        let hwnd = search.found;
        if hwnd.is_null() {
            return false;
        }
        if IsIconic(hwnd) != 0 {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
        if GetForegroundWindow() == hwnd {
            return true;
        }
        if SetForegroundWindow(hwnd) != 0 && GetForegroundWindow() == hwnd {
            return true;
        }
        // Windows foreground lock rejected the bare call (common after async tray clicks):
        // briefly attach to the current foreground window's input queue to transfer activation.
        let fg = GetForegroundWindow();
        let fg_tid = if fg.is_null() { 0 } else { GetWindowThreadProcessId(fg, core::ptr::null_mut()) };
        let win_tid = GetWindowThreadProcessId(hwnd, core::ptr::null_mut());
        let attached = fg_tid != 0 && win_tid != 0 && fg_tid != win_tid && AttachThreadInput(win_tid, fg_tid, 1) != 0;
        let _ = BringWindowToTop(hwnd);
        let _ = ShowWindow(hwnd, SW_SHOW);
        let _ = SetForegroundWindow(hwnd);
        if attached {
            let _ = AttachThreadInput(win_tid, fg_tid, 0);
        }
        if GetForegroundWindow() == hwnd {
            return true;
        }
        // Fallback when foreground is an elevated window (UIPI blocks AttachThreadInput):
        // transiently toggle TOPMOST -> NOTOPMOST to raise Z-order without staying pinned on top.
        let flags = SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW;
        let _ = SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, flags);
        let _ = SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, flags);
        let _ = SetForegroundWindow(hwnd);
        GetForegroundWindow() == hwnd
    }
}

/// A property as the store holds it, for a report: its type, and the bytes
/// it holds (the first 16).
pub fn describe(ty: DEVPROPTYPE, buffer: &[u8]) -> String {
    let bytes: Vec<String> = buffer.iter().take(16).map(|b| format!("{b:02x}")).collect();
    let more = if buffer.len() > 16 { "…" } else { "" };
    format!("type 0x{ty:04x} = [{}]{} ({} bytes)", bytes.join(","), more, buffer.len())
}

impl GUID {
    pub const ZERO: GUID = guid(0, 0, 0, [0; 8]);

    /// In its registry spelling, lower case: `8c7ed206-3f8a-4827-b3ab-ae9e1faef1c4`.
    pub fn to_hex(self) -> String {
        let d = self.Data4;
        format!(
            "{:08x}-{:04x}-{:04x}-{:02x}{:02x}-{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
            self.Data1, self.Data2, self.Data3, d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7]
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A UTF-16 string ending in a NUL, as Windows writes it.
    fn wide(text: &str) -> Vec<u8> {
        text.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect()
    }

    #[test]
    fn says_the_zone_clock_as_the_moment_it_was() {
        // SAFETY: each call takes only the struct it names, of the shape its type says.
        unsafe {
            let mut now = FileTime { low: 0, high: 0 };
            GetSystemTimeAsFileTime(&mut now);
            let utc = now.ticks();
            let mut clock = now;
            assert_ne!(FileTimeToLocalFileTime(&clock, &mut clock), 0, "the zone's clock of now");
            // The clock of the zone, as Windows notes a device's moments: said back as the moment, to the minute (a zone's bias is in whole minutes), wherever the zone is and in whichever of its times now is.
            const MINUTE: u64 = 10_000_000 * 60;
            assert_eq!(local_filetime(clock.ticks()) / MINUTE, utc / MINUTE);
            // The part of a minute a note carries is kept.
            let noted = clock.ticks() / MINUTE * MINUTE + 12_345;
            assert_eq!(local_filetime(noted) % MINUTE, 12_345);
        }
    }

    #[test]
    fn keeps_the_property_keys_as_the_header_defines_them() {
        // `devpropdef.h`, digit for digit: a key is only as right as its digits,
        // and a key that is out reads nothing, without a word.
        let as_written = |key: DEVPROPKEY| format!("{}-{}", key.fmtid.to_hex(), key.pid);
        let expected = [
            (DEVPKEY_NAME, "b725f130-47ef-101a-a5f1-02608c9eebac-10"),
            (DEVPKEY_DEVICE_FRIENDLY_NAME, "a45c254e-df1c-4efd-8020-67d146a850e0-14"),
            (DEVPKEY_DEVICE_PROBLEM_CODE, "4340a6c5-93fa-4706-972c-7b648008a5a7-3"),
            (DEVPKEY_DEVICE_IS_PRESENT, "540b947e-8b40-45bc-a8a2-6a0b894cbda2-5"),
            (DEVPKEY_PNP_CONTAINER_ID, "8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c-2"),
            (DEVPKEY_CONTAINER_IS_CONNECTED, "78c34fc8-104a-4aca-9ea4-524d52996e57-55"),
            (DEVPKEY_BLUETOOTH_DEVICE_ADDRESS, "2bd67d8b-8beb-48d5-87e0-6cda3428040a-1"),
            (DEVPKEY_DEVICE_LAST_ARRIVAL_DATE, "83da6326-97a6-4088-9453-a1923f573b29-102"),
            (DEVPKEY_DEVICE_DRIVER_DATE, "a8b865dd-2e3d-4094-ad97-e593a70c75d6-2"),
            (DEVPKEY_DEVICE_DRIVER_VERSION, "a8b865dd-2e3d-4094-ad97-e593a70c75d6-3"),
            (DEVPKEY_DEVICE_MATCHING_DEVICE_ID, "a8b865dd-2e3d-4094-ad97-e593a70c75d6-8"),
            (DEVPKEY_DEVICE_DRIVER_PROVIDER, "a8b865dd-2e3d-4094-ad97-e593a70c75d6-9"),
            (DEVPKEY_DEVICE_MANUFACTURER, "a45c254e-df1c-4efd-8020-67d146a850e0-13"),
            (DEVPKEY_BLUETOOTH_CLASS_OF_DEVICE, "2bd67d8b-8beb-48d5-87e0-6cda3428040a-4"),
            (DEVPKEY_BLUETOOTH_LAST_CONNECTED_TIME, "2bd67d8b-8beb-48d5-87e0-6cda3428040a-11"),
            (DEVPKEY_HANDSFREE_CHARGE_TIME, "104ea319-6ee2-4701-bd47-8ddbf425bbe5-7"),
            (DEVPKEY_DEVICE_PARENT, "4340a6c5-93fa-4706-972c-7b648008a5a7-8"),
            (DEVPKEY_DEVICE_DEVNODE_STATUS, "4340a6c5-93fa-4706-972c-7b648008a5a7-2"),
            (DEVPKEY_BLUETOOTH_BATTERY, "1040ad65-9cbc-4c66-8d10-4dce150acb05-2"),
            (DEVPKEY_HANDSFREE_BATTERY, "104ea319-6ee2-4701-bd47-8ddbf425bbe5-2"),
        ];
        for (key, digits) in expected {
            assert_eq!(as_written(key), digits);
        }
        assert_eq!(GUID_DEVCLASS_BLUETOOTH.to_hex(), "e0cbf06c-cd8b-4647-bb8a-263b43f0f974");
        assert_eq!(GUID_DEVCLASS_AUDIOENDPOINT.to_hex(), "c166523c-fe0c-4a94-a586-f1a80cfbbf3e");
    }

    #[test]
    fn reads_the_shapes_the_device_properties_have() {
        assert_eq!(Property::parse(DEVPROP_TYPE_STRING, &wide("AirPlus Pro")), Some(Property::String("AirPlus Pro".into())));
        // A byte array: the buffer's size (four bytes), then the bytes, as
        // the batteries are (and this computer's `DEVPKEY_Device_PowerData`).
        let array = DEVPROP_TYPE_BYTE | DEVPROP_TYPEMOD_ARRAY;
        let mut batteries = 6u32.to_le_bytes().to_vec();
        batteries.extend([80u8, 90, 100]);
        assert_eq!(Property::parse(array, &batteries), Some(Property::Bytes(vec![80, 90, 100])));
        // The size alone is an empty array; a buffer too short for the size is nothing.
        assert_eq!(Property::parse(array, &[4u8, 0, 0, 0]), Some(Property::Bytes(Vec::new())));
        assert_eq!(Property::parse(array, &[3u8, 0, 0]), None);
        // A list of strings as a `REG_MULTI_SZ`: each ends in a NUL, and an
        // empty one ends the list (what `DEVPKEY_Device_HardwareIds` holds).
        let names: Vec<u8> = ["Left", "Right"].into_iter().flat_map(wide).chain([0, 0]).collect();
        assert_eq!(Property::parse(DEVPROP_TYPE_STRING | DEVPROP_TYPEMOD_LIST, &names), Some(Property::Strings(vec!["Left".into(), "Right".into()])));
        assert_eq!(Property::parse(DEVPROP_TYPE_UINT32, &0x0024_0404u32.to_le_bytes()), Some(Property::U32(0x0024_0404)));
        assert_eq!(Property::parse(DEVPROP_TYPE_BOOLEAN, &[0xff]), Some(Property::Boolean(true)));
        assert_eq!(Property::parse(DEVPROP_TYPE_FILETIME, &[1u8; 8]), Some(Property::Filetime(0x0101_0101_0101_0101)));
        // The shapes a charge comes in besides an array of bytes: one byte, a
        // number, and a signed number of any width.
        assert_eq!(Property::parse(DEVPROP_TYPE_BYTE, &[80]), Some(Property::Bytes(vec![80])));
        assert_eq!(Property::parse(DEVPROP_TYPE_UINT16, &80u16.to_le_bytes()), Some(Property::U32(80)));
        assert_eq!(Property::parse(DEVPROP_TYPE_UINT64, &95u64.to_le_bytes()), Some(Property::U32(95)));
        assert_eq!(Property::parse(DEVPROP_TYPE_SINT8, &[0xff]), Some(Property::Signed(-1)));
        assert_eq!(Property::parse(DEVPROP_TYPE_SINT16, &80u16.to_le_bytes()), Some(Property::Signed(80)));
        assert_eq!(Property::parse(DEVPROP_TYPE_SINT32, &(-5i32).to_le_bytes()), Some(Property::Signed(-5)));
        assert!(windows_version().is_some_and(|version| version.starts_with("10.0.")), "RtlGetVersion says the Windows version, which a compatibility manifest makes other calls not say");
    }

    #[test]
    fn reads_the_proxy_as_the_settings_spell_it() {
        // `ProxyServer`, as Windows' settings page and the proxy programs write it.
        assert_eq!(proxy_address("127.0.0.1:8080").as_deref(), Some("http://127.0.0.1:8080"));
        assert_eq!(proxy_address(" 192.168.1.2:8080 ").as_deref(), Some("http://192.168.1.2:8080"));
        assert_eq!(proxy_address("http://127.0.0.1:7890").as_deref(), Some("http://127.0.0.1:7890"));
        assert_eq!(proxy_address("http=10.0.0.1:3128;https=10.0.0.2:3129;ftp=10.0.0.3:3130;socks=10.0.0.4:1080").as_deref(), Some("http://10.0.0.2:3129"));
        // The secure kind is not named: the plain one is taken.
        assert_eq!(proxy_address("http=10.0.0.1:3128;ftp=10.0.0.3:3130").as_deref(), Some("http://10.0.0.1:3128"));
        // Socks alone is no HTTP proxy, and neither is an address that is not one.
        assert_eq!(proxy_address("socks=127.0.0.1:1080"), None);
        assert_eq!(proxy_address(""), None);
        assert_eq!(proxy_address("proxy = on"), None);
    }
}
