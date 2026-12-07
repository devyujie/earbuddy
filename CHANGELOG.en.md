# Changelog

English · [中文](CHANGELOG.md)

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Changes that are not released yet are kept here; on release the heading becomes the version and the date.

## [1.2.0] - 2026-12-07

### Changed

- The interface is much faster: each thing is built once, as it opens. `Text` and `View` were handed on through `kit.tsx`, so they were taken for ordinary components and their children were built again for every level of nesting: in the headless tests the first frame took about a second and a change of page about 0.8 s. They take about 70 ms and under 1 ms now.
- The home page's rings are larger and in the middle; each time the page is come back to, every ring sweeps round from nothing to its charge; the "below the line" words under a ring are gone. While the earbuds are away, the page keeps the rings and marks it had while they were connected.
- "Which battery" is "Charge shown": each ear, or average. On each ear, the home page has a ring for the left earbud and one for the right, and the tray shows the lower of them; on average, one ring and the mean. A device that reports a single charge has the average alone. A choice saved by an earlier version, "lowest" or "case", reads as each ear now; the average stays.
- The sidebar's pages and every segmented control are `nsh/base`'s `Tabs`, whose selected block the runtime moves itself; the heatmap is drawn with `nsh/base/plot`'s `Cell`, and the day under the pointer and how long it was are shown.
- The settings page: the explanatory lines are gone, and so is the "Interface motion" setting; its title stays at the top with the rest scrolling under it; every page, come to, starts at its top.
- Devices: each row's details are a small toggle at the row's end, and open under that row. The "Copy diagnostics" button beside each device is gone: the device's address and the button are in the settings page's "Diagnostics" section.
- The tray icon: its digits are [Tabler Icons](https://tabler.io/icons)' digits now; connected with no reading, it is a green earbud.
- The items of a drop-down stand a little apart; the sidebar's refresh mark turns while it reads and stops once it has; the update's card drops in as it shows.
- GitHub Actions: a Release run is named for its version (`release: v1.2.0`; the version is typed into `version` at the button); CI runs for a pull request or from the button alone, and no longer for a push to main (a release runs the tests first as it is).
- Documentation: the README has no table of pictures any more, and its pictures are the set under `assets/promo/`; the old ones under `docs/screenshots/` are gone.

### Added

- The usage record: how long the earbuds were connected, added up by the day; it is counted again as one connects or goes, and once a minute while they stay. The record is kept on this computer with the settings. At the foot of the home page is a heatmap: by year, a column of days a week; by month, a calendar with its days numbered; moved between in the app's segmented control, in both languages. The "Heatmap" section of the settings picks its color (the default green, blue, orange, purple or red, from how each looks), and the week labels, the month labels and the color indicator each switch off.
- The search at the top of the settings page: press the field or `Ctrl+K`, type, and Return goes to that row and lights it up; sliders and switches too.
- The "Panel transparency" slider on Windows 11 (the "Panels" section of the settings): how see-through the frosted panes are, more to the left and less to the right.
- While the earbuds are connected, the mark in a ring on the home page can be dragged any way, and springs back to the middle when let go (the [nsh gallery](https://nsh.dev/play/gallery/)'s Physics: Spring, Bouncy).
- OTA updates: a newer version that changes the interface alone is a signed package, which an installed app downloads and runs from its next start with nothing installed; when the new code fails in its first ten seconds, the app goes back to what it ran before. The Release workflow publishes the package beside the installer, and the new OTA workflow publishes a package alone in minutes. From this version on, the update's manifest is signed (`latest.json.sig`).

### Fixed

- Earbuds that were connected showed "Not connected", with no charge. A connection was told by counting the sound endpoints that belong to the device, and the class of the sound endpoints was a digit out, so none was ever counted; and on a Windows that no longer says whether a device as a whole is connected, every earbud read as away. A connection is told now by the sound endpoints under a device's own nodes, and by whether its driver reports the device away (a switched-off earbud's does, a connected one's does not). Where Windows notes no "last connected", the time the device last said its charge is shown.
- The file version and the product version in the installer's file properties were 0.0.0.0; they are the app's version now.

### Removed

- The charging case's charge: neither read nor shown. The battery a device calls its case is left out of what it reports.
- The "Interface motion" setting: motion follows the system's reduced-motion setting.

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
