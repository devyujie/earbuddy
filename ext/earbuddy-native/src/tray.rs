//! The app's icon where the taskbar keeps it.
//!
//! - As a bitmap. Windows' tray takes an icon handle, and nsh makes one from
//!   an SVG by painting its shape in the taskbar's text color: a template,
//!   whatever colors the SVG names. The warning color of a low charge is
//!   the point of the icon, so the app's SVG is drawn here with nsh's own
//!   SVG renderer (`nsh_core::svg`, the one that draws the app's images) and
//!   handed to the tray as PNG pixels, which it shows as they are.
//! - On the taskbar. Windows puts the icon of a program nobody has sorted
//!   yet under its hidden icons, where nobody sees it. What Settings >
//!   Personalization > Taskbar > "Other tray icons" sets is Explorer's own
//!   note per program, a subkey of `Control Panel\NotifyIconSettings`
//!   holding `IsPromoted`. Explorer moves an icon at once when its note
//!   changes, and reads the note as it adds an icon (Explorer forgets every
//!   icon when it restarts; nsh has the app's added again). It writes a
//!   program's note once, a moment after the program's icon first shows,
//!   so until then there is nothing to change and the app asks again.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock, PoisonError};

use nsh_core::prelude::*;

use crate::win32::{self, HKEY, HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE, REG_DWORD, REG_SZ, wide};

/// What the app asks of the taskbar for its icon: the pixels a tray icon
/// keeps its colors in, and the icon's place outside the hidden icons.
#[module]
pub struct Taskbar;

/// What became of asking the taskbar to keep the app's icon out of its
/// hidden icons.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum Placement {
    /// The icon was among the hidden ones; it is on the taskbar from now on.
    Shown,
    /// The icon was on the taskbar already.
    There,
    /// The taskbar has no note of the program yet, so there was nothing to
    /// change. It writes one a moment after the program's icon first shows;
    /// the app asks again until then.
    Unknown,
}

#[module]
impl Taskbar {
    /// The side of a tray icon in pixels on this machine: Windows' own size
    /// for one, at the taskbar's scale (16 at 100%, 20 at 125%).
    pub fn icon_side() -> u32 {
        win32::small_icon_side()
    }

    /// An SVG drawn to a bitmap, so that it shows its colors: `svg` at
    /// `side` pixels along its longest side, as a PNG data URI
    /// (`data:image/png;base64,…`), which `Tray.set({ icon })` and
    /// `<Image src>` take.
    pub fn png(svg: String, side: u32) -> Result<String, String> {
        png(&svg, side)
    }

    /// Asks the taskbar to show the app's icon outside its hidden icons, and
    /// says what became of it. With the taskbar's note saying so already, it
    /// writes nothing.
    ///
    /// Asked off the engine's thread: the taskbar has a note for every
    /// program that ever showed an icon, and reading them all takes longer
    /// than a frame, during which nothing of the app would answer. Resolves
    /// with [`Placement::Unknown`] as well where it could not be run.
    ///
    /// # Rust
    ///
    /// `async`, as what runs off the engine's thread is: `blocking`.
    pub async fn promote() -> Placement {
        match blocking(placed_now).await {
            Ok(placement) => placement,
            Err(_) => Placement::Unknown,
        }
    }

    /// What tells this copy of the app from another (a portable one, one
    /// in another folder) to the taskbar: the path of its file, as a note
    /// names it. Cached once since the executable path never changes while running.
    pub fn program() -> String {
        static PROGRAM: OnceLock<String> = OnceLock::new();
        PROGRAM
            .get_or_init(|| std::env::current_exe().map(|exe| program(&exe.to_string_lossy())).unwrap_or_default())
            .clone()
    }
}

/// `svg` at `side` pixels along its longest side: RGBA, one byte a channel.
fn draw(svg: &str, side: u32) -> Result<(u32, u32, Vec<u8>), String> {
    if side == 0 {
        return Err("an icon has to have pixels".into());
    }
    let (width, height) = match nsh_core::svg::size(svg.as_bytes()) {
        Ok(size) => (size.width.0, size.height.0),
        Err(error) => return Err(error.to_string()),
    };
    let longest = width.max(height);
    if longest <= 0.0 {
        return Err("the SVG has no size".into());
    }
    let raster = nsh_core::svg::rasterize_scaled(svg.as_bytes(), side as f32 / longest).map_err(|error| error.to_string())?;
    let mut pixels = raster.pixels;
    // The renderer multiplies each color by its alpha; a PNG wants it straight.
    for pixel in pixels.chunks_exact_mut(4) {
        let alpha = u32::from(pixel[3]);
        for color in &mut pixel[..3] {
            *color = if alpha == 0 { 0 } else { ((u32::from(*color) * 255 + alpha / 2) / alpha).min(255) as u8 };
        }
    }
    Ok((raster.width, raster.height, pixels))
}

/// Bounded cache of rasterized tray PNG data URIs: avoids re-rasterizing and PNG-encoding
/// repeated charge percentages or theme toggles.
static PNG_CACHE: Mutex<Option<HashMap<(u32, String), String>>> = Mutex::new(None);
const MAX_PNG_CACHE: usize = 128;

/// `svg` at the scale that makes its longest side `side` pixels, as a PNG
/// data URI (`data:image/png;base64,…`).
pub fn png(svg: &str, side: u32) -> Result<String, String> {
    {
        let guard = PNG_CACHE.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(cache) = guard.as_ref() {
            if let Some(hit) = cache.get(&(side, svg.to_owned())) {
                return Ok(hit.clone());
            }
        }
    }
    let uri = format!("data:image/png;base64,{}", base64(&encode(svg, side)?.2));
    let mut guard = PNG_CACHE.lock().unwrap_or_else(PoisonError::into_inner);
    let cache = guard.get_or_insert_with(HashMap::new);
    if cache.len() >= MAX_PNG_CACHE {
        cache.clear();
    }
    cache.insert((side, svg.to_owned()), uri.clone());
    Ok(uri)
}

/// `svg` drawn at the scale that makes its longest side `side` pixels, as
/// the bytes of a PNG.
fn encode(svg: &str, side: u32) -> Result<(u32, u32, Vec<u8>), String> {
    let (width, height, pixels) = draw(svg, side)?;
    let mut image = Vec::new();
    {
        let mut encoder = png::Encoder::new(&mut image, width, height);
        encoder.set_color(png::ColorType::Rgba);
        encoder.set_depth(png::BitDepth::Eight);
        let mut writer = encoder.write_header().map_err(|error| error.to_string())?;
        writer.write_image_data(&pixels).map_err(|error| error.to_string())?;
    }
    Ok((width, height, image))
}

/// `bytes` in base 64, with padding, as a data URI carries it.
fn base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut text = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for group in bytes.chunks(3) {
        // Three bytes are 24 bits, four letters: a last group of fewer has its bits at the top.
        let value = group.iter().fold(0u32, |value, byte| value << 8 | u32::from(*byte)) << (8 * (3 - group.len()));
        let letter = |shift: u32| ALPHABET[(value >> shift & 63) as usize] as char;
        text.push(letter(18));
        text.push(letter(12));
        // … and says so with `=`.
        text.push(if group.len() > 1 { letter(6) } else { '=' });
        text.push(if group.len() > 2 { letter(0) } else { '=' });
    }
    text
}

/// Where Explorer keeps what it knows of every program that has shown an
/// icon, under `HKEY_CURRENT_USER`: a subkey for each.
const NOTIFY_ICON_SETTINGS: &str = "Control Panel\\NotifyIconSettings";

/// Asks the taskbar once, where nothing else waits on it (see
/// [`Taskbar::promote`]).
fn placed_now() -> Placement {
    // Each entry's path is read against this one: read once, whatever many entries there are.
    let program = match std::env::current_exe() {
        Ok(exe) => program_path(&exe.to_string_lossy()),
        Err(_) => return Placement::Unknown,
    };
    let mut placement = Placement::Unknown;
    let Some(root) = open(HKEY_CURRENT_USER, &wide(NOTIFY_ICON_SETTINGS), KEY_READ) else {
        return placement;
    };
    // A key's name is at most 255 characters, its NUL with it.
    let mut name = vec![0u16; 256];
    for index in 0u32.. {
        let mut length = name.len() as u32;
        // SAFETY: the key is open, and the buffer is as long as said.
        let more = unsafe {
            win32::RegEnumKeyExW(
                root.0,
                index,
                name.as_mut_ptr(),
                &mut length,
                core::ptr::null_mut(),
                core::ptr::null_mut(),
                core::ptr::null_mut(),
                core::ptr::null_mut(),
            ) == 0
        };
        if !more {
            break;
        }
        // Opened to write from the start, so that a change needs no second opening.
        let Some(entry) = open(root.0, &name, KEY_READ | KEY_SET_VALUE) else {
            continue;
        };
        if this_program(&entry, &program) {
            placement = match dword(&entry, "IsPromoted") {
                Some(1) if placement == Placement::Shown => Placement::Shown,
                Some(1) => Placement::There,
                _ if set_dword(&entry, "IsPromoted", 1) => Placement::Shown,
                _ => placement,
            };
        }
    }
    placement
}

/// An open registry key, closed when it goes.
struct Key(HKEY);

impl Drop for Key {
    fn drop(&mut self) {
        // SAFETY: a key opened here, opened once.
        unsafe { win32::RegCloseKey(self.0) };
    }
}

/// The subkey called `path` (UTF-16, ending in a NUL) of `key`, for
/// `access`; `None` without one, or without the access.
fn open(key: HKEY, path: &[u16], access: u32) -> Option<Key> {
    let mut handle: HKEY = core::ptr::null_mut();
    // SAFETY: the string ends in a NUL, as a path has to.
    let status = unsafe { win32::RegOpenKeyExW(key, path.as_ptr(), 0, access, &mut handle) };
    (status == 0).then(|| Key(handle))
}

/// Whether the entry is this program's: by the whole path of its file, as
/// the taskbar tells programs apart (a copy in another folder is another).
/// `program` is the file's path as [`program_path`] reads it.
fn this_program(entry: &Key, program: &[u16]) -> bool {
    string(entry, "ExecutablePath").is_some_and(|path| same_program(without_nul(&win32::wide(&path)), program))
}

/// `path` of this program as the taskbar's notes name a file: its long
/// name, which a note's own path reads as however it is written (see
/// [`same_program`]); the name as it is given where the file system has no
/// long one to say.
fn program_path(exe: &str) -> Vec<u16> {
    let exe = win32::wide(exe);
    win32::long_path(&exe).unwrap_or_else(|| without_nul(&exe).to_vec())
}

/// An `exe` as the taskbar knows a program, for the app to keep: its long
/// path, in lower case (the same for the same file however it is written).
fn program(exe: &str) -> String {
    String::from_utf16_lossy(&program_path(exe)).to_lowercase()
}

/// Whether the entry's `path` and this program's name one file: each read
/// as its long name, so a short (`PROGRA~1`) name is the same file still;
/// and told apart as Windows tells paths apart (case aside).
///
/// The entry's path is read for what it is where it can only be a long one:
/// Windows writes a short name with a `~` in it, and only where the name is
/// longer than it says. Reading a path for its long name asks the file
/// system, which a note for every other program on the computer would pay
/// for nothing.
fn same_program(path: &[u16], program: &[u16]) -> bool {
    if win32::same_text(path, program) {
        return true;
    }
    if !path.contains(&u16::from(b'~')) {
        return false;
    }
    win32::long_path(path).is_some_and(|long| win32::same_text(&long, program))
}

/// A path as [`wide`](win32::wide) wrote it, without its closing NUL.
fn without_nul(path: &[u16]) -> &[u16] {
    path.strip_suffix(&[0]).unwrap_or(path)
}

/// The value called `name` of `key`: its type and its bytes, read in one syscall when it fits in a 512-byte stack buffer.
fn value(key: &Key, name: &str) -> Option<(u32, Vec<u8>)> {
    const ERROR_MORE_DATA: i32 = 234;
    let name = wide(name);
    let mut ty = 0u32;
    let mut stack = [0u8; 512];
    let mut size = stack.len() as u32;
    // SAFETY: `name` is NUL-terminated and `stack` is writable for `size` bytes.
    let status = unsafe { win32::RegQueryValueExW(key.0, name.as_ptr(), core::ptr::null_mut(), &mut ty, stack.as_mut_ptr(), &mut size) };
    if status == 0 {
        return Some((ty, stack[..size as usize].to_vec()));
    }
    if status != ERROR_MORE_DATA {
        return None;
    }
    let mut data = vec![0u8; size as usize];
    // SAFETY: `data` has the exact length `RegQueryValueExW` requested.
    unsafe {
        if win32::RegQueryValueExW(key.0, name.as_ptr(), core::ptr::null_mut(), &mut ty, data.as_mut_ptr(), &mut size) != 0 {
            return None;
        }
    }
    data.truncate(size as usize);
    Some((ty, data))
}

/// The string called `name` of `key`, without its NUL; `None` without one.
fn string(key: &Key, name: &str) -> Option<String> {
    /// `REG_EXPAND_SZ`: a string with `%…%` in it, not expanded.
    const REG_EXPAND_SZ: u32 = 2;
    let (ty, data) = value(key, name)?;
    if ty != REG_SZ && ty != REG_EXPAND_SZ {
        return None;
    }
    let units: Vec<u16> = data.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|&c| c != 0).collect();
    Some(String::from_utf16_lossy(&units))
}

/// The `REG_DWORD` called `name` of `key`; `None` without one.
fn dword(key: &Key, name: &str) -> Option<u32> {
    let (ty, data) = value(key, name)?;
    if ty != REG_DWORD {
        return None;
    }
    Some(u32::from_le_bytes(data.get(..4)?.try_into().ok()?))
}

/// Writes the `REG_DWORD` called `name` of `key`: whether it took.
fn set_dword(key: &Key, name: &str, value: u32) -> bool {
    // SAFETY: four bytes of a `DWORD`, as said.
    unsafe { win32::RegSetValueExW(key.0, wide(name).as_ptr(), 0, REG_DWORD, value.to_ne_bytes().as_ptr(), 4) == 0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pixels(svg: &str, side: u32) -> (u32, u32, Vec<u8>) {
        let (encoded_width, encoded_height, image) = encode(svg, side).unwrap();
        let mut reader = png::Decoder::new(std::io::Cursor::new(image)).read_info().unwrap();
        let mut buffer = vec![0u8; reader.output_buffer_size().unwrap()];
        let info = reader.next_frame(&mut buffer).unwrap();
        // What the PNG says of itself is what was encoded.
        assert_eq!((info.width, info.height), (encoded_width, encoded_height));
        (info.width, info.height, buffer)
    }

    #[test]
    fn draws_an_svg_as_pixels_of_its_own_colors() {
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect x="2" y="4" width="8" height="8" fill="#e53935"/><rect x="9" y="4" width="5" height="8" fill="#000000" fill-opacity="0.5"/></svg>"##;
        let (width, height, buffer) = pixels(svg, 20);
        assert_eq!((width, height), (20, 20));
        // A point is 1.25 pixels here: the middle of the first rectangle is red.
        assert_eq!(&buffer[(10 * 20 + 6) * 4..][..4], &[229, 57, 53, 255]);
        // The second is half transparent there, and its color is not multiplied by it.
        assert_eq!(&buffer[(10 * 20 + 13) * 4..][..4], &[0, 0, 0, 128]);
        // What nothing covers is nothing.
        assert_eq!(&buffer[..4], &[0, 0, 0, 0]);
    }

    #[test]
    fn draws_an_image_at_two_steps_per_point() {
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#ffffff"/></svg>"##;
        let (width, height, buffer) = pixels(svg, 32);
        assert_eq!((width, height), (32, 32));
        assert!(buffer.chunks_exact(4).all(|pixel| pixel == [255, 255, 255, 255]));
        let uri = png(svg, 32).unwrap();
        assert!(uri.starts_with("data:image/png;base64,iVBORw0KGgo"), "{uri}");
    }

    #[test]
    fn says_what_cannot_be_drawn() {
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>"##;
        assert!(png("not an SVG", 20).unwrap_err().contains("SVG"));
        assert!(png(svg, 0).is_err());
    }

    #[test]
    fn padding_follows_the_specification() {
        for (bytes, text) in [("", ""), ("f", "Zg=="), ("fo", "Zm8="), ("foo", "Zm9v"), ("foob", "Zm9vYg=="), ("fooba", "Zm9vYmE="), ("foobar", "Zm9vYmFy")] {
            assert_eq!(base64(bytes.as_bytes()), text);
        }
    }

    #[test]
    fn an_icon_is_as_large_as_the_taskbar_draws_one() {
        // 16 pixels at 100%, 20 at 125%, 24 at 150%, and so on.
        assert_eq!(win32::small_icon_side() % 4, 0);
    }

    #[test]
    fn a_program_is_the_whole_path_of_its_file() {
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn GetShortPathNameW(long: *const u16, short: *mut u16, length: u32) -> u32;
        }
        let exe = std::env::current_exe().unwrap();
        let exe = exe.to_string_lossy().into_owned();
        let units = |text: &str| without_nul(&win32::wide(text)).to_vec();
        let mine = program_path(&exe);
        assert!(same_program(&units(&exe), &mine));
        // However it is written: in another case…
        assert!(same_program(&units(&exe.to_uppercase()), &mine));
        // …or with a short name, where the volume makes them.
        let mut short = vec![0u16; 32_768];
        // SAFETY: the path ends in a NUL, and the buffer is as long as said.
        let length = unsafe { GetShortPathNameW(win32::wide(&exe).as_ptr(), short.as_mut_ptr(), short.len() as u32) };
        assert!(length > 0);
        assert!(same_program(&short[..length as usize], &mine));
        // A copy of the program in another folder is another program to the taskbar.
        let copy = std::path::Path::new(&exe).with_file_name("copy.exe");
        assert!(!same_program(&units(&copy.to_string_lossy()), &mine));
        // So what the app keeps of a program is its path, the same however it was written.
        assert_eq!(program(&exe.to_uppercase()), program(&exe));
    }

    #[test]
    fn a_program_whose_icon_the_taskbar_never_saw_is_unknown() {
        assert_eq!(placed_now(), Placement::Unknown);
    }

    #[test]
    fn a_path_is_asked_of_the_file_system_only_where_a_short_name_is_in_it() {
        let mine = program_path("nowhere-at-all");
        assert!(same_program(without_nul(&win32::wide("NOWHERE-AT-ALL")), &mine));
        // No `~` in it: the path is read as it stands, and not for a long name it cannot but be.
        assert!(!same_program(without_nul(&win32::wide(r"C:\Program Files\EarBuddy\EarBuddy.exe")), &mine));
        // A `~` in it, and nothing there of that name: no such file.
        assert!(!same_program(without_nul(&win32::wide(r"C:\PROGRA~1\NOWHERE~1.EXE")), &mine));
    }
}
