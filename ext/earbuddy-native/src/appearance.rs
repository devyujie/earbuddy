//! What Windows has for the desktop's appearance, which the tray's icon has
//! to be read on: the icon is a bitmap of the app's own drawing (see
//! `tray`), which shows its colors, so it draws dark ones for a light
//! taskbar and light ones for a dark taskbar.

use std::sync::OnceLock;

use crate::model::Desktop;
use crate::win32::{registry_dword_wide, wide, HKEY_CURRENT_USER};

/// Where the theme's settings are, under `HKEY_CURRENT_USER`.
const PERSONALIZE: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize";

/// Whether Windows draws its taskbar and its tray light now: the system
/// theme (`SystemUsesLightTheme`; dark where the value is not). Pre-encodes
/// its UTF-16 registry path once so periodic reads allocate nothing.
pub fn read() -> Desktop {
    static PATH: OnceLock<Vec<u16>> = OnceLock::new();
    static NAME: OnceLock<Vec<u16>> = OnceLock::new();
    let path = PATH.get_or_init(|| wide(PERSONALIZE));
    let name = NAME.get_or_init(|| wide("SystemUsesLightTheme"));
    Desktop { taskbar_light: registry_dword_wide(HKEY_CURRENT_USER, path, name) == Some(1) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_what_the_registry_has() {
        let expected = crate::win32::registry_dword(HKEY_CURRENT_USER, PERSONALIZE, "SystemUsesLightTheme") == Some(1);
        assert_eq!(read().taskbar_light, expected);
    }
}
