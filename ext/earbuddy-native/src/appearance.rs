//! What Windows has for the desktop's appearance, which the tray's icon has
//! to be read on: the icon is a bitmap of the app's own drawing (see
//! `tray`), which shows its colors, so it draws dark ones for a light
//! taskbar and light ones for a dark taskbar.

use crate::model::Desktop;
use crate::win32::{registry_dword, HKEY_CURRENT_USER};

/// Where the theme's settings are, under `HKEY_CURRENT_USER`.
const PERSONALIZE: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize";

/// Whether Windows draws its taskbar and its tray light now: the system
/// theme (`SystemUsesLightTheme`; dark where the value is not). Reading it
/// costs microseconds, which every reading of the devices pays again, so a
/// change of theme is followed within one interval.
pub fn read() -> Desktop {
    Desktop { taskbar_light: registry_dword(HKEY_CURRENT_USER, PERSONALIZE, "SystemUsesLightTheme") == Some(1) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_what_the_registry_has() {
        let expected = registry_dword(HKEY_CURRENT_USER, PERSONALIZE, "SystemUsesLightTheme") == Some(1);
        assert_eq!(read().taskbar_light, expected);
    }
}
