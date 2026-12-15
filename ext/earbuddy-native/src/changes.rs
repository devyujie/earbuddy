//! What Windows says as a device comes, starts or goes, heard with
//! `CM_Register_Notification`: the reading of the devices is made again at
//! once, and does not wait for the interval (2026-12-14: with the interval
//! at a minute, earbuds that had gone away showed as connected until the
//! next reading). The reading itself is `lib`'s; this only says when it is
//! due sooner, and comes only of the devices a reading looks at, so that a
//! mouse or a disk coming and going costs nothing.

use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, PoisonError};
use std::task::{Context, Poll, Waker};
use std::time::Duration;

use nsh_core::prelude::*;

use crate::win32::{
    CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED, CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED,
    CM_NOTIFY_ACTION_DEVICEINTERFACEARRIVAL, CM_NOTIFY_ACTION_DEVICEINTERFACEREMOVAL, CM_NOTIFY_EVENT_DATA, CM_NOTIFY_FILTER,
    CM_NOTIFY_FILTER_FLAG_ALL_DEVICE_INSTANCES, CM_NOTIFY_FILTER_TYPE_DEVICEINSTANCE, CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE,
    CM_Register_Notification, CR_SUCCESS, DEVINTERFACE_AUDIO_RENDER, ERROR_SUCCESS, GUID, HANDLE, KSCATEGORY_AUDIO,
};

/// Where what a reading looks at is named from: the buses of the Bluetooth devices' own nodes and of their services' (as `pnp`'s enumerators), and of the sound endpoints, which every audio device has and a pair of earbuds gets as it connects and loses as it goes.
const BUSES: [&str; 5] = ["BTHENUM\\", "BTHHFENUM\\", "BTHLEDEVICE\\", "BTHLE\\", "SWD\\MMDEVAPI\\"];

/// Whether an event is one of a node coming, starting or going, on one of those buses.
fn of_a_reading(action: i32, instance: &[u16]) -> bool {
    let of_a_node = action == CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED || action == CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED || action == CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED;
    if !of_a_node {
        return false;
    }
    #[cfg(test)]
    if EVERY_NODE.load(Ordering::Relaxed) {
        return true;
    }
    // A name shorter than the bus' is of no bus (a zip over nothing would hold for anything).
    BUSES.iter().any(|bus| bus.len() <= instance.len() && instance.iter().zip(bus.encode_utf16()).all(|(unit, wanted)| capital(*unit) == capital(wanted)))
}

/// For the developer's test of the asking alone (`EARBUDDY_EVERY_NODE=1`): every node counts, that any event at all be seen.
#[cfg(test)]
static EVERY_NODE: AtomicBool = AtomicBool::new(false);

/// The ASCII letter a unit of UTF-16 is, as a capital; whether it is one, as Windows writes the names of the buses in any case. `None` where it is no ASCII.
fn capital(unit: u16) -> Option<u8> {
    u8::try_from(unit).ok().filter(u8::is_ascii).map(|byte| byte.to_ascii_uppercase())
}

/// Incremented whenever Windows reports a Bluetooth or audio endpoint node arrival, start, or removal.
/// Lets periodic `pnp::scan()` reuse the cached device topology and only refresh live properties via `cfgmgr32`.
static TOPOLOGY_EPOCH: AtomicU64 = AtomicU64::new(1);

/// Current Bluetooth/audio topology generation.
pub fn epoch() -> u64 {
    TOPOLOGY_EPOCH.load(Ordering::Acquire)
}

/// Whether Windows PnP notifications are active on this process.
pub fn is_listening() -> bool {
    HEARD.asked.load(Ordering::Acquire)
}

/// Whether an event came since the watch last looked, how to wake it, and whether Windows was asked to tell.
struct Heard {
    came: AtomicBool,
    waker: Mutex<Option<Waker>>,
    asked: AtomicBool,
}
static HEARD: Heard = Heard { came: AtomicBool::new(false), waker: Mutex::new(None), asked: AtomicBool::new(false) };

/// The device instance an event tells of: in UTF-16, ending in a NUL inside the event's `size` bytes. (An event has at least the head of `CM_NOTIFY_EVENT_DATA` in it, by the prototype of the callback; the id follows, as far as that size says and no further.)
///
/// # Safety
///
/// `size` bytes are to be readable from `data`, and at least the head is to be in them.
unsafe fn instance_of<'a>(data: *const CM_NOTIFY_EVENT_DATA, size: u32) -> &'a [u16] {
    const HEAD: usize = std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u);
    let units = (size as usize).saturating_sub(HEAD) / 2;
    // SAFETY: as said: `size` bytes are `data`'s, and the id starts `HEAD` bytes in.
    let all = unsafe { std::slice::from_raw_parts((data as *const u16).add(HEAD / 2), units) };
    let end = all.iter().position(|&unit| unit == 0).unwrap_or(units);
    &all[..end]
}

/// Marks the topology as changed and wakes the watch task immediately.
/// Called by PnP callbacks and by `meter` the instant an active audio endpoint invalidates on disconnect.
pub fn nudge() {
    TOPOLOGY_EPOCH.fetch_add(1, Ordering::AcqRel);
    HEARD.came.store(true, Ordering::SeqCst);
    // The waker is let go of before it is woken: waking may come to poll here, which takes the lock again.
    let waker = HEARD.waker.lock().unwrap_or_else(PoisonError::into_inner).clone();
    if let Some(waker) = waker {
        waker.wake();
    }
}

/// What Windows calls, on a thread of its own, as it tells of a device: it only notes that a node a reading looks at came, started or went, and wakes the watch. It returns at once, as `CM_Register_Notification` asks of a callback.
unsafe extern "system" fn told(_notification: HANDLE, _context: *mut core::ffi::c_void, action: i32, data: *mut CM_NOTIFY_EVENT_DATA, size: u32) -> u32 {
    // SAFETY: an event has the data's head in it, or more, as its prototype promises.
    let came = !data.is_null() && size as usize >= std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u) && of_a_reading(action, unsafe { instance_of(data, size) });
    if !came {
        return ERROR_SUCCESS;
    }
    nudge();
    ERROR_SUCCESS
}

/// Callback for audio render / KS audio interface arrival and removal: fires as soon as
/// a Bluetooth audio profile connects or tears down, often 1–2 seconds ahead of PnP instance removal.
unsafe extern "system" fn told_interface(_notification: HANDLE, _context: *mut core::ffi::c_void, action: i32, _data: *mut CM_NOTIFY_EVENT_DATA, _size: u32) -> u32 {
    if action == CM_NOTIFY_ACTION_DEVICEINTERFACEARRIVAL || action == CM_NOTIFY_ACTION_DEVICEINTERFACEREMOVAL {
        nudge();
    }
    ERROR_SUCCESS
}

/// Registers a device-interface PnP notification for `class_guid`.
fn listen_interface(class_guid: GUID) {
    // SAFETY: `CM_NOTIFY_FILTER`'s union begins at `u` (offset 16), where `DeviceInterface.ClassGuid` resides when `FilterType == CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE` and `Flags == 0`.
    unsafe {
        let mut filter: CM_NOTIFY_FILTER = std::mem::zeroed();
        filter.cbSize = std::mem::size_of::<CM_NOTIFY_FILTER>() as u32;
        filter.FilterType = CM_NOTIFY_FILTER_TYPE_DEVICEINTERFACE;
        filter.Flags = 0;
        core::ptr::write_unaligned(filter.u.as_mut_ptr().cast::<GUID>(), class_guid);
        let mut notification: HANDLE = std::ptr::null_mut();
        let _ = CM_Register_Notification(&mut filter, std::ptr::null_mut(), Some(told_interface), &mut notification);
    }
}

/// Asks Windows, once, to tell of its devices, and keeps being asked for as long as the app runs; says with what Windows answered (`CR_SUCCESS` where it is asked, and asked already). Where Windows says no, the interval alone brings the readings, as it did before, and nothing more is said of it.
pub fn listen() -> u32 {
    if HEARD.asked.load(Ordering::SeqCst) {
        return CR_SUCCESS;
    }
    // SAFETY: the filter is made as `cfgmgr32.h` has it, zeroed and then with its own size, every device for, by instance; the context is nothing; the handle comes into a place as wide as it, which the app keeps.
    let answer = unsafe {
        let mut filter: CM_NOTIFY_FILTER = std::mem::zeroed();
        filter.cbSize = std::mem::size_of::<CM_NOTIFY_FILTER>() as u32;
        filter.FilterType = CM_NOTIFY_FILTER_TYPE_DEVICEINSTANCE;
        filter.Flags = CM_NOTIFY_FILTER_FLAG_ALL_DEVICE_INSTANCES;
        let mut notification: HANDLE = std::ptr::null_mut();
        CM_Register_Notification(&mut filter, std::ptr::null_mut(), Some(told), &mut notification)
    };
    if answer == CR_SUCCESS {
        listen_interface(DEVINTERFACE_AUDIO_RENDER);
        listen_interface(KSCATEGORY_AUDIO);
    }
    HEARD.asked.store(answer == CR_SUCCESS, Ordering::SeqCst);
    answer
}

/// What the watch was waiting for came: its time, or an event of a device.
pub enum Came {
    Time,
    Device,
}

/// Waits `delay` for an event of a device, and says which came.
pub async fn wait(delay: Duration) -> Came {
    Until { until: Box::pin(timer(delay)) }.await
}

/// A delay, cut short by an event: whichever comes first.
struct Until {
    until: Pin<Box<dyn Future<Output = ()>>>,
}

impl Future for Until {
    type Output = Came;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Came> {
        if self.until.as_mut().poll(cx).is_ready() {
            return Poll::Ready(Came::Time);
        }
        // The waker is kept first and the event is looked for after it: an event that comes in between wakes the waker kept before, or is seen here, and is lost neither way.
        *HEARD.waker.lock().unwrap_or_else(PoisonError::into_inner) = Some(cx.waker().clone());
        if HEARD.came.swap(false, Ordering::SeqCst) {
            return Poll::Ready(Came::Device);
        }
        Poll::Pending
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The watch keeps one memory for everything that waits on it, and the tests run each on a thread of their own: this holds back a test that touches that memory until the one before it is done. Run side by side, each took the other's event for its own and both failed (16 runs in 600 on 2026-12-14, and the one CI made).
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

    /// Held for as long as a test touches the watch's memory.
    fn alone() -> std::sync::MutexGuard<'static, ()> {
        ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// An event as Windows hands it over: the data's head (the filter's type and a word kept back, four UTF-16 units), then the instance id in UTF-16 ending in a NUL. Given to the callback; whether it woke the watch.
    fn told_of(action: i32, id: &str) -> bool {
        let mut data = vec![0u16; std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u) / 2];
        data.extend(id.encode_utf16());
        data.push(0);
        // SAFETY: as many bytes as the size says are the data's.
        let answer = unsafe { told(std::ptr::null_mut(), std::ptr::null_mut(), action, data.as_mut_ptr().cast(), (data.len() * 2) as u32) };
        assert_eq!(answer, ERROR_SUCCESS, "a callback answers 0 whatever came");
        HEARD.came.swap(false, Ordering::SeqCst)
    }

    /// The callback wakes the watch for a Bluetooth device's node and a sound endpoint coming, starting or going, and for nothing else: not for other kinds of event, not for other devices. What it is given is as the header says.
    #[test]
    fn wakes_for_the_nodes_a_reading_looks_at_and_no_others() {
        let _alone = alone();
        let node = "BTHENUM\\DEV_AABBCCDDEEFF\\7&1A2B3C4D&0&0000110B0000&00000000000000000000";
        for action in [CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED] {
            assert!(told_of(action, node), "the node, action {action}");
        }
        // A device interface's arrival, a handle's question or removal: said, but not of a node.
        for action in [0, 1, 2, 3, 4, 5, 6] {
            assert!(!told_of(action, node), "the node, action {action}");
        }
        let endpoint = "SWD\\MMDEVAPI\\{0.0.0.00000000}.{a1b2c3d4-0000-1000-8000-005056c00001}";
        assert!(told_of(CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, endpoint));
        assert!(told_of(CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED, endpoint));
        // In any case, as nodes are named.
        assert!(told_of(CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, "bthledevice\\dev_aabbccddeeff\\7&1a2b3c4d&0&0000180f-0000-1000-8000-00805f9b34fb"));
        assert!(told_of(CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, "BthHfEnum\\Dev_AABBCCDDEEFF\\7&1a2b3c4d&0"));
        assert!(told_of(CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, "BTHLE\\DEV_AABBCCDDEEFF\\7&1a2b3c4d&0"));
        // Another bus, or another software device: no reading for it.
        for other in ["USB\\VID_1234&PID_5678\\6&1a2b3c4d&0&2", "HID\\VID_1234&PID_5678&MI_00\\7&1a2b3c4d&0&0000", "SWD\\DAFUPnPProvider", "ROOT\\SYSTEM\\0001"] {
            assert!(!told_of(CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, other), "{other}");
        }
        // A name that only begins like a bus does not take.
        assert!(!told_of(CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, "BTHENUMERATION\\OTHER"));

        // Nothing that is not a whole event is read: no data, or the head alone.
        // SAFETY: nothing of the data is read, by the sizes given.
        let answered = unsafe {
            let mut head = [0u16; std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u) / 2];
            let head_alone = told(std::ptr::null_mut(), std::ptr::null_mut(), CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, head.as_mut_ptr().cast(), 8);
            (head_alone, told(std::ptr::null_mut(), std::ptr::null_mut(), CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, std::ptr::null_mut(), 0))
        };
        assert_eq!(answered, (ERROR_SUCCESS, ERROR_SUCCESS));
        assert!(!HEARD.came.swap(false, Ordering::SeqCst));

        // As `cfgmgr32.h` has them, which the filter's size and where the id stands hang on.
        assert_eq!(std::mem::size_of::<CM_NOTIFY_FILTER>(), 416, "size, flags, type, a word kept back, and 200 UTF-16 units");
        assert_eq!(std::mem::offset_of!(CM_NOTIFY_FILTER, u), 16);
        assert_eq!(std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u), 8);
        assert_eq!((CM_NOTIFY_FILTER_TYPE_DEVICEINSTANCE, CM_NOTIFY_FILTER_FLAG_ALL_DEVICE_INSTANCES), (2, 0x0000_0002));
        assert_eq!((CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, CM_NOTIFY_ACTION_DEVICEINSTANCESTARTED, CM_NOTIFY_ACTION_DEVICEINSTANCEREMOVED), (7, 8, 9));
        assert_eq!((CR_SUCCESS, ERROR_SUCCESS), (0, 0));
    }

    /// The smallest of executors, to wait as an engine does: polls, and naps its thread until the waker it handed out wakes it. No timer of its own, so that a wake that is lost is seen as lost; a watchdog puts an end to the wait if none ever comes.
    fn block_on<F: Future>(future: F) -> (F::Output, bool) {
        struct Napping {
            woken: Mutex<bool>,
            gave_up: Mutex<bool>,
            thread: std::thread::Thread,
        }
        impl std::task::Wake for Napping {
            fn wake(self: Arc<Self>) {
                self.wake_by_ref();
            }
            fn wake_by_ref(self: &Arc<Self>) {
                *self.woken.lock().unwrap() = true;
                self.thread.unpark();
            }
        }
        use std::sync::Arc;
        use std::task::Wake as _;
        let napping = Arc::new(Napping { woken: Mutex::new(false), gave_up: Mutex::new(false), thread: std::thread::current() });
        let watchdog = {
            let napping = napping.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(20));
                *napping.gave_up.lock().unwrap() = true;
                napping.wake_by_ref();
            })
        };
        let waker = Waker::from(napping.clone());
        let mut cx = Context::from_waker(&waker);
        let mut future = Box::pin(future);
        let value = loop {
            if let Poll::Ready(value) = future.as_mut().poll(&mut cx) {
                break value;
            }
            while !*napping.woken.lock().unwrap() {
                std::thread::park();
            }
            *napping.woken.lock().unwrap() = false;
        };
        let gave_up = *napping.gave_up.lock().unwrap();
        drop(watchdog);
        (value, gave_up)
    }

    /// An event given to the callback by this thread: whether it was one a reading looks at.
    fn said(action: i32, id: &str) {
        let mut data = vec![0u16; std::mem::offset_of!(CM_NOTIFY_EVENT_DATA, u) / 2];
        data.extend(id.encode_utf16());
        data.push(0);
        // SAFETY: as many bytes as the size says are the data's.
        let answer = unsafe { told(std::ptr::null_mut(), std::ptr::null_mut(), action, data.as_mut_ptr().cast(), (data.len() * 2) as u32) };
        assert_eq!(answer, ERROR_SUCCESS);
    }

    /// What Windows does, from a thread of its own, the waiting task takes as it should: woken by an event a reading looks at, and not by another. (Windows itself is not asked here: the callback is called as it would be, so that no device has to come or go. A timer that never ends stands in for the engine's, …)
    #[test]
    fn the_wait_is_woken_from_another_thread_by_an_event_and_only_by_one() {
        let _alone = alone();
        const NODE: &str = "BTHLEDEVICE\\DEV_AABBCCDDEEFF\\7&1A2B3C4D&0&0000180F-0000-1000-8000-00805F9B34FB";
        // Polling as an engine does, without napping: an event of another device changes nothing in the wait.
        let still_waiting = {
            let mut until = Until { until: Box::pin(std::future::pending::<()>()) };
            let mut cx = Context::from_waker(&Waker::noop());
            assert!(Pin::new(&mut until).poll(&mut cx).is_pending());
            said(CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, "USB\\VID_1234&PID_5678\\6&1A2B3C4D&0&2");
            Pin::new(&mut until).poll(&mut cx).is_pending()
        };
        assert!(still_waiting, "another device's event leaves the wait waiting");

        // Then, napping until woken: the callback, on a thread of its own, wakes it for a node a reading looks at, with nothing polled in between.
        let told_on_another_thread = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(100));
            said(CM_NOTIFY_ACTION_DEVICEINSTANCEENUMERATED, NODE);
        });
        let (came, gave_up) = block_on(Until { until: Box::pin(std::future::pending::<()>()) });
        told_on_another_thread.join().unwrap();
        assert!(!gave_up, "the wake was lost: the wait ended only by the watchdog");
        assert!(matches!(came, Came::Device));
        // The event is used up by the waiting that took it, and none is left for the next.
        assert!(!HEARD.came.load(Ordering::SeqCst));
    }

    #[test]
    fn interface_events_wake_the_watch() {
        let _alone = alone();
        HEARD.came.store(false, Ordering::SeqCst);
        let before = epoch();
        // Non-arrival/removal interface actions are ignored.
        let ignored = unsafe { told_interface(std::ptr::null_mut(), std::ptr::null_mut(), 5, std::ptr::null_mut(), 0) };
        assert_eq!(ignored, ERROR_SUCCESS);
        assert!(!HEARD.came.swap(false, Ordering::SeqCst));
        assert_eq!(epoch(), before);

        // Arrival and removal both bump topology epoch and wake the watcher.
        for action in [CM_NOTIFY_ACTION_DEVICEINTERFACEARRIVAL, CM_NOTIFY_ACTION_DEVICEINTERFACEREMOVAL] {
            let prev = epoch();
            let ans = unsafe { told_interface(std::ptr::null_mut(), std::ptr::null_mut(), action, std::ptr::null_mut(), 0) };
            assert_eq!(ans, ERROR_SUCCESS);
            assert!(HEARD.came.swap(false, Ordering::SeqCst));
            assert!(epoch() > prev);
        }
    }

    /// Not a check: whether Windows takes the ask as the filter here is made, and whether it tells of a device in the while this waits. Connect or disconnect the earbuds meanwhile. `EARBUDDY_LISTEN_SECONDS` is how long (8); `EARBUDDY_EVERY_NODE=1` takes any node for looked at, to see any event at all.
    ///   cargo test windows_takes_the_ask -- --ignored --nocapture
    #[test]
    #[ignore]
    fn windows_takes_the_ask_and_tells() {
        let _alone = alone();
        EVERY_NODE.store(std::env::var_os("EARBUDDY_EVERY_NODE").is_some(), Ordering::Relaxed);
        let answer = listen();
        println!("CM_Register_Notification answered {answer:#x} (0 is CR_SUCCESS)");
        assert_eq!(answer, CR_SUCCESS, "the filter is not as Windows wants it");
        let started = std::time::Instant::now();
        let seconds: u64 = std::env::var("EARBUDDY_LISTEN_SECONDS").ok().and_then(|value| value.parse().ok()).unwrap_or(8);
        while started.elapsed() < std::time::Duration::from_secs(seconds) {
            if HEARD.came.swap(false, Ordering::SeqCst) {
                println!("told of a device a reading looks at, {:.1} s in", started.elapsed().as_secs_f32());
            }
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        println!("listened {seconds} s");
    }
}
