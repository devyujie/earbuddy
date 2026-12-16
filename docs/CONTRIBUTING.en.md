# Contributing

English · [中文](../CONTRIBUTING.md)

## Issues and ideas

[Open an issue](https://github.com/devyujie/earbuddy/issues/new/choose). There are two forms, in English only.

- **Bug report**: title, Windows version, EarBuddy version, diagnostics, what happened and what you expected; all six are required, with notes and screenshots optional. The diagnostics are in the "Diagnostics" section at the end of the settings page: press "Copy diagnostics", read what it says will be copied, and press "Copy". The report has no device address, computer name, user name or file; device names are kept, so delete any you would rather not publish before pasting.
- **Feature proposal**: the problem to solve, what you expect it to do, and screenshots or sketches; all three are required, with the alternatives you considered and additional context optional.

## Taking part

The repository has two long-lived branches: `main` is the line releases come from, and takes pull requests only, never a direct push; `dev` is where the development is integrated, and where a pull request goes.

1. Fork the repository, with `main` up to date: the newest code is on `main`.
2. Branch off `main`: `feat/…`, `fix/…` or `docs/…`, one thing per branch. Where your change builds on what is on `dev` and not yet released, branch off `dev`.
3. Make your change by the conventions below, and change with it what is written about it: the documentation and the pictures.
4. Make sure `nsh check` and `nsh test` pass on your machine.
5. Open the pull request **against `dev`** and say what changed and how it was verified. CI runs again: the third-party notices as their one source makes them, the type check, the tests and the build.
6. A maintainer reviews and merges it into `dev`. What gathers on `dev` is taken into `main` by a maintainer once it has been gone over, and released; a contributor has nothing to do with that.

A branch off the newest `main`, from your fork:

```sh
git clone https://github.com/<your account>/earbuddy.git
cd earbuddy
git remote add upstream https://github.com/devyujie/earbuddy.git
git fetch upstream
git checkout -b feat/<name> upstream/main
# For a change that builds on what is on dev and not yet released: upstream/dev instead
```

Write commit messages as [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): title`, the title in English and saying what changed. Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `build`, `ci`.

## Setting up

- [nsh](https://nsh.dev) 0.9.0: in PowerShell, `$env:NSH_VERSION = 'v0.9.0'; irm https://nsh.dev/install.ps1 | iex`, then open a new terminal.
- Stable Rust with the MSVC toolchain: <https://rustup.rs>.
- Visual Studio 2022 Build Tools with "Desktop development with C++": <https://visualstudio.microsoft.com/visual-cpp-build-tools/>.
- Git: <https://git-scm.com/download/win>.

```sh
git clone https://github.com/devyujie/earbuddy.git
cd earbuddy
nsh run        # develop: TSX hot-reloads, Rust rebuilds
nsh check      # cargo check, then the TypeScript type check
nsh test       # cargo test, then the headless TS tests
nsh build      # bundles the interface into bytecode
```

## The documentation follows the code

Whatever a change touches, change what is written about it in the same pull request, so that nothing is left behind:

- `README.md`, and under `docs/` `README.en.md`, `README.ja.md` and `README.ko.md`: four editions with the same structure, changed together. The documents of the other languages are kept under `docs/` as well (`CONTRIBUTING.en.md`, `THIRD_PARTY_NOTICES.en.md`); their links are written from where they stand.
- `CHANGELOG.md`: one file, each version in Chinese first and in English after; what is not released yet goes under `Unreleased`.
- `CONTRIBUTING.md`: when the way of contributing changes.
- `THIRD_PARTY_NOTICES.json`: every piece of third-party content the repository carries. When another icon, font, piece of code or tool is used, add an entry, say in its `use` in one sentence, in each of the interface's four languages, what it is used for, and run `node scripts/notices.cjs`: it makes the list of the app's "Open-source licences" dialog (`src/lib/credits.ts`, which writes that sentence under the name) and the overview table at the top of both `THIRD_PARTY_NOTICES` files. Where a licence asks for words of attribution, say them in a section of both notices as well. CI checks that what is made is as the source makes it.
- The pictures under `assets/promo/`, which the README shows: taken again when the interface changes; and the recording under `assets/demo/`, at the head of the README.
- The development notes under `docs/dev/`: changed when a way of doing things changes.

## Code conventions

- Comments are in English and say why. Commit messages are in English too.
- Spacing is on a 4 pixel scale. Color is for states that mean something, and each comes with a word.
- Interface words come in four languages, Simplified Chinese, English, Japanese and Korean, with the same placeholders, all in `src/lib/i18n.ts` (`i18n.test.ts` checks that no line is missing); call for them with `s(key)`, or `t(zh, en, ja, ko)` for the one place they are used, inside a render or a function, so the text follows a change of language.
- When a component is needed, take nsh's own first (`nsh`, `nsh/base`, `nsh/base/plot`; their use and looks are in the [official gallery](https://nsh.dev/play/gallery/)); wrap one of the app's own in `src/ui/kit.tsx` only where there is none.
- Import the host elements, `Text`, `View` and `Image`, from `"nsh"` and from nowhere else. Through another module they are taken for ordinary components, and their children are built again for every level of nesting.
- A component function runs once: read a signal where it is used (in a text, a style, a `computed`, an `effect`), not at the top of the function. What was read at the top of the function is read once, and never again as it changes.
- Rows are always made with `<Each>` and a `key`. The views a `.map()` makes are evaluated again with the expression around them: where that expression reads a signal, every one of them is taken apart and made again as the signal changes.
- On the screen read one setting through `chosen.x()` (`src/state/settings.ts`), not the whole `settings()`: every line of the interface follows the language that way, and through the whole record any change would read them all again.
- The defaults take effect once, on the first run, when the app finds no settings saved: it writes them to the storage then, and turns on starting at sign-in, which is Windows' to keep. An update or a hot update after that does not trigger it again. When a setting is added or removed, what was saved is read as the settings are now: one added takes its default, one removed and what does not read are dropped, and that is written back (`loadSettings` and `withSaved` of `src/state/settings.ts`). Uninstalling leaves the storage, so what was chosen before is kept.
- Dialogs are `Card` of `src/ui/kit.tsx` (a card centred over the dimmed page) and progress bars are its `Bar` (`nsh/base`'s `Progress`). The "Open-source licences" and "Device details" dialogs are the examples.
- What is said once and goes, and has nowhere better to be said, is a toast: `toast()` of `src/ui/toast.tsx` (a note in the window's bottom corner, on `nsh/base`'s `ToastManager`, `ToastStack` and `Toast`, built as the nsh gallery builds its own), with `<Toaster />` mounted once in the window. Do not put one inside a page: a change of page is not to take it away. Only a toast that reports a success sounds. The update uses it for one result alone, a look the person asked for that finds nothing newer (the one result neither the sidebar's block nor the button changes for); a look the app makes on its own sends no toast at all. Called from an effect that runs again, wrap it in `untracked`: it reads and writes what the toasts show, and tracked, the runtime stops the effect as a loop.
- Every time is shown by the clock of the system. The moments Windows notes by the clock of the computer itself (a last connection) are read as the moments they were in the Rust module (`local_filetime`), so that the interface adds no offset of its own. A moment is put into words in one place, `momentText` of `src/lib/moment.ts` (the system's zone; its 12 or 24 hours, or one fixed in the settings; the app's language): nowhere else is a time put together.
- To find what is slow, `nsh test <file> --trace` prints the operations and the time of every commit.
- To change the readings or move the time in an app-level test, do as in the [development notes](dev/nsh-gotchas.md) (in Chinese): a stand-in for `"Bluetooth.refresh"` with the sidebar's refresh button, and the manual clock.
- Each group of the Settings page is a `Group` of `src/ui/kit.tsx` (a card), with one `Row` for a setting on it; give a group's first row `first`, and no line is drawn over it. For a new setting, enter its name and its words in `src/ui/settingsIndex.ts` and give its `Row` a `setting`, or the search at the top of the page cannot find it. The version, the look for an update and the licences are not settings: they are on the About page (`src/ui/About.tsx`).
- Only the earbuds' charges are read: the interface goes through `device.batteries` itself; the one charge that stands for a device is the mean of them (`levelOf`, in `src/state/monitor.ts`).
- The update, and OTA, is in `src/state/updater.ts` and goes through a replaceable `runtime` port, which the unit tests replace.
- Third-party content is entered in `THIRD_PARTY_NOTICES.json` alone; `src/lib/credits.ts` is made from it and is not edited by hand.
- The app icon is generated by `scripts/make-icon.cjs` and `scripts/render-icon.ps1`: to change it, change the script and run both in that order.

## Writing nsh

- `transitionProperty` takes only what can change each frame (`opacity`, `transform`, `translate`, `scale`, colors, `box-shadow`, `clip-path`). Show a width or a position with scale, or with a channel of `createMotion()`.
- `maskImage` is not drawn on Windows, and `clipPath` takes only `inset()`.
- Write a radius that must hold in the `style`'s `borderRadius`; a radius class of the same kind may be overridden by a class of the `nsh/base` component.
- `currentWindow()` is for the render only; in an event handler use the window reference kept during the render.
- `platform.version` is only `"10.0"` on Windows; the build number is read by the Rust module's `System.windowsBuild()`.
- More of what bit us is in the [development notes](dev/README.md) (in Chinese).

## License

Contributions that are merged are released under the [MIT license](../LICENSE).
