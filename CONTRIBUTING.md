# 参与贡献

## 提问题

读数显示不对时，先在首页或设备页点“复制诊断信息”，把复制出来的文本贴进 issue。它包含这台电脑上每台蓝牙设备的属性，排查时离不开它。设备地址不想公开可以先划掉。

提界面问题时附一张截图，并写上 Windows 版本、任务栏是深是浅。

## 提交代码

1. 按 [README](README.md#开发) 的“环境要求”和“开发”两节把环境装好，确认 `nsh check` 和 `nsh test` 都通过。
2. 改界面之前先看 `docs/design/` 里的两份规范和 `design/ui-sketch.html` 设计稿，取值以 [liquid-glass-and-motion.md](docs/design/liquid-glass-and-motion.md) 为准。
3. 一个分支只做一件事，分支名写成 `feat/…`、`fix/…`、`docs/…`。
4. 提交信息用 Conventional Commits：第一行是 `类型(范围): 标题`，标题用中文，说清这次改了什么；正文写为什么改。类型从 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci` 里选。
5. 开 pull request，描述里写清改了什么、怎么验证的、还有哪些没有验证。

## 代码约定

- 界面文字走 `src/lib/i18n.ts`，一条中文配一条英文，不要把中文直接写进组件。
- 注释用英文，写“为什么这样做”，不复述代码做了什么。
- 间距用 4 像素的刻度。电量画成圆环，颜色只给有含义的状态：绿是够用，黄是偏低，红是低于提醒线，灰是没有读数，并且配一句文字说明。
- 图标用现成的开源图标，不自己画：界面图标用 [Lucide](https://lucide.dev) 的，路径放在 `src/ui/icons.ts`；电量圆环里的耳机和充电盒是 [Noun Project](https://thenounproject.com) 的两个图标，许可是 CC BY 3.0，在 `src/ui/glyphs.ts`。再加图标时先在 [Iconify](https://icon-sets.iconify.design) 里找 MIT、ISC、Apache 这类许可的。许可要求署名的图标也能用，署名要同时写进应用（设置页的最后一行，`src/lib/credits.ts`）和 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；带“非商业使用”条款的不要用在应用里。
- 充电盒的电量只在设备上报时显示。`device.batteries` 里有一块 `role` 是 `case` 的才有它：界面各处直接遍历 `device.batteries`，“最低的”也在全部上报的电量里取。要在耳机之间比较（左耳、右耳、平均值）时用 `earbuds(device)`（`src/state/monitor.ts`），它滤掉了充电盒；取充电盒那块用 `caseOf(device)`。
- 新加一条界面文字，中文和英文都要有，`{n}` 这类占位符两边要一样（有测试核对）。取文字的调用要放在渲染或函数里，不要在文件顶层算好存起来，否则切换语言后那一处不会跟着变。
- 玻璃只用在窗体和控件上，内容区保持实底。
- Rust 侧的行为改动要带单元测试。`nsh test` 会先跑 Rust 的 `cargo test`，再跑 TS 测试。
- 给 Agent 用的 skill 放在 `.agents/skills/`，用 `npx skills add <仓库>` 安装，装完把用不上的删掉，许可信息记到 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 写 nsh 时要注意的几处

- `transitionProperty` 只接受能逐帧变的属性（`opacity`、`transform`、`translate`、`scale`、颜色）。宽度和位置的变化用 `animateLayout`，或者用 `scale` 代替宽度。
- 要确定的圆角写在 `style` 的 `borderRadius` 里，同类名的圆角类可能被 `nsh/base` 组件自带的类盖过。
- `currentWindow()` 只能在渲染期间调用，事件处理函数里要用渲染时存下的窗口引用。
- `platform.version` 在 Windows 上只有 `"10.0"`，内部版本号通过 Rust 模块的 `System.windowsBuild()` 读。
