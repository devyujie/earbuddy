<div align="center">
  <img src="../assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>Your earbuds' battery, at a glance.</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=release"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="platform: Windows" src="https://img.shields.io/badge/platform-Windows-0078D6?style=flat-square">
    <a href="https://nsh.dev/"><img alt="built with nsh" src="https://img.shields.io/badge/built_with-nsh-F0704A?style=flat-square"></a>
    <a href="https://github.com/devyujie/earbuddy/blob/main/LICENSE"><img alt="license: MIT" src="https://img.shields.io/github/license/devyujie/earbuddy?style=flat-square&amp;label=license"></a>
  </p>
  <!-- /badges -->
  <p>
    <a href="../README.md">简体中文</a> ·
    <strong>English</strong> ·
    <a href="README.ja.md">日本語</a> ·
    <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><img src="../assets/download-en.svg" height="56" alt="Download"></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/demo/demo-zh-dark.gif">
  <img alt="A short recording of EarBuddy: the earbuds' volume rises and falls on the home page, then the Devices page and the About page are shown, and it is back on the home page" src="../assets/demo/demo-zh.gif">
</picture>

EarBuddy is a lightweight native Bluetooth earbud battery monitor that lives in the Windows taskbar. It reads battery levels directly from Windows without sending requests to your earbuds, so it causes zero extra battery drain and never wakes sleeping devices.

> [!NOTE]
> The installer is not code-signed. On first launch, if Windows displays "Windows protected your PC", click **More info** and then **Run anyway**.

## Taskbar Icon

- **Three icon styles**: Choose between Percent, Bar, and Signal icons that automatically adapt to light and dark taskbars. The icon turns red below your warning threshold and can also send a Windows notification.
- **Automatic or pinned device**: Follows whichever connected headset reports a battery level by default, or pins a specific headset and dims the icon when it disconnects.
- **Instant connection status**: Shows a green earbud icon when connected without a battery reading, and a muted icon when disconnected. Status updates immediately as devices connect or disconnect.

## Home

- **Battery ring**: Displays your current charge in a clean ring (showing the average when multiple batteries are reported). While connected, you can even drag and bounce the earbud icon inside the ring.
- **Live volume reference**: While your earbuds are connected and the window is open, a real-time spectrum and estimated decibel readout appear beside the ring, turning amber above 80 dB as a reminder. It only reads system audio output—never the microphone—and stops immediately when the window closes to the tray.
- **Daily usage heatmap**: Tracks how long your earbuds stay connected each day across a full-year heatmap; hover over any day to view its total. All records stay locally on your PC and survive reinstalls.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/home-en-dark.png">
  <img alt="EarBuddy's home page: the charge ring at the left, the earbuds' volume beside it, and the year of use as a heatmap under them" src="../assets/promo/home-en.png">
</picture>

## Devices

Lists every Bluetooth headset paired with your PC in one place, showing its connection status, current battery level, and last connected time—handy for managing multiple devices or checking headsets that do not report battery levels.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/devices-en-dark.png">
  <img alt="EarBuddy's Devices page: the earbuds paired with this computer, each with its connection and when it was last connected" src="../assets/promo/devices-en.png">
</picture>

## Settings

- **Quick search**: Click the search bar or press `Ctrl+K` to jump straight to any setting.
- **Everyday preferences**: Configure tray icon style, refresh interval, low-battery threshold and notifications, heatmap color and labels, language, light/dark appearance, close-button behavior, and launch at login. Changes take effect immediately and are saved locally.
- **One-click diagnostics**: If a battery reading looks off, copy a diagnostic report from the bottom of Settings to share for troubleshooting. A confirmation prompt explains everything included; real Bluetooth addresses are redacted, and no computer name, username, or personal files are ever collected.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/promo/settings-en-dark.png">
  <img alt="EarBuddy's Settings page: the search field at the top, and under it a rounded card for each group: the tray icon at each charge, and the segmented controls for the style and the reading's pace" src="../assets/promo/settings-en.png">
</picture>

## Download & Updates

Download from [GitHub Releases](https://github.com/devyujie/earbuddy/releases):

| Platform | Package | Requirements |
| --- | --- | --- |
| **Windows** (64-bit) | Installer `EarBuddy-Setup-<version>.exe`, or portable archive `EarBuddy-<version>-win-portable.zip` | Windows 10 (1809 or later) or Windows 11; the frosted window requires Windows 11 22H2 or later, with a clean solid layout on earlier versions |

- Installs per user with no administrator privileges required; install over an older version anytime to upgrade.
- Checks for updates quietly in the background and downloads new versions automatically, or click **Check now** on the About page. Interface-only updates apply seamlessly online without reinstalling.
- Automatically follows your Windows system proxy settings when checking or downloading updates, falling back to a direct connection if the proxy is unreachable.

## Supported Earbuds

Works with any Bluetooth earbuds—both Classic Bluetooth and Bluetooth Low Energy—that report battery levels to Windows. Some earbuds report a single combined percentage, and a few only begin reporting after playing audio for a few seconds. Charging case battery levels are not currently read.

Available in Simplified Chinese, English, Japanese, and Korean, following your system language or chosen manually.

## Feedback & Documentation

- Found a problem or have a suggestion? Let us know on [GitHub Issues](https://github.com/devyujie/earbuddy/issues).
- [Contributing Guide](CONTRIBUTING.en.md): Environment setup, coding conventions, and how to submit changes.
- [Development Notes](dev/README.md): Technical notes (in Chinese) on Windows battery detection, development pitfalls, and online updates.
- [Changelog](../CHANGELOG.md): Version history in Chinese and English.

EarBuddy is released under the [MIT License](../LICENSE) by [0x5E](https://github.com/devyujie). Third-party libraries and artwork attributions are listed in [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md).

## Acknowledgements

EarBuddy is built on top of these open-source projects and assets:

- [nsh](https://nsh.dev): Native cross-platform desktop framework and update runtime.
- [Rust](https://www.rust-lang.org): Low-level Windows Bluetooth device and battery monitoring.
- [Inno Setup](https://jrsoftware.org/isinfo.php): Windows installer packaging.
- [GitHub Actions](https://github.com/features/actions): Automated testing and releases.
- [Tabler Icons](https://tabler.io/icons) and [Lucide](https://lucide.dev): Interface icons.

Earbud artwork by Jerry Cannary from [Noun Project](https://thenounproject.com).

## Star History

[![Star History](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
