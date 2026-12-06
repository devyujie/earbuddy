# 参与贡献

[English](CONTRIBUTING.en.md) · 中文

## 报告问题

[提一个 issue](https://github.com/devyujie/earbuddy/issues/new)。读数不对时，在首页或设备页点“复制诊断信息”，把结果贴进去，不想公开的设备地址划掉；界面问题附一张截图，写上 Windows 版本和任务栏是深是浅。

## 搭环境

照 [README](README.md#开发) 装好，确认 `nsh check` 和 `nsh test` 通过。

## 提交代码

1. Fork 仓库，从最新的 `main` 开一个分支：`feat/…`、`fix/…` 或 `docs/…`，一个分支只做一件事。
2. 提交信息用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：`类型(范围): 标题`，标题用中文，写改了什么。类型从 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci` 里选。
3. 提 pull request 时写清改了什么、怎么验证的。Rust 侧的行为改动带单元测试；界面文字走 `src/lib/i18n.ts`。
4. 文档中英两份一起改：`README`、`CONTRIBUTING`、`CHANGELOG`、`THIRD_PARTY_NOTICES` 各有 `.md` 和 `.en.md`。

## 代码约定

- 注释用英文，写为什么。
- 间距用 4 像素刻度。颜色只给有含义的状态，每一种都配一句文字说明。
- 界面文字一条中文配一条英文，占位符两边一样；取文字的调用放在渲染或函数里，文字跟着语言切换。
- 充电盒的电量只在设备上报时显示：遍历 `device.batteries`；只在耳机之间比较用 `earbuds(device)`，取充电盒用 `caseOf(device)`。
- 玻璃只用在窗体和控件上，内容区保持实底。界面改动先改设计稿 `design/ui-sketch.html`。
- 新增第三方内容时，同步 `src/lib/credits.ts`（应用里“开源许可”弹窗的内容）和两份 `THIRD_PARTY_NOTICES`。
- 应用图标由 `scripts/make-icon.cjs` 和 `scripts/render-icon.ps1` 生成：换图标就改脚本，再依序运行。
- 在线更新由 `src/lib/features.ts` 的 `UPDATES` 说了算：改成 `false`，设置页的“更新”一节和侧栏的提示都不再出现，应用也不再查，测它的用例自动跳过。发版流程照跑；要连 Release 里的更新包也不出，再去掉 `nsh.json` 的 `updater`。
- `.agents/skills/` 下新增 skill 时，许可信息记进 `THIRD_PARTY_NOTICES`。

## 写 nsh 时

- `transitionProperty` 只接受能逐帧变的属性（`opacity`、`transform`、`translate`、`scale`、颜色、`box-shadow`、`clip-path`）。宽度和位置用缩放，或者 `createMotion()` 的通道表示。
- `maskImage` 在 Windows 上不画，`clipPath` 只有 `inset()`。
- 要确定的圆角写在 `style` 的 `borderRadius` 里；同类名的圆角可能被 `nsh/base` 组件自带的类盖过。
- `currentWindow()` 只能在渲染期间调用，事件处理函数里用渲染时存下的窗口引用。
- `platform.version` 在 Windows 上只有 `"10.0"`，内部版本号通过 Rust 模块的 `System.windowsBuild()` 读。

## 发版

1. 改 `nsh.json` 的 `version`，把 `CHANGELOG.md` 和 `CHANGELOG.en.md` 里这一版的标题换成版本号和日期。
2. 在 Actions 页点 Release 的 “Run workflow”（或推一个 `v<版本>` 标签）：测试通过后构建安装包，打标签，发布 Release。Release 里除了安装包和免安装 zip，还有应用自己更新用的更新包、`latest.json` 和中文更新说明，都由工作流生成。
3. 发布之后，装着 1.1.0 及以后版本的 EarBuddy 在下次启动时读到它并下载（一直开着的话，每 6 小时查一次）。草稿和预发布不会被读到；1.0.0 没有更新器，要手动装一次新安装包。

## 许可

提交进仓库的贡献按 [MIT](LICENSE) 发布。
