# Third-party notices

English · [中文](../THIRD_PARTY_NOTICES.md)

EarBuddy's own code is released under the MIT license; the full text is in [LICENSE](../LICENSE). The repository also carries the third-party content below. Each keeps its own license and copyright and is not covered by EarBuddy's MIT license.

<!-- overview:start -->
## Overview

| Name | By | Licence | Used for | In the app |
| --- | --- | --- | --- | --- |
| [Native Shell](https://nsh.dev/) |  | [Apache-2.0](https://github.com/longbridge/nsh/blob/main/LICENSE-APACHE) | The framework this interface is drawn and run with. | yes |
| [Rust](https://www.rust-lang.org/) |  | [MIT or Apache-2.0](https://github.com/rust-lang/rust/blob/master/LICENSE-APACHE) | The language the part that reads the earbuds' charge is written in. | yes |
| [Inno Setup](https://jrsoftware.org/) |  | [Inno Setup License](https://jrsoftware.org/files/is/license.txt) | The tool that made the Windows installer. | yes |
| [Lucide](https://lucide.dev) |  | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) | The icons of the interface. | yes |
| [“airpods pro”](https://thenounproject.com/icon/airpods-pro-6389827) | [Jerry Cannary](https://thenounproject.com/creator/clashingparadox) · [Noun Project](https://thenounproject.com) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | The earbuds in the tray icon. | yes |
| [Tabler Icons](https://tabler.io/icons) |  | [MIT](https://github.com/tabler/tabler-icons/blob/main/LICENSE) | The digits of the tray icon. | yes |
| [cuelume](https://github.com/danielwh2/cuelume) | [Daniel Belyi](https://github.com/danielwh2) | [MIT](https://github.com/longbridge/nsh/blob/main/examples/gallery/sounds/LICENSE) | The sound of a notice that all went well. | yes |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) |  | MIT | What the interface's polish and motion were made after. | no |
| [Vercel design guidelines](https://vercel.com/design.md) |  | © Vercel Inc., Vercel's own terms | What the interface's colors and spacing follow. | no |
<!-- overview:end -->

## Native Shell (nsh)

- Source: [longbridge/nsh](https://github.com/longbridge/nsh), at [nsh.dev](https://nsh.dev/). The app's interface is written with it, and the installer carries its runtime (what draws the interface, reaches the system's resources and applies the OTA updates); `ext/earbuddy-native` depends on its `nsh-core`.
- Changes: none, in the source or the binaries.
- License: Apache-2.0, Copyright 2026 Longbridge. The upstream license is kept in full in [docs/licenses/Apache-2.0.txt](../docs/licenses/Apache-2.0.txt).

## Rust

- Source: [rust-lang/rust](https://github.com/rust-lang/rust). `ext/earbuddy-native` (the part that reads the devices and their charge, the tray and the update) is written in Rust, and its standard library is linked into the library that is compiled.
- Changes: none.
- License: MIT or Apache-2.0, Copyright (c) The Rust Project Contributors. A few components of the standard library are under other licenses, listed in the upstream repository's `COPYRIGHT`. Both licenses are kept in full in [docs/licenses/Rust-LICENSE-MIT](../docs/licenses/Rust-LICENSE-MIT) and [docs/licenses/Apache-2.0.txt](../docs/licenses/Apache-2.0.txt).

## Inno Setup

- Source: [jrsoftware.org](https://jrsoftware.org/). Each release is compiled into a Windows installer with it: the installer carries its code, and after installing it leaves its uninstaller in the app's folder.
- Changes: none.
- License: the [Inno Setup License](https://jrsoftware.org/files/is/license.txt), Copyright (C) 1997-2026 Jordan Russell, Portions Copyright (C) 2000-2026 Martijn Laan. It asks for no acknowledgment; it is given here all the same. The full text is kept in [docs/licenses/InnoSetup-LICENSE](../docs/licenses/InnoSetup-LICENSE).

## The ten skills under `.agents/skills/`

- Source: [emilkowalski/skills](https://github.com/emilkowalski/skills), installed with `npx skills add emilkowalski/skills`; the commit hash is recorded in [skills-lock.json](../skills-lock.json).
- List: `apple-design`, `emil-design-eng`, `animation-vocabulary`, `animation-performance`, `find-animation-opportunities`, `improve-animations`, `remove-animations`, `review-animations`, `fix-layout-shift`, `break-ui`.
- Use: interface polish, choosing and reviewing motion, layout shift, trying the interface with extreme data.
- License: MIT, Copyright (c) 2026 Emil Kowalski.

The full MIT license text that applies:

```text
MIT License

Copyright (c) 2026 Emil Kowalski

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Noun Project's earbud icon

- Source: [airpods pro](https://thenounproject.com/icon/airpods-pro-6389827) on [Noun Project](https://thenounproject.com), by [Jerry Cannary](https://thenounproject.com/creator/clashingparadox), taken on 2026-12-05.
- Use: the marks in the charge rings on the app's home page. `src/lib/marks.ts` embeds its outline, and `src/ui/glyphs.ts` draws it in the rings. The icon shows two earbuds, one at the upper left and one at the lower right: the rings of the left and the right earbud each take one, and a pair shows both. The upper-left earbud is also used in three more places: the tray icon when there is no reading to show, the mark in the window's title bar, and the app icon (`assets/mark.svg` and the `assets/icon.png` rendered from it, where it stands in a battery).
- Changes: the outlines were rewritten as absolute coordinates rounded to two decimals, and the credit text at the end of the file was left out. The shapes are unchanged: with the original file from Noun Project they were compared pixel by pixel in a browser and are identical. The title bar's mark takes only the first closed outline of each path (hollows do not fit 12 pixels); the tray icon and the app icon scale it and place it. The battery, the tile and the gradients are the project's own and not part of the icon.
- License: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); the copyright is the maker's. The license asks for attribution: the app says it in the "Open-source licences" dialog on its About page (`src/lib/credits.ts`), and it is recorded below. The full text is kept in [docs/licenses/CC-BY-3.0.txt](../docs/licenses/CC-BY-3.0.txt).
- Attribution, in [Noun Project's form](https://help.thenounproject.com/hc/en-us/articles/200509928-How-do-I-give-creators-credit-in-my-work):
  - “airpods pro” icon by Jerry Cannary, from Noun Project, CC BY 3.0.

## Lucide icons

- Source: [lucide-icons/lucide](https://github.com/lucide-icons/lucide). `src/ui/icons.ts` embeds the paths of seventeen icons: `house`, `bluetooth`, `settings-2`, `refresh-cw`, `chevron-down`, `check`, `copy`, `arrow-up-right`, `search`, `info`, `circle-check`, `circle-x`, `loader-circle`, `minus`, `square`, `x`, `triangle-exclamation-point`, as Lucide writes them, shown in another color inside a 24 by 24 box. `chevron-down`, `check` and `arrow-up-right` come from the Feather project, under MIT, Copyright (c) 2013-present Cole Bemis.
- License: ISC, Copyright (c) 2026 Lucide Icons and Contributors. The upstream license text is kept in [docs/licenses/Lucide-LICENSE](../docs/licenses/Lucide-LICENSE).

The full ISC license text:

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

## Tabler Icons' digits

- Source: [tabler/tabler-icons](https://github.com/tabler/tabler-icons). `src/lib/trayIcons.ts` embeds the paths of its ten icons `number-0-small` to `number-9-small`: the tray icon writes a charge as a number with them.
- Changes: the paths as Tabler writes them (strokes of 2, round-ended); each digit is scaled and set beside the others in a 16 by 16 icon, in the taskbar's color.
- License: MIT, Copyright (c) 2020-2026 Paweł Kuna. The upstream license text is kept in [docs/licenses/Tabler-LICENSE](../docs/licenses/Tabler-LICENSE).

The full MIT license text:

```text
MIT License

Copyright (c) 2020-2026 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## cuelume's cue

- Source: [cuelume](https://github.com/danielwh2/cuelume) (0.2.8, its default theme), by [Daniel Belyi](https://github.com/danielwh2). The file is the one of the nsh repository's gallery (`examples/gallery/sounds`): a WAV that cuelume rendered offline.
- Use: `assets/sounds/success.wav`. It sounds when a toast of `src/ui/toast.tsx` reports a success; no other toast sounds. One toast does today: the one that says a check the person asked for found nothing newer.
- Changes: none; the file as it came.
- License: MIT, Copyright (c) 2026 Daniel Belyi. The upstream license text is kept in [docs/licenses/cuelume-LICENSE](../docs/licenses/cuelume-LICENSE).

The full MIT license text:

```text
MIT License

Copyright (c) 2026 Daniel Belyi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## `docs/design/vercel-design.md`

- Source: <https://vercel.com/design.md> (`vercel-brand-guidelines`, version 2.3.0), fetched on 2026-12-05 and kept in full as it was.
- The copyright is Vercel Inc.'s, and Vercel's own terms apply. EarBuddy has no right to sublicense this document; the copy is here so the design rules and the code can be read together. If Vercel or its rights holders ask, it will be replaced by a summary of the rules with a link to the original.
