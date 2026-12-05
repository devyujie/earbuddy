# Third-party notices

English · [中文](THIRD_PARTY_NOTICES.md)

EarBuddy's own code is released under the MIT license; the full text is in [LICENSE](LICENSE). The repository also carries the third-party content below. Each keeps its own license and copyright and is not covered by EarBuddy's MIT license.

## `.agents/skills/liquid-glass-ui`

- Source: the nine control pages of [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs) ([bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)), fetched on 2026-12-06 and kept as they were, with the upstream license file attached.
- Use: the Liquid Glass material, its controls and their values, which EarBuddy's window and controls follow. The values EarBuddy uses are in [docs/design/liquid-glass-and-motion.md](docs/design/liquid-glass-and-motion.md).
- License: MIT, Copyright (c) 2026 Bilal Abdullah Gürşen. The full text is in [.agents/skills/liquid-glass-ui/LICENSE](.agents/skills/liquid-glass-ui/LICENSE).

## The other ten skills under `.agents/skills/`

- Source: [emilkowalski/skills](https://github.com/emilkowalski/skills), installed with `npx skills add emilkowalski/skills`; the commit hash is recorded in [skills-lock.json](skills-lock.json).
- List: `apple-design`, `emil-design-eng`, `animation-vocabulary`, `animation-performance`, `find-animation-opportunities`, `improve-animations`, `remove-animations`, `review-animations`, `fix-layout-shift`, `break-ui`.
- Use: interface polish, choosing and reviewing motion, layout shift, trying the interface with extreme data.
- License: MIT, Copyright (c) 2026 Emil Kowalski.

The full MIT license text that applies to the two above:

```text
MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen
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

## Noun Project's earbud and charging case icons

- Source: two icons on [Noun Project](https://thenounproject.com), taken on 2026-12-05:
  - [airpods pro](https://thenounproject.com/icon/airpods-pro-6389827), by [Jerry Cannary](https://thenounproject.com/creator/clashingparadox).
  - [pods pro case](https://thenounproject.com/icon/pods-pro-case-7167894), by [Abbidzart](https://thenounproject.com/creator/abbidzart/).
- Use: the marks in the charge rings on the app's home page, drawn the same way in the design sketch `design/ui-sketch.html`. `src/lib/marks.ts` embeds their outlines, and `src/ui/glyphs.ts` draws them in the rings. The earbud icon shows two earbuds, one at the upper left and one at the lower right: the rings of the left and the right earbud each take one, and a pair shows both. The charging case icon is used whole in the case's ring. The upper-left earbud is also used in three more places: the tray icon when there is no reading to show, the mark in the window's title bar, and the app icon (`assets/mark.svg` and the `assets/icon.png` rendered from it, where it stands in a battery).
- Changes: the outlines were rewritten as absolute coordinates rounded to two decimals, and the credit text at the end of the files was left out. The shapes are unchanged: with the original files from Noun Project they were compared pixel by pixel in a browser and are identical. The title bar's mark takes only the first closed outline of each path (hollows do not fit 12 pixels); the tray icon and the app icon scale it and place it. The battery, the tile and the gradients are the project's own and not part of the two icons.
- License: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); the copyright is the two makers'. The license asks for attribution: the app says it in the "Open-source licences" dialog at the end of its settings page (`src/lib/credits.ts`), and it is recorded below. The full text is kept in [docs/licenses/CC-BY-3.0.txt](docs/licenses/CC-BY-3.0.txt).
- Attribution, in [Noun Project's form](https://help.thenounproject.com/hc/en-us/articles/200509928-How-do-I-give-creators-credit-in-my-work):
  - “airpods pro” icon by Jerry Cannary, from Noun Project, CC BY 3.0.
  - “pods pro case” icon by Abbidzart, from Noun Project, CC BY 3.0.

## Lucide icons

- Source: [lucide-icons/lucide](https://github.com/lucide-icons/lucide). `src/ui/icons.ts` embeds the paths of eleven icons: `house`, `bluetooth`, `settings-2`, `refresh-cw`, `chevron-down`, `check`, `copy`, `arrow-up-right`, `minus`, `square`, `x`, as Lucide writes them, shown in another color inside a 24 by 24 box. `chevron-down`, `check` and `arrow-up-right` come from the Feather project, under MIT, Copyright (c) 2013-present Cole Bemis.
- License: ISC, Copyright (c) 2026 Lucide Icons and Contributors. The upstream license text is kept in [docs/licenses/Lucide-LICENSE](docs/licenses/Lucide-LICENSE).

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

## `docs/design/vercel-design.md`

- Source: <https://vercel.com/design.md> (`vercel-brand-guidelines`, version 2.3.0), fetched on 2026-12-05 and kept in full as it was.
- The copyright is Vercel Inc.'s, and Vercel's own terms apply. EarBuddy has no right to sublicense this document; the copy is here so the design rules and the code can be read together. If Vercel or its rights holders ask, it will be replaced by a summary of the rules with a link to the original.
