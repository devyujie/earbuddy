# 参与贡献

[English](docs/CONTRIBUTING.en.md) · 中文

## 提问题、提需求

[新建一个 issue](https://github.com/devyujie/earbuddy/issues/new/choose)，有两种表单，都是英文的：

- **问题报告**：标题、Windows 版本、EarBuddy 版本、诊断信息、出现了什么问题、期望的行为，这六项必填；补充说明和截图选填。诊断信息在设置页底部的“诊断”一节：点“复制诊断信息”，弹窗说明会复制什么，再点“确认复制”。报告不带设备地址、电脑名、用户名和任何文件；设备名称会保留，不想公开的贴之前删掉。
- **功能建议**：想解决什么问题、期望的效果、截图或草图，这三项必填；考虑过的别的办法和补充选填。

## 怎么参与

仓库有两个长期的分支：`main` 是发布线，已发布的版本都来自它，只接受 pull request，不能直接推送；`dev` 是集成分支，开发的 pull request 都提到这里。

1. Fork 这个仓库，把 `main` 更新到最新：最新的代码在 `main`。
2. 从 `main` 开一个分支：`feat/…`、`fix/…` 或 `docs/…`，一个分支只做一件事。`dev` 上有还没发布、而你的改动要用到的内容时，从 `dev` 开。
3. 改代码，照下面的约定；文档和截图跟着一起改。
4. 在自己机器上确认 `nsh check`、`nsh test` 通过。
5. 发 pull request，**提到 `dev`**，写清改了什么、怎么验证的。CI 会再跑一遍：第三方声明和它的来源一致、类型检查、测试、构建。
6. 维护者审阅后合进 `dev`。`dev` 上的改动攒到一起，复核过了再由维护者合进 `main`、发版；发版不用贡献者操心。

从自己的 fork 开一个基于最新 `main` 的分支：

```sh
git clone https://github.com/<你的账号>/earbuddy.git
cd earbuddy
git remote add upstream https://github.com/devyujie/earbuddy.git
git fetch upstream
git checkout -b feat/<名字> upstream/main
# 改动要用到 dev 上还没发布的内容时，把 upstream/main 换成 upstream/dev
```

提交信息用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：`类型(范围): 标题`，标题用英文，写改了什么。类型从 `feat`、`fix`、`refactor`、`perf`、`docs`、`test`、`chore`、`build`、`ci` 里选。

## 搭环境

- [nsh](https://nsh.dev) 0.9.0：PowerShell 里执行 `$env:NSH_VERSION = 'v0.9.0'; irm https://nsh.dev/install.ps1 | iex`，装完开一个新终端。
- Rust 稳定版，MSVC 工具链：<https://rustup.rs>。
- Visual Studio 2022 生成工具，勾选“使用 C++ 的桌面开发”：<https://visualstudio.microsoft.com/visual-cpp-build-tools/>。
- Git：<https://git-scm.com/download/win>。

```sh
git clone https://github.com/devyujie/earbuddy.git
cd earbuddy
nsh run        # 开发运行：改 TSX 热更新，改 Rust 重新编译
nsh check      # cargo check，再 TypeScript 类型检查
nsh test       # cargo test，再无头运行 TS 测试
nsh build      # 把界面打包成字节码
```

## 文档跟着代码走

改了什么，就把写到它的地方一起改，不让任何一份落后：

- `README.md`，和 `docs/` 里的 `README.en.md`、`README.ja.md`、`README.ko.md`：四份结构一致，一起改。其它语言的文档也都放在 `docs/` 里（`CONTRIBUTING.en.md`、`THIRD_PARTY_NOTICES.en.md`），链接按各自所在的位置写。
- `CHANGELOG.md`：一份文件，每个版本先中文、后英文；还没发布的改动记在 `Unreleased`。
- `CONTRIBUTING.md`：贡献流程变了就改。
- `THIRD_PARTY_NOTICES.json`：仓库用到的第三方内容都在这一份里。新用到别的图标、字体、代码或工具时加一条，`use` 里用界面的四种语言各写一句话说明它是做什么用的，运行 `node scripts/notices.cjs`：应用里“开源许可”弹窗的列表（`src/lib/credits.ts`，名字下面写这一句）和两份 `THIRD_PARTY_NOTICES` 顶部的一览表都由它生成。许可要求署名文字的，再在两份声明的正文里各写一段。CI 核对这些生成物和来源一致。
- `assets/promo/` 里 README 用的图片：界面变了就重拍；`assets/demo/` 里是 README 顶上的操作动图。
- `docs/dev/` 里的开发笔记：做法变了就改。

## 代码约定

- 注释用英文，写为什么。提交信息也用英文。
- 间距用 4 像素刻度。颜色只给有含义的状态，每一种都配一句文字说明。
- 界面文字简体中文、English、日本語、한국어 各一条，占位符各条一样，都在 `src/lib/i18n.ts`（`i18n.test.ts` 核对每条四种语言都全）；取文字用 `s(key)`，只用一次的话用 `t(中, 英, 日, 韩)`，放在渲染或函数里，文字跟着语言切换。
- 需要组件时，先用 nsh 自带的（`nsh`、`nsh/base`、`nsh/base/plot`，用法和样子见[官方示例库](https://nsh.dev/play/gallery/)）；没有的再在 `src/ui/kit.tsx` 里封装。
- `Text`、`View`、`Image` 这些宿主元素只从 `"nsh"` 导入，不从别的模块转手。经别的模块导入时它们被当成普通组件，子节点按嵌套深度成倍重复构建。
- 组件函数只跑一次：信号在用到的地方读（文字、样式、`computed`、`effect` 里），不在函数体开头读；在函数体开头读了的，之后变了也不会重来。
- 成排的内容一律用 `<Each>` 并给 `key`。`.map()` 生成的视图跟着外面的表达式一起重新求值，表达式里读到信号，信号一变就全部拆掉重建。
- 界面上读单项设置用 `chosen.x()`（`src/state/settings.ts`），不读整个 `settings()`：每句文字都跟着语言走，读整个设置对象会让改任何一项都重算全部文字。
- 默认值只在第一次运行时生效，也就是应用发现还没有保存的设置的那一刻：它把默认值写进存储，其中“登录时启动”归 Windows 管，由应用打开。之后的应用更新和热更新不再触发它。设置项有增减时，读到的设置按现在的样子归一：新增的取默认值，删掉的和读不出的值被清掉，然后写回存储（`src/state/settings.ts` 的 `loadSettings` 和 `withSaved`）。卸载重装不清存储，之前的设置照旧生效。
- 弹窗都用 `src/ui/kit.tsx` 的 `Card`（居中的卡片，后面压暗），进度条用它的 `Bar`（`nsh/base` 的 `Progress`）。开源许可、设备详情是现成的例子。
- 只说一声就走、又说在别处不合适的东西用 `src/ui/toast.tsx` 的 `toast()`（窗口右下角的提示，建在 `nsh/base` 的 `ToastManager`、`ToastStack`、`Toast` 上，结构同 nsh 示例库），`<Toaster />` 在窗口里挂一次；不要把它放进某个页面，切页面不该带走它。只有报告成功的提示出声。更新流程只在“手动检查而已是最新版本”时用它：这是唯一一个侧栏的卡和按钮都不为之改变的结果；后台的自动检查不弹任何提示。在会重跑的副作用里调用它时要包一层 `untracked`：它读又写 toast 的内容，跟踪上就会被运行时当成循环掐掉。
- 时间一律按系统时区显示。Windows 按本机时钟登记的时刻（上次连接）在 Rust 读取处由 `local_filetime` 换算成真正的时刻；界面上把时刻写成文字只用 `src/lib/moment.ts` 的 `momentText`（系统的时区、系统的 12 或 24 小时制，或设置里固定的一种；应用的语言），别处不要再拼时间。
- 界面上哪里慢，用 `nsh test <文件> --trace` 看每次提交的操作数和耗时。
- 应用级测试里要换读数、拨时间，照[开发笔记](docs/dev/nsh-gotchas.md#无头测试)的做法：`"Bluetooth.refresh"` 的替身加侧栏的刷新按钮，`clock` 的手动时钟。
- 设置页的每一类是 `src/ui/kit.tsx` 的 `Group`（一张卡片），里面一行放一个 `Row`；一类的第一行给 `first`，上面不画线。加一项时在 `src/ui/settingsIndex.ts` 登记它的名字和关键字，并给那一行 `Row` 传 `setting`，顶部的搜索才找得到它。版本号、检查更新和开源许可不是设置，在「关于」页（`src/ui/About.tsx`）。
- 电量只读耳机上报的：界面直接遍历 `device.batteries`；代表一台设备的那一个电量是它们各只的平均（`levelOf`，在 `src/state/monitor.ts`）。
- 更新和 OTA 的流程在 `src/state/updater.ts`，走一个可替换的 `runtime` 端口，单元测试换掉它。
- 第三方内容只在 `THIRD_PARTY_NOTICES.json` 登记；`src/lib/credits.ts` 是由它生成的，不手改。
- 应用图标由 `scripts/make-icon.cjs` 和 `scripts/render-icon.ps1` 生成：换图标就改脚本，再依序运行。

## 写 nsh 时

- `transitionProperty` 只接受能逐帧变的属性（`opacity`、`transform`、`translate`、`scale`、颜色、`box-shadow`、`clip-path`）。宽度和位置用缩放，或者 `createMotion()` 的通道表示。
- `maskImage` 在 Windows 上不画，`clipPath` 只有 `inset()`。
- 要确定的圆角写在 `style` 的 `borderRadius` 里；同类名的圆角可能被 `nsh/base` 组件自带的类盖过。
- `currentWindow()` 只能在渲染期间调用，事件处理函数里用渲染时存下的窗口引用。
- `platform.version` 在 Windows 上只有 `"10.0"`，内部版本号通过 Rust 模块的 `System.windowsBuild()` 读。
- 更多的坑记在[开发笔记](docs/dev/README.md)。

## 许可

提交进仓库的贡献按 [MIT](LICENSE) 发布。
