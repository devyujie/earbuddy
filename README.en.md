<p align="center">
  <img src="assets/icon.png" width="128" height="128" alt="EarBuddy">
</p>
<h1 align="center">EarBuddy</h1>
<p align="center"><strong>Your earbuds' battery, at a glance.</strong></p>
<p align="center">
  <a href="README.md">中文</a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#install">Install</a> ·
  <a href="#development">Development</a> ·
  <a href="#build-and-package">Build and package</a> ·
  <a href="#project-layout">Project layout</a> ·
  <a href="#contributing">Contributing</a>
</p>

A Bluetooth earbud battery monitor that lives in the Windows taskbar. The tray icon shows the charge; a left click opens the window, a right click opens the menu. It reads the charge Windows keeps itself; no command goes to the earbuds.

## Features

- **A tray icon that follows the reading.** Three styles: percent, battery bar, signal bars. Choose which battery it shows: the lowest, left, right, the charging case or the average, or pin it to one device. The icon takes the taskbar's color, turns red under the warning line and can post a Windows notification.
- **The charge drawn as rings.** One ring for the left earbud, one for the right, one more for the charging case when the device reports it. Connected, low, under the line and not connected each have a color, with the state written beside it.
- **Three pages and a sidebar.** Home shows a ring for each battery; Devices lists every paired earbud with how it is read; Settings covers the icon, reading, warnings, language, appearance, the window and startup.
- **Window buttons.** Minimize, maximize and close at the top right. Choose what the close button does: hide the window, or quit the app.
- **Chinese and English.** Follow the system or pick one; the interface, the tray menu and the notifications change together.
- **A frosted window.** The system's acrylic on Windows 11 22H2 and later; the same layout in flat colors on earlier Windows.

## Screenshots

Chinese on the first row, English on the second; the first three light, the last three dark.

| <img src="docs/screenshots/home-zh-light.png" alt="Home (Chinese, light)" width="130"> | <img src="docs/screenshots/devices-zh-light.png" alt="Devices (Chinese, light)" width="130"> | <img src="docs/screenshots/settings-zh-light.png" alt="Settings (Chinese, light)" width="130"> | <img src="docs/screenshots/home-zh-dark.png" alt="Home (Chinese, dark)" width="130"> | <img src="docs/screenshots/devices-zh-dark.png" alt="Devices (Chinese, dark)" width="130"> | <img src="docs/screenshots/settings-zh-dark.png" alt="Settings (Chinese, dark)" width="130"> |
| --- | --- | --- | --- | --- | --- |
| <img src="docs/screenshots/home-en-light.png" alt="Home (light)" width="130"> | <img src="docs/screenshots/devices-en-light.png" alt="Devices (light)" width="130"> | <img src="docs/screenshots/settings-en-light.png" alt="Settings (light)" width="130"> | <img src="docs/screenshots/home-en-dark.png" alt="Home (dark)" width="130"> | <img src="docs/screenshots/devices-en-dark.png" alt="Devices (dark)" width="130"> | <img src="docs/screenshots/settings-en-dark.png" alt="Settings (dark)" width="130"> |

## Install

1. Windows 10 1809 or later, or Windows 11, 64-bit.
2. Download `EarBuddy-Setup-<version>.exe` from [Releases](https://github.com/devyujie/earbuddy/releases) and run it. It installs per user, needs no administrator rights, and installing over an older version upgrades it.
3. The installer is not code-signed: SmartScreen says "Windows protected your PC" the first time. Choose "More info", then "Run anyway".

## Development

### Requirements

- [nsh](https://nsh.dev) 0.8.1: in PowerShell, `$env:NSH_VERSION = 'v0.8.1'; irm https://nsh.dev/install.ps1 | iex`, then open a new terminal. CI installs the same one.
- Stable Rust with the MSVC host.
- Visual Studio 2022 Build Tools with "Desktop development with C++".
- [Inno Setup 6](https://jrsoftware.org/isinfo.php), to build the installer.
- Git.

### Commands

```sh
git clone https://github.com/devyujie/earbuddy.git
cd earbuddy
nsh run        # develop: TSX hot-reloads, Rust rebuilds
nsh check      # cargo check, then the TypeScript type check
nsh test       # cargo test, then the headless TS tests
nsh build      # bundles the interface into bytecode
```

The interface design sketch is [`design/ui-sketch.html`](design/ui-sketch.html); open it in a browser. URL parameters: `?p=home&s=low&glass=0&motion=0&theme=dark`.

## Build and package

```sh
nsh package --target windows -o out
```

This writes the program folder `EarBuddy/`, the archive `EarBuddy.zip` and the Inno Setup script `EarBuddy.iss`.

The release installer:

```powershell
powershell -File scripts\build-installer.ps1    # into dist\
```

It leaves `EarBuddy-Setup-<version>.exe` and `EarBuddy-<version>-win-portable.zip` in `dist\`.

### Releasing

An ordinary push runs CI only and releases nothing. A release is made when a tag that starts with `v` is pushed: `v` plus the version in `nsh.json`, as in `v1.1.0`.

1. Bump `"version"` in `nsh.json` and write the change in `CHANGELOG.md` and `CHANGELOG.en.md`.
2. Commit and push: `git push origin main`.
3. Once CI is green, tag and push: `git tag v1.1.0 && git push origin v1.1.0`.
4. The [release workflow](.github/workflows/release.yml) runs the tests, builds the installer and creates a GitHub Release with both files.

## Project layout

```text
earbuddy/
├── App.tsx                 entry: the tray and the main window
├── nsh.json                app config: name, version, window, theme colors
├── src/
│   ├── lib/                strings, the tray icon's vectors, the earbud outlines, licences, repository URL
│   ├── state/              readings, settings, appearance
│   └── ui/                 Shell, the three pages, the charge rings, base parts, glass, icons, the dialog, the tray
├── ext/earbuddy-native/    Rust module: enumerates devices, reads charges, draws the tray bitmap
├── assets/                 the app icon
├── design/                 the interface design sketch (HTML)
├── docs/                   design references, screenshots, third-party license texts
├── scripts/                packaging, retry and icon scripts
├── .github/workflows/      CI and the release workflow
└── .agents/skills/         skills for coding agents
```

## Contributing

See [CONTRIBUTING.en.md](CONTRIBUTING.en.md) for issues and pull requests. When a reading looks wrong, press "Copy diagnostics" on Home or Devices and paste the result into the issue.

## License

[MIT](LICENSE), by bluedev_. Third-party licences are in [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md).
