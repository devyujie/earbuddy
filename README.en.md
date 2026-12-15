<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>Your earbuds' battery, at a glance.</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/devyujie/earbuddy?style=flat-square&amp;label=Stars"></a>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=Version"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="Platform: Windows 10 / 11" src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0078D6?style=flat-square">
  </p>
  <!-- /badges -->
  <p>
    <a href="README.md">简体中文</a> ·
    <strong>English</strong> ·
    <a href="README.ja.md">日本語</a> ·
    <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><strong>Download</strong></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/home-en-dark.png">
  <img alt="EarBuddy's home page: the charge ring at the left, the earbuds' volume beside it, and the year of use as a heatmap under them" src="assets/promo/home-en.png">
</picture>

EarBuddy is a Bluetooth earbud battery monitor that lives in the Windows taskbar. It is written with [nsh](https://nsh.dev), with no Electron. It reads the charge Windows keeps itself: no command goes to the earbuds, and a sleeping earbud is left alone.

> The installer is not code-signed: SmartScreen says "Windows protected your PC" the first time. Choose "More info", then "Run anyway".

## A glance at the tray

- **The icon follows the reading.** Three styles: percent, battery bar, signal bars, in the taskbar's own color It turns red under the warning line, and can post a Windows notification.
- **Which device, your choice.** Automatic is what is connected and reports a charge; one can be pinned instead, and the icon goes faint while it is away.
- **Connected with nothing to read is told apart.** The icon is a green earbud then; a faint one while nothing is connected. As earbuds connect or disconnect the icon changes at once, not at the next reading.

## Home: the ring, the volume and the record

- **The charge drawn as a ring.** One ring for the pair, with both earbuds for its mark and the mean of their charges, in the middle of the page; each time the window is opened or the page is come back to, the ring sweeps round from nothing to it; when the charge changes, the arc glides to it.
- **Connected, the volume shows beside it.** The ring takes the left and the sound of the moment takes the right: cut into 24 bands of frequency, a column for each, the lowest at the left, so a bass drum and a cymbal move different columns; a small cap rides the crest for a moment and then glides down. The columns are as tall as the ring. They move all together as the volume is turned or the sound is muted, turn amber together when the whole passes the grey line at 80 decibels, and the word changes from Normal to Loud. It is read only while the window is open and the earbuds are connected. The decibels are an estimate: the computer has no ear, so it works them out from the volume set in Windows and how strong the sound is, and a pair of earbuds plays louder or softer than it says. What is read is the sound Windows has mixed and is sending to the earbuds; the microphone is not touched.
- **While the earbuds are connected, the mark in a ring can be dragged.** Pull it any way; let go, and it springs back to the middle. The pointer is a hand over it, the four arrows while it is held, and the hand again on letting go. While it is away it shows over the whole window: the page's edge, the sidebar and the title bar do not clip it.
- **How long they were used is kept.** The time the earbuds are connected adds up by the day: while they are connected, today's time and its square change as each minute of use ends; when they go, it is settled at once; and at midnight it moves to the new day. The heatmap at the foot of the page shows it by year, a column of days a week, and its tooltip follows the pointer, saying how long the day under it was used.
- **The record stays on this computer.** It is kept with the settings in the app's data folder, and is still there after a reinstall.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/devices-en-dark.png">
  <img alt="EarBuddy's Devices page: the earbuds paired with this computer, each with its connection and when it was last connected" src="assets/promo/devices-en.png">
</picture>

## Devices

- **Every earbud's state in one row.** Connected or not, its charge (“-” where none is read), and when it was last connected (by the clock of the system, its date and time on one line). The row under the pointer has a faint wash of its own.
- **With nothing paired, one line.** “No devices connected yet” stands in the middle of the Devices page; the home page keeps one sentence and Rescan alone.

## Settings

- **Can't find a setting? Search.** Press the field at the top, or `Ctrl+K`, type, and Return goes to the row and lights it up.
- **One card for each group.** Tray icon, Reading, Low battery warning, Language and appearance… each group is a rounded card: its title stands above it, each setting is a row on it, and the line from one row to the next keeps clear of the card's edges. Which setting belongs to which group reads at a glance.
- **The heatmap as you like it.** Five colors (the default green, blue, orange, purple and red), picked from how they look; the week labels, the month labels and the color indicator each switch off.
- **Everything else is here too.** The tray's style, how often the charge is read, the warning line, how times are written, what the close button does, starting at login (on from the start), and checking for updates at startup. A change takes effect at once and is kept on this computer; resetting asks first.
- **When a reading looks wrong, copy the diagnostics.** A dialog says first what would be copied: the app's version, its settings, the Windows version, the Bluetooth adapter and what was read of each device. Device addresses turn into placeholders, and no computer name, user name or file is taken. Only once agreed is it copied, to paste into an issue.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/settings-en-dark.png">
  <img alt="EarBuddy's Settings page: the search field at the top, and under it a rounded card for each group: the tray icon at each charge, and the segmented controls for the style and the reading's pace" src="assets/promo/settings-en.png">
</picture>

## About

- **What it is, at a glance.** In the middle of the page stand the app's picture, its name and “Your earbuds' battery, at a glance.”, in the language shown; the version is under them.
- **To look for an update yourself, press here.** “Check now”: nothing newer, and a toast in the window's bottom corner says so, with a sound, and goes by itself; a newer version, and a card comes up at the foot of the sidebar with the download's progress, the button turning into Restart once it is in; a check that failed, and the card says so, the button turning into Retry. While it looks the button says so, and takes no press in a row.
- **The code is on GitHub.** “GitHub repository” opens the project; “Open-source licences” lists the open-source works the app ships and their licences, and under each one sentence of what it is used for, in the language shown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/about-en-dark.png">
  <img alt="EarBuddy's About page: the app's picture, its name, its one line and its version in the middle of the page, with the button to look for an update and the links to the repository and the licences under them" src="assets/promo/about-en.png">
</picture>

## It updates itself

- **A look when it starts and every three hours while it runs.** A newer version is downloaded in the background, with its progress bar at the foot of the sidebar from the start on. Once it is in, the app restarts into it when its window is away, or waits for Restart when the window is open. To look yourself, press “Check now” on the About page.
- **A look the app makes on its own disturbs no one.** Window shown or away, it shows no word and sends no notice; only when there is an update does the card come up at the foot of the sidebar.
- **A version that changes the interface alone comes as an OTA update.** The new code is a signed package of a few hundred kilobytes that the next start runs, with nothing installed; should the new code fail as it starts, the app goes back to what it ran before.
- **A proxy first, straight out where it does not answer.** Where Windows names a proxy, the update is fetched through it; where it does not answer, straight out.

## Download

From [GitHub Releases](https://github.com/devyujie/earbuddy/releases):

| Platform | Package | Needs |
| --- | --- | --- |
| **Windows** (x64) | `EarBuddy-Setup-<version>.exe`, or `EarBuddy-<version>-win-portable.zip` to run as is | Windows 10 (1809) or Windows 11; the frosted window is on Windows 11 22H2 and later, and the same layout in flat colors on earlier systems |

> It installs per user, needs no administrator rights, and installing over an older version upgrades it; from 1.1.0 on, the app updates itself.

## Supported earbuds

Any Bluetooth earbuds that report a charge, over Classic and LE alike. Windows keeps the charge; EarBuddy only reads. Some report a single charge, and some only after a few seconds of sound; the charging case's charge is not read.

The interface is in Simplified Chinese, English, Japanese and Korean, following the system or as chosen.

## Documentation and contributing

- [CONTRIBUTING.en.md](CONTRIBUTING.en.md): issues, forking and pull requests, setting up, and the code conventions.
- [docs/dev/](docs/dev/README.md): development notes (in Chinese) on how Windows keeps a charge and a connection, nsh's pitfalls, and the update and OTA.
- [CHANGELOG.md](CHANGELOG.md): what each version changed, in Chinese and in English.

## Feedback

Bugs and suggestions are welcome through [Issues](https://github.com/devyujie/earbuddy/issues).

EarBuddy is released under the [MIT license](LICENSE), by [0x5E](https://github.com/devyujie); the third-party content it carries is in [THIRD_PARTY_NOTICES.en.md](THIRD_PARTY_NOTICES.en.md).

## Thanks

EarBuddy stands on the shoulders of:

- [nsh](https://nsh.dev): the interface, the system's resources and the update; one TypeScript, built to native code, with no Electron.
- [Rust](https://www.rust-lang.org): reads the devices and charges Windows keeps, and speaks to the system.
- [Inno Setup](https://jrsoftware.org/isinfo.php): the installer.
- [GitHub Actions](https://github.com/features/actions): the check on every change, the releases and the OTA.
- [Tabler Icons](https://tabler.io/icons) and [Lucide](https://lucide.dev): the interface's icons.

The earbud in the interface is a work of Jerry Cannary's, from [Noun Project](https://thenounproject.com).

## Star History

[![Star History](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
