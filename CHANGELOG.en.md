# Changelog

English · [中文](CHANGELOG.md)

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Changes that are not released yet are kept here; on release the heading becomes the version and the date.

## [1.1.0] - 2026-12-07

### Changed

- The interface was redone after the [design sketch](design/ui-sketch.html): a fixed sidebar at the left, the content scrolling on its own. The content follows the Vercel design rules. The settings page is rows of capsule controls.
- The charge on Home is drawn as rings: a grey track, a colored arc, and the battery's mark inside the ring. One ring for the left earbud and one for the right. The old charge bars are gone.
- Switching pages no longer flickers: each page keeps a layer of its own and stays mounted; the old one fades out and the new one fades in from blank.
- The charging case's charge shows only when the device reports it: Home has one more ring, and the charge text, the lowest charge, the state color and the low battery warning all count it; "Which battery" in the settings has "Case". When the device does not report the case, the interface has no case.
- Color is for states alone: connected green, charge low amber, under the line red, not connected grey, with the state written beside it.
- The tray: a left click opens the window; a right click opens the menu with Home, Devices, Settings, the current reading, Refresh now, Open at login, Restart and Quit.
- The tray icon was redrawn: three styles (percent, battery bar, signal bars), and two state drawings ("not connected", "connected with no reading") that use the earbud of the home page's rings.
- The app icon was redrawn: a battery seven tenths full, the earbud in it. The mark in the title bar is that earbud too.
- The settings page ends in one line: the version, the repository link and "Open-source licences". It opens a dialog listing EarBuddy (MIT), Lucide (ISC) and the two Noun Project icons (CC BY 3.0, with their makers and links).
- The settings page says where Windows keeps the charge and how a connection is told; "Copy diagnostics" on Home and on Devices.
- The interface's icons are eleven from [Lucide](https://lucide.dev).

### Added

- Minimize, maximize and close buttons at the window's top right. The "Window" section of the settings says what the close button does: hide the window, or quit.
- The language can follow the system, be Simplified Chinese or English, under "Language and appearance". It takes effect at once and is saved; the sidebar, the three pages, the tray menu and the notifications change with it.
- The appearance can follow the system, be light or dark. On Windows 11 22H2 and later the window is the system's acrylic; on earlier Windows it is the same layout in flat colors.
- The card at the foot of the sidebar shows the earbuds the tray follows, their connection and their charge, with a button that reads again now.
- Updates from inside the app: a look when it starts and every six hours while it runs. A newer version is downloaded in the background, with its progress in the sidebar above the device's card; once it is in, the app restarts into it when its window is away, waits for Restart when the window is open, and puts it in place as it quits. Before a restart it waits for security software to let go of the app's files; a restart that does not put the update in place is made once more, and then the installer on GitHub is pointed at. The "Updates" section of the settings turns the look off and checks on request.
- The look for an update, and its download, go by the proxy Windows' settings name, as a browser's traffic does, and follow one turned on or off while the app runs. Where GitHub cannot be reached, "Check now" says so and points at the network or the proxy.
- A Release carries the update archive and the manifest `latest.json` with the notes in Chinese and English; from this version on, the app downloads the next ones itself.
- `scripts/build-installer.ps1` builds the versioned installer `EarBuddy-Setup-<version>.exe` with bluedev_ as the publisher, and a portable zip beside it.
- The app icon can be generated again: `scripts/make-icon.cjs` writes `assets/mark.svg` from the earbud's outlines, and `scripts/render-icon.ps1` renders it to `assets/icon.png`.
- The documentation has a Chinese and an English copy: `README`, `CONTRIBUTING`, `CHANGELOG` and `THIRD_PARTY_NOTICES`, with a language switch and section links at the top.
- GitHub Actions: every commit runs `nsh check`, `nsh test` and `nsh build`. A release starts with "Run workflow" on the Actions page, or with a pushed `v<version>` tag: it runs the tests, builds the installer and publishes a Release.

### Fixed

- The "Main window" button on the tray card did nothing.
- The state column of the devices table did not fit a low charge and ran into the charge column; it uses short words now.
- Earbuds that were connected showed no state: telling a connection now also looks at what Windows keeps elsewhere (the sound endpoint, the device container, the presence of the LE device). 

### Removed

- The three.js 3D home page, with its WebView2 container.

## [1.0.0] - 2026-12-04

The first usable release.

- A tray icon in three styles (percent, battery bar, signal bars) that takes the taskbar's color, turns red on a low charge and posts a Windows notification.
- A window with three pages: Home, Devices, Settings; the tray icon opened a status card.
- A Rust module reads the charge Windows keeps; no command goes to the earbuds.
