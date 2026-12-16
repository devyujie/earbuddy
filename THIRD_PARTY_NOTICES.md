# 第三方内容声明

[English](docs/THIRD_PARTY_NOTICES.en.md) · 中文

EarBuddy 自己的代码以 MIT 许可发布，全文见 [LICENSE](LICENSE)。仓库里还带着下面这些第三方内容，它们保留各自的许可证和版权，不在 EarBuddy 的 MIT 许可范围内。

<!-- overview:start -->
## 一览

| 名称 | 作者 | 许可 | 用途 | 随应用分发 |
| --- | --- | --- | --- | --- |
| [Native Shell](https://nsh.dev/) |  | [Apache-2.0](https://github.com/longbridge/nsh/blob/main/LICENSE-APACHE) | 这个界面的开发和运行框架。 | 是 |
| [Rust](https://www.rust-lang.org/) |  | [MIT or Apache-2.0](https://github.com/rust-lang/rust/blob/master/LICENSE-APACHE) | 读取耳机电量那部分程序用的语言。 | 是 |
| [Inno Setup](https://jrsoftware.org/) |  | [Inno Setup License](https://jrsoftware.org/files/is/license.txt) | 制作 Windows 安装程序的工具。 | 是 |
| [Lucide](https://lucide.dev) |  | [ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE) | 界面里的图标。 | 是 |
| [“airpods pro”](https://thenounproject.com/icon/airpods-pro-6389827) | [Jerry Cannary](https://thenounproject.com/creator/clashingparadox) · [Noun Project](https://thenounproject.com) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 托盘图标里的那副耳机。 | 是 |
| [Tabler Icons](https://tabler.io/icons) |  | [MIT](https://github.com/tabler/tabler-icons/blob/main/LICENSE) | 托盘图标里的数字。 | 是 |
| [cuelume](https://github.com/danielwh2/cuelume) | [Daniel Belyi](https://github.com/danielwh2) | [MIT](https://github.com/longbridge/nsh/blob/main/examples/gallery/sounds/LICENSE) | 提示成功时的那一声。 | 是 |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) |  | MIT | 打磨界面和动效时参照的做法。 | 否 |
| [Vercel design guidelines](https://vercel.com/design.md) |  | © Vercel Inc.，适用 Vercel 自己的条款 | 界面的配色和间距照它来定。 | 否 |
<!-- overview:end -->

## Native Shell（nsh）

- 来源：[longbridge/nsh](https://github.com/longbridge/nsh)，官网 [nsh.dev](https://nsh.dev/)。应用的界面全部用它写成，安装包里带着它的运行时（描画界面、调用系统资源、OTA 更新的那部分）；`ext/earbuddy-native` 依赖它的 `nsh-core`。
- 改动：无，源码和二进制都按上游的原样。
- 许可：Apache-2.0，Copyright 2026 Longbridge。上游许可全文保存在 [docs/licenses/Apache-2.0.txt](docs/licenses/Apache-2.0.txt)。

## Rust

- 来源：[rust-lang/rust](https://github.com/rust-lang/rust)。`ext/earbuddy-native`（读取设备和电量、托盘、更新这一部分）用 Rust 写成，它的标准库被链进编译出来的库文件。
- 改动：无。
- 许可：MIT 或 Apache-2.0，Copyright (c) The Rust Project Contributors。标准库里个别组件适用别的许可，清单见上游仓库的 `COPYRIGHT`。两份许可全文保存在 [docs/licenses/Rust-LICENSE-MIT](docs/licenses/Rust-LICENSE-MIT) 和 [docs/licenses/Apache-2.0.txt](docs/licenses/Apache-2.0.txt)。

## Inno Setup

- 来源：[jrsoftware.org](https://jrsoftware.org/)。每次发版用它把打包结果编译成 Windows 安装程序：安装程序带着它的代码，装好后在应用的文件夹里留下它的卸载程序。
- 改动：无。
- 许可：[Inno Setup License](https://jrsoftware.org/files/is/license.txt)，Copyright (C) 1997-2026 Jordan Russell，Portions Copyright (C) 2000-2026 Martijn Laan。它不要求署名，这里照写。全文保存在 [docs/licenses/InnoSetup-LICENSE](docs/licenses/InnoSetup-LICENSE)。

## `.agents/skills/` 下的十个 skill

- 来源：[emilkowalski/skills](https://github.com/emilkowalski/skills)，用 `npx skills add emilkowalski/skills` 安装，对应的提交哈希记在 [skills-lock.json](skills-lock.json)。
- 清单：`apple-design`、`emil-design-eng`、`animation-vocabulary`、`animation-performance`、`find-animation-opportunities`、`improve-animations`、`remove-animations`、`review-animations`、`fix-layout-shift`、`break-ui`。
- 用途：界面打磨、动效的取舍与评审、布局抖动、用极端数据试界面。
- 许可：MIT，Copyright (c) 2026 Emil Kowalski。

适用的 MIT 许可全文：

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

## Noun Project 的耳机图标

- 来源：[Noun Project](https://thenounproject.com) 上的 [airpods pro](https://thenounproject.com/icon/airpods-pro-6389827)，作者 [Jerry Cannary](https://thenounproject.com/creator/clashingparadox)，取用日期 2026-12-05。
- 用途：应用首页电量圆环里的图形。`src/lib/marks.ts` 内嵌了它的路径，`src/ui/glyphs.ts` 把它画成环里的图形。图标画着两只耳机，左上一只、右下一只：左耳、右耳的环各取一只，一对耳机是两只都画。左上那一只还用在三处：托盘图标在没有读数时的状态图形、窗口标题栏的标记、应用图标（`assets/mark.svg` 和由它渲染的 `assets/icon.png`，它立在一块电池里）。
- 改动：路径改写成绝对坐标，保留两位小数，去掉了文件末尾的署名文字。形状没有改，和 Noun Project 的原文件在浏览器里逐像素比对过，一致。标题栏的标记只取每条路径的第一圈轮廓（12 像素画不下镂空）；托盘图标和应用图标把它缩放、摆在各自的位置上。电池、底板和渐变是项目自己画的，不属于这个图标。
- 许可：[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，版权归作者。这个许可要求署名：应用“关于”页的“开源许可”弹窗里写着（`src/lib/credits.ts`），仓库里也记在下面。全文保存在 [docs/licenses/CC-BY-3.0.txt](docs/licenses/CC-BY-3.0.txt)。
- 署名（照 [Noun Project 的署名格式](https://help.thenounproject.com/hc/en-us/articles/200509928-How-do-I-give-creators-credit-in-my-work)）：
  - “airpods pro” icon by Jerry Cannary, from Noun Project, CC BY 3.0.

## Lucide 图标

- 来源：[lucide-icons/lucide](https://github.com/lucide-icons/lucide)，`src/ui/icons.ts` 里内嵌了十七个图标的路径：`house`、`bluetooth`、`settings-2`、`refresh-cw`、`chevron-down`、`check`、`copy`、`arrow-up-right`、`search`、`info`、`circle-check`、`circle-x`、`loader-circle`、`minus`、`square`、`x`、`triangle-exclamation-point`，路径按 Lucide 的原样，只在 24 × 24 的画布里换颜色显示。其中 `chevron-down`、`check`、`arrow-up-right` 出自 Feather 项目，适用 MIT，Copyright (c) 2013-present Cole Bemis。
- 许可：ISC，Copyright (c) 2026 Lucide Icons and Contributors。上游许可全文保存在 [docs/licenses/Lucide-LICENSE](docs/licenses/Lucide-LICENSE)。

ISC 许可全文：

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

## Tabler Icons 的数字

- 来源：[tabler/tabler-icons](https://github.com/tabler/tabler-icons)，`src/lib/trayIcons.ts` 内嵌了 `number-0-small` 到 `number-9-small` 十个图标的路径：托盘图标把电量写成数字时用它们。
- 改动：路径按 Tabler 的原样（描边宽 2，圆头圆角）；每个数字缩放后并排摆在 16 × 16 的图标里，画的颜色跟随任务栏。
- 许可：MIT，Copyright (c) 2020-2026 Paweł Kuna。上游许可全文保存在 [docs/licenses/Tabler-LICENSE](docs/licenses/Tabler-LICENSE)。

MIT 许可全文：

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

## cuelume 的提示音

- 来源：[cuelume](https://github.com/danielwh2/cuelume)（0.2.8，默认主题），作者 [Daniel Belyi](https://github.com/danielwh2)。文件取自 nsh 仓库示例库的 `examples/gallery/sounds`，是 cuelume 离线渲染出的 WAV。
- 用途：`assets/sounds/success.wav`。`src/ui/toast.tsx` 的提示（toast）报告成功时响一下，其余的提示不出声。目前只有一处用到它：手动检查更新而已是最新版本时的那条提示。
- 改动：没有改动，原文件。
- 许可：MIT，Copyright (c) 2026 Daniel Belyi。上游许可全文保存在 [docs/licenses/cuelume-LICENSE](docs/licenses/cuelume-LICENSE)。

MIT 许可全文：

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

- 来源：<https://vercel.com/design.md>（`vercel-brand-guidelines`，版本 2.3.0），2026-12-05 抓取，全文原样保存。
- 版权归 Vercel Inc.，适用 Vercel 自己的条款。EarBuddy 没有这份文档的再许可授权，仓库里留一份是为了让设计规范和代码放在一起查阅。Vercel 或其权利人提出要求时，会把它换成规则摘要并链接原文。
