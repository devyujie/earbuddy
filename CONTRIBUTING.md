# 参与贡献

[English](CONTRIBUTING.en.md) · 中文

## 报告问题

[提一个 issue](https://github.com/devyujie/earbuddy/issues/new)。读数不对时，到设置页底部的“诊断”一节点“复制诊断信息”，把结果贴进去，不想公开的设备地址划掉；界面问题附一张截图，写上 Windows 版本和任务栏是深是浅。

## 搭环境

- [nsh](https://nsh.dev) 0.8.1：PowerShell 里执行 `$env:NSH_VERSION = 'v0.8.1'; irm https://nsh.dev/install.ps1 | iex`，装完开一个新终端。
- Rust 稳定版，MSVC 工具链：<https://rustup.rs>。
- Visual Studio 2022 生成工具，勾选“使用 C++ 的桌面开发”：<https://visualstudio.microsoft.com/visual-cpp-build-tools/>。
- Git：<https://git-scm.com/download/win>。
- 出安装包要 Inno Setup 6：`winget install JRSoftware.InnoSetup`。

```sh
git clone https://github.com/devyujie/earbuddy.git
cd earbuddy
nsh run        # 开发运行：改 TSX 热更新，改 Rust 重新编译
nsh check      # cargo check，再 TypeScript 类型检查
nsh test       # cargo test，再无头运行 TS 测试
nsh build      # 把界面打包成字节码
```

推送到 main 之前，确认 `nsh check` 和 `nsh test` 通过：CI 只在有 pull request 或手动点的时候运行，发版流程里的测试要跑半小时才到结果。

界面设计稿是 [`design/ui-sketch.html`](design/ui-sketch.html)，浏览器直接打开。打包用 `nsh package --target windows -o out`。

## 提交代码

1. Fork 仓库，从最新的 `main` 开一个分支：`feat/…`、`fix/…` 或 `docs/…`，一个分支只做一件事。
2. 提交信息用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：`类型(范围): 标题`，标题用中文，写改了什么。类型从 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci` 里选。
3. 提 pull request 时写清改了什么、怎么验证的。Rust 侧的行为改动带单元测试；界面文字走 `src/lib/i18n.ts`。
4. 文档一起改：`README`、`CONTRIBUTING`、`CHANGELOG`、`THIRD_PARTY_NOTICES` 各有 `.md` 和 `.en.md`，`README` 另有 `.ja.md` 和 `.ko.md`；界面改动要重拍 `assets/promo/` 下的图片。

## 代码约定

- 注释用英文，写为什么。文档和提交信息用中文。
- 间距用 4 像素刻度。颜色只给有含义的状态，每一种都配一句文字说明。
- 界面文字一条中文配一条英文，占位符两边一样；取文字的调用放在渲染或函数里，文字跟着语言切换。
- 需要组件时，先用 nsh 自带的（`nsh`、`nsh/base`、`nsh/base/plot`，用法和样子见 [官方示例库](https://nsh.dev/play/gallery/)）；没有的再在 `src/ui/kit.tsx` 里封装。
- `Text`、`View`、`Image` 这些宿主元素只从 `"nsh"` 导入，不从别的模块转手。经别的模块导入时它们被当成普通组件，子节点按嵌套深度成倍重复构建。
- 组件函数只跑一次：信号在用到的地方读（文字、样式、`computed`、`effect` 里），不在函数体开头读；成排的内容用 `<Each>`，别在 `.map()` 里创建重组件。
- 界面上哪里慢，用 `nsh test <文件> --trace` 看每次提交的操作数和耗时。
- 设置页加一项时，在 `src/ui/settingsIndex.ts` 登记它的名字和关键字，并给那一行 `Row` 传 `setting`，顶部的搜索才找得到它。
- 电量只读耳机上报的：界面直接遍历 `device.batteries`；“单耳”取各只里最低的，“平均”取平均（`levelOf`、`sourcesOf`，在 `src/state/monitor.ts`）。
- 更新和 OTA 的流程在 `src/state/updater.ts`，走一个可替换的 `runtime` 端口，单元测试换掉它。
- 新增第三方内容时，同步 `src/lib/credits.ts`（应用里“开源许可”弹窗的内容）和两份 `THIRD_PARTY_NOTICES`。
- 应用图标由 `scripts/make-icon.cjs` 和 `scripts/render-icon.ps1` 生成：换图标就改脚本，再依序运行。

## 写 nsh 时

- `transitionProperty` 只接受能逐帧变的属性（`opacity`、`transform`、`translate`、`scale`、颜色、`box-shadow`、`clip-path`）。宽度和位置用缩放，或者 `createMotion()` 的通道表示。
- `maskImage` 在 Windows 上不画，`clipPath` 只有 `inset()`。
- 要确定的圆角写在 `style` 的 `borderRadius` 里；同类名的圆角可能被 `nsh/base` 组件自带的类盖过。
- `currentWindow()` 只能在渲染期间调用，事件处理函数里用渲染时存下的窗口引用。
- `platform.version` 在 Windows 上只有 `"10.0"`，内部版本号通过 Rust 模块的 `System.windowsBuild()` 读。
- 更多的坑记在 [开发笔记](docs/dev/README.md)。

## 发版

发版用的密钥在仓库的 `keys/` 下（`.gitignore` 不收它）：`root` 的公钥写进 `nsh.json` 的 `updater.packages.roots`，`update` 的公钥写进 `updater.publicKey`；对应的三个 secret（`NSH_UPDATE_KEY`、`NSH_RELEASE_KEY`、`NSH_RELEASE_CERT`）给 Actions 签清单和代码包用，用 `gh secret set <名字> < keys/<文件>` 设置。`keys/root.secret` 离线保管，不要提交，也不要放到仓库里。

整个应用发一个新版本：

1. 改 `nsh.json` 的 `version` 和 `build`。`build` 每次发版都要比上一次的大：应用只运行构建号比自己高的代码包。把两份 `CHANGELOG` 里这一版的标题换成版本号和日期。
2. 推送到 `main`，到 Actions 页点 Release 的 “Run workflow”，在 `version` 里填版本号（或推一个 `v<版本>` 标签）：测试通过后构建安装包、签出代码包、写带签名的更新清单，打标签，发布 Release。运行名是 `release: v<版本>`。

只改了界面的代码走 OTA，几分钟就发完：

1. 只改 `build`（`version` 不变），本地 `nsh test` 通过后推送。
2. 到 Actions 页点 OTA 的 “Run workflow”，填上 `version` 和 `build`：`nsh check` 通过后发布代码包和清单，并把当前版本的安装包文件一起带上，Release 的页面照样能下载安装包。标签是 `ota-v<版本>-<构建号>`。

改了 Rust 代码、`nsh.json` 的更新配置或能力的，不能走 OTA，发整个应用。做法和原理见[开发笔记](docs/dev/updater.md)。

发布之后，装着 1.1.0 及以后版本的 EarBuddy 在下次启动时读到它并下载（一直开着的话，每 6 小时查一次）。草稿和预发布不会被读到。

## 许可

提交进仓库的贡献按 [MIT](LICENSE) 发布。
