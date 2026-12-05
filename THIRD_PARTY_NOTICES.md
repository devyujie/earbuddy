# 第三方内容声明

EarBuddy 自己的代码以 MIT 许可发布，全文见 [LICENSE](LICENSE)。仓库里还带着下面这些第三方内容，它们保留各自的许可证和版权，不在 EarBuddy 的 MIT 许可范围内。

## `.agents/skills/glisse`

- 来源：[0kzh/glisse](https://github.com/0kzh/glisse) 的 `skills/glisse` 目录，取自 2026-12-05 的主分支，文件没有改动，另附上游的许可文件。
- 用途：Liquid Glass 材质和控件的实现规则。EarBuddy 的窗体和控件取值照它来，见 [docs/design/liquid-glass-and-motion.md](docs/design/liquid-glass-and-motion.md)。
- 许可：MIT，Copyright (c) 2026 Kelvin Zhang。全文见 [.agents/skills/glisse/LICENSE](.agents/skills/glisse/LICENSE)。

## `.agents/skills/` 下其余十个 skill

- 来源：[emilkowalski/skills](https://github.com/emilkowalski/skills)，用 `npx skills add emilkowalski/skills` 安装，对应的提交哈希记在 [skills-lock.json](skills-lock.json)。
- 清单：`apple-design`、`emil-design-eng`、`animation-vocabulary`、`animation-performance`、`find-animation-opportunities`、`improve-animations`、`remove-animations`、`review-animations`、`fix-layout-shift`、`break-ui`。
- 用途：界面打磨、动效的取舍与评审、布局抖动、用极端数据试界面。
- 许可：MIT，Copyright (c) 2026 Emil Kowalski。

上面两项适用的 MIT 许可全文：

```text
MIT License

Copyright (c) 2026 Kelvin Zhang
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

## teenyicons 的耳机图标

- 来源：[teenyicons/teenyicons](https://github.com/teenyicons/teenyicons) 的 `airpods`（solid）。`src/ui/glyphs.ts` 里内嵌了它的两个路径，左耳一个、右耳一个；一对耳机是两条都画，单画一只时把画布挪半格让它居中。路径只换颜色显示；和上游 npm 包 `teenyicons@0.4.1` 的 `solid/airpods.svg` 渲染出来逐像素比对，形状一致。
- 用途：首页电量圆环里的标记。
- 许可：MIT，Copyright (c) 2020, Anja van Staden。上游许可全文保存在 [docs/licenses/teenyicons-LICENSE](docs/licenses/teenyicons-LICENSE)。

## Lucide 图标

- 来源：[lucide-icons/lucide](https://github.com/lucide-icons/lucide)，`src/ui/icons.ts` 里内嵌了八个图标的路径：`house`、`bluetooth`、`settings-2`、`refresh-cw`、`chevron-down`、`check`、`copy`、`arrow-up-right`，路径按 Lucide 的原样，只在 24 × 24 的画布里换颜色显示。
- 许可：ISC，Copyright (c) 2026 Lucide Icons and Contributors。其中 `chevron-down`、`check`、`arrow-up-right` 出自 Feather 项目，适用 MIT，Copyright (c) 2013-present Cole Bemis。上游许可全文保存在 [docs/licenses/Lucide-LICENSE](docs/licenses/Lucide-LICENSE)。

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

## `docs/design/vercel-design.md`

- 来源：<https://vercel.com/design.md>（`vercel-brand-guidelines`，版本 2.3.0），2026-12-05 抓取，全文原样保存。
- 版权归 Vercel Inc.，适用 Vercel 自己的条款。EarBuddy 没有这份文档的再许可授权，仓库里留一份是为了让设计规范和代码放在一起查阅。Vercel 或其权利人提出要求时，会把它换成规则摘要并链接原文。

## 文档写法参考的 `ra-人话`

- 不在仓库里。[Pluviobyte/rnskill](https://github.com/Pluviobyte/rnskill) 的 `ra-人话`，作者雪踏乌云，许可 CC BY-NC 4.0。
- README 和 `docs/` 的中文写法照它来。要在自己的电脑上用：

```sh
npx skills add Pluviobyte/rnskill -g --skill ra-人话
```
