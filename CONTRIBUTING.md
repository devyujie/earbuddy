# 参与贡献

[English](CONTRIBUTING.en.md) · 中文

## 提问题

- 读数不对：在首页或设备页点“复制诊断信息”，把结果贴进 issue。设备地址不想公开可以先划掉。
- 界面问题：附一张截图，写上 Windows 版本和任务栏是深是浅。

## 提交代码

1. 按 [README](README.md#开发) 装好环境，确认 `nsh check` 和 `nsh test` 通过。
2. 改界面先改设计稿 `design/ui-sketch.html`，取值以 [docs/design/liquid-glass-and-motion.md](docs/design/liquid-glass-and-motion.md) 为准。
3. 一个分支只做一件事，分支名写成 `feat/…`、`fix/…`、`docs/…`。
4. 提交信息用 Conventional Commits：第一行是 `类型(范围): 标题`，标题用中文，说清改了什么；正文写为什么改。类型从 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci` 里选。
5. pull request 里写清改了什么、怎么验证的。
6. 文档中英两份同步改：`README.md` / `README.en.md`、`CONTRIBUTING.md` / `CONTRIBUTING.en.md`、`CHANGELOG.md` / `CHANGELOG.en.md`、`THIRD_PARTY_NOTICES.md` / `THIRD_PARTY_NOTICES.en.md`。

## 代码约定

- 界面文字走 `src/lib/i18n.ts`，一条中文配一条英文，`{n}` 这类占位符两边要一样。取文字的调用放在渲染或函数里，切换语言后才跟着变。
- 注释用英文，写“为什么这样做”。
- 间距用 4 像素的刻度。颜色只给有含义的状态，并配一句文字说明。
- 充电盒的电量只在设备上报时显示：界面各处遍历 `device.batteries`；只在耳机之间比较用 `earbuds(device)`，取充电盒用 `caseOf(device)`。
- 玻璃只用在窗体和控件上，内容区保持实底。
- 新增第三方内容时，同步更新 `src/lib/credits.ts`（应用里“开源许可”弹窗的内容）和两份 `THIRD_PARTY_NOTICES`。
- 应用图标由 `scripts/make-icon.cjs` 和 `scripts/render-icon.ps1` 生成，换样子改脚本再依次运行。
- Rust 侧的行为改动带单元测试。
- `.agents/skills/` 下新增 skill 时，许可信息记进 `THIRD_PARTY_NOTICES`。

## 写 nsh 时要注意的几处

- `transitionProperty` 只接受能逐帧变的属性（`opacity`、`transform`、`translate`、`scale`、颜色）。宽度和位置的变化用 `animateLayout`，或者用 `scale` 代替宽度。
- 要确定的圆角写在 `style` 的 `borderRadius` 里，同类名的圆角类可能被 `nsh/base` 组件自带的类盖过。
- `currentWindow()` 只能在渲染期间调用，事件处理函数里用渲染时存下的窗口引用。
- `platform.version` 在 Windows 上只有 `"10.0"`，内部版本号通过 Rust 模块的 `System.windowsBuild()` 读。
