# EarBuddy

常驻 Windows 任务栏的蓝牙耳机电量监控。托盘图标显示电量，左键单击打开主界面，右键打开菜单。它读的是 Windows 自己记下的电量，不向耳机发指令，耳机不会被唤醒。

用 [nsh](https://nsh.dev) 写成：界面是 TSX，枚举设备和画托盘图标的是一个 Rust 模块。安装包是一个 exe，按用户安装，不需要管理员权限。MIT 许可，作者 bluedev_。

## 功能

- **托盘图标跟着读数变**。三种样式：百分比、电量条、信号塔。显示哪块电量可以选：最低的、左耳、右耳、充电盒、平均，也可以固定跟随某一台设备。
- **左键开主界面，右键开菜单**。菜单里有首页、设备、设置、当前读数、立即刷新、“开机自动启动”的开关、重启、退出。
- **颜色跟任务栏走**。深色任务栏上图标是白的，浅色上是黑的。电量低于提醒线时变红，可以同时发一条 Windows 通知，充上电或断开后才会在下一次到线时再提醒。
- **状态一眼分得清**。已连接是绿色，电量偏低是黄色，低于提醒线是红色，没有连接是灰色。颜色旁边都写着是什么状态。
- **电量画成圆环**。照 Windows 自己的蓝牙电量面板画：一圈灰色的轨道，电量是有颜色的一段弧，环里是这一块的图形。左耳、右耳各一个环，环里各是耳机图标里的一只；设备上报了充电盒的电量时，旁边多一个环，环里是充电盒。没有读到时，环里只有轨道和淡下来的图形。
- **中文和英文**。设置里选跟随系统、简体中文或 English，整个界面、托盘菜单和通知跟着换。
- **读数有来路**。主窗口写明 Windows 把电量记在哪里、靠什么判断已连接，还能把这台电脑上每台设备的属性复制出来，交给排查的人。
- **三个页面加一块侧栏**。首页是每一块电量的圆环；设备页列出配对过的每台耳机和读取详情；设置页管图标、读取、提醒、语言、外观和启动。侧栏固定不动，底下的卡片显示托盘正在跟随的那台耳机。
- **外观**。跟随系统、浅色、深色三选一。Windows 11 22H2 及以上，侧栏和标题栏是系统的毛玻璃材质；更早的 Windows 上是同样布局的纯色版。

## 它怎么读到电量

Windows 连接蓝牙设备后，把设备上报的电量记在设备属性里（`DEVPKEY_Bluetooth_Battery`，`{1040AD65-…} 2`）。Rust 模块用 SetupAPI 读这些属性。1.0.0 构建上实测，一次读取约 6 毫秒；默认每 5 秒读一次，可以调到 2 至 120 秒。读数没变时界面不重画，托盘图标也不重画。

Windows 对经典蓝牙音频设备不会直接说它已连接。EarBuddy 这样判断：

- 低功耗（BLE）设备：设备节点存在，并且不是“幻影”节点（问题代码 45），算已连接。
- 经典蓝牙音频设备：正在上报电量，或者 Windows 里有它的声音端点（耳机连上后才有），算已连接。
- 经典蓝牙的非音频设备（鼠标、键盘）：Windows 不给出连接状态，界面显示“未知”。

充电盒的电量在设备上报时才显示。设备上报了几块电量，首页就画几个环，文字里也照实列出。EarBuddy 认充电盒靠的是名字：Windows 把设备的电量连同一串名字（Left、Right、Case 之类）记在属性里，名字里有“case”“盒”或“仓”的算充电盒；设备没报它的，界面上就没有它这一块，也没有一个空着的环。“最低的那块”在全部上报的电量里取，所以充电盒比两只耳机都低时，变红和提醒的是它；左耳、右耳和平均值只在耳机之间算。有的设备只上报一块合在一起的电量，那就照实显示这一块；一台设备连接后什么都没上报时，界面上会写明还没有读到。

托盘图标有两种状态图形：没有连接时是一个淡一些的耳机图形；耳机连着但还没有电量时，耳机图形旁多一个空圈。EarBuddy 启动后会在 Windows 的任务栏设置里把自己设为“始终显示”，只改这一次，之后想收进隐藏区可以在系统设置里关掉。

## 技术栈

| 部分 | 用的什么 | 说明 |
| --- | --- | --- |
| 界面 | nsh 0.8.1，TSX | nsh 自带打包器和 TypeScript 检查。Windows 上由 Win32 和 Direct2D 绘制 |
| 原生模块 | Rust，稳定版，MSVC 工具链 | `ext/earbuddy-native`：枚举设备、读电量、画托盘位图、判断任务栏深浅、读 Windows 内部版本号 |
| 无样式控件 | `nsh/base` | 按钮、开关、分段控件、下拉列表的行为、键盘和读屏，外观由项目自己写 |
| 图标 | [Lucide](https://lucide.dev)，[Noun Project](https://thenounproject.com) | 界面的八个图标是 Lucide 的，路径内嵌在 `src/ui/icons.ts`；电量圆环里的耳机和充电盒是 Noun Project 的 `airpods pro`（Jerry Cannary 作）和 `pods pro case`（Abbidzart 作），许可是 CC BY 3.0，在 `src/ui/glyphs.ts`。耳机图标里画着两只，左耳、右耳的环各取一只 |
| 安装包 | `nsh package`，Inno Setup 6 | 按用户安装的 exe |
| 检查与测试 | `nsh check`，`nsh test` | TypeScript 类型检查、`cargo test`、无头运行的 TS 测试 |
| 持续集成 | GitHub Actions | 每次提交跑检查、测试、构建；打 `v` 开头的标签发布 Release |
| 设计稿 | 一个 HTML 文件 | [`design/ui-sketch.html`](design/ui-sketch.html)，浏览器里直接打开 |

## 设计规范与用到的 skill

界面跟着三份规范走，原文和取值都在仓库里。

| 规范 | 管哪一层 | 原文和取值 | 来源与许可 |
| --- | --- | --- | --- |
| Vercel 设计规范 | 内容区：版式、字体、间距、单色配色、表格 | [`docs/design/vercel-design.md`](docs/design/vercel-design.md) | [vercel.com/design.md](https://vercel.com/design.md)，版权归 Vercel |
| 苹果 Liquid Glass，按 Glisse 的实现 | 窗体、侧栏、按钮、分段控件、开关的材质 | [`.agents/skills/glisse`](.agents/skills/glisse/SKILL.md)、[`docs/design/liquid-glass-and-motion.md`](docs/design/liquid-glass-and-motion.md) | [0kzh/glisse](https://github.com/0kzh/glisse)，MIT |
| 动效与界面打磨，Emil Kowalski | 过渡的取舍与评审、动画性能、布局抖动、极端数据 | `.agents/skills/` 下的十个 skill，清单见下表 | [emilkowalski/skills](https://github.com/emilkowalski/skills)，MIT |

Vercel 的规范反对玻璃效果和胶囊按钮。EarBuddy 的处理是把玻璃限制在窗体和控件上，内容区照 Vercel 的规矩：实底、单色、靠排版和间距分层。Windows 10 上的版本没有系统毛玻璃，界面各处是纯色加发丝线，正好是全部按 Vercel 规范的那一版。

`.agents/skills/` 下随仓库分发的十个动效与打磨 skill：

| skill | 用在哪 |
| --- | --- |
| `apple-design` | 苹果的界面与动效做法：弹簧、半透明材质、减少动态效果 |
| `emil-design-eng` | 界面打磨、组件设计、一个动效该不该有 |
| `animation-vocabulary` | 按一句描述查出动效的叫法 |
| `find-animation-opportunities` | 找出该加动效的位置，给出具体数值 |
| `improve-animations` | 审查已有的动效，排优先级 |
| `review-animations` | 按高标准评审动效代码 |
| `remove-animations` | 删掉不该有的动效 |
| `animation-performance` | 让动效留在帧预算里 |
| `fix-layout-shift` | 找出并修掉布局抖动 |
| `break-ui` | 用极端数据试界面：超长的设备名、空列表、零读数 |

克隆仓库之后，`npx skills install` 会按 [`skills-lock.json`](skills-lock.json) 恢复上表的 skill。glisse 没有记在 lockfile 里（安装那天 git clone 连不上，文件是从仓库的压缩包里拷出来的），需要时用 `npx skills add 0kzh/glisse`。

README 和 `docs/` 的中文写法照 [`ra-人话`](https://github.com/Pluviobyte/rnskill) 的规则来。这个 skill 的许可是 CC BY-NC 4.0，所以不随仓库分发，各人装在自己的电脑上：

```sh
npx skills add Pluviobyte/rnskill -g --skill ra-人话
```

定设计时还看过这些资料：

- [motion.dev](https://motion.dev/)：动效的原则和文档。EarBuddy 取的是其中一条，动效只在说明一次变化时出现。
- [Glisse 官网](https://glisse.kelvinzhang.com/) 和 [aiforui.dev/polish](https://aiforui.dev/polish)：Liquid Glass 控件的样子，以及打磨界面用的 skill 清单。
- [Lucide](https://lucide.dev)：界面图标，许可 ISC；[Noun Project](https://thenounproject.com)：电量圆环里的耳机和充电盒，许可 CC BY 3.0，要求署名，应用设置页的最后一行写着。全文见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。图标不自己画，缺图标时先到 [Iconify](https://icon-sets.iconify.design) 找 MIT、ISC 这类许可的现成图标；许可要求署名的也可以用，署名要写进应用和 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- [Ian 讲界面重构的文章](https://x.com/ianneo_ai/status/2128824110746878115)：侧栏放在左边、一个页面一个页面地改的做法。
- [Remotion](https://www.remotion.dev/)：用 React 做视频，宣传视频计划用它来做。

## 环境要求

- Windows 10 1809 及以上，或者 Windows 11，64 位。打包只能在 Windows 上做。
- nsh 0.8.1。在 PowerShell 里执行 `irm https://nsh.dev/install.ps1 | iex`，它装到 `%LOCALAPPDATA%\nsh` 并加进用户的 PATH；装完要开一个新终端。也可以用 Scoop：`scoop install https://github.com/longbridge/nsh/releases/latest/download/nsh.json`。
- Rust 稳定版工具链，MSVC 宿主（开发时用的是 1.100.1）。`earbuddy-native` 是 Rust 写的，运行、检查、打包都要编译它，`cargo` 要在 PATH 里。
- Visual Studio 2022 生成工具，勾选“使用 C++ 的桌面开发”，带上 MSVC 和 Windows SDK。nsh 用它链接带 Rust 模块的应用。
- Inno Setup 6，生成 exe 安装包时需要：`winget install JRSoftware.InnoSetup`。不装它也能得到程序目录和 zip。
- Git。Node.js 只在恢复 skill（`npx skills install`）和做宣传视频时用到，构建和测试不需要。

## 开发

```sh
git clone https://github.com/bluedev_/earbuddy.git
cd earbuddy
nsh run        # 开发运行：改 TSX 热更新，改 Rust 重新编译
nsh check      # 先 cargo check Rust 模块，再做 TypeScript 类型检查
nsh test       # 先跑 Rust 的 cargo test，再无头运行 TS 测试；第一次要先编译测试运行器，要几分钟
nsh build      # 把界面打包成字节码
```

第一次运行会下载 Rust 依赖并编译，要等几分钟，之后就看改动的大小了。

想在浏览器里改设计，直接打开 `design/ui-sketch.html`。顶上那一排能切页面、切五档数据（正常、低电量、不报充电盒、连着但不报电量、没有设备）、切材质、开关动效、切外观；也能用地址栏，例如 `?p=home&s=low&bar=0&glass=0&motion=0&theme=dark`。

## 构建与打包

```sh
nsh package --target windows -o out    # 不写 -o 就输出到 .nsh/out
```

输出目录里有四样：

- `EarBuddy/`：程序目录，里面的 `EarBuddy.exe` 可以直接运行。
- `EarBuddy.zip`：同样内容的一个压缩包。
- `EarBuddy.iss`：Inno Setup 的脚本。
- `EarBuddy-setup.exe`：装了 Inno Setup 6 时才有。

发版用的安装包由脚本生成，文件名带版本号，发布者写进安装器：

```powershell
powershell -File scripts\build-installer.ps1    # 输出到 dist\
```

它先跑 `nsh package`，再给 `.iss` 补上版本号的文件名和发布者，重新编译，最后把两样放进 `dist\`：

- `EarBuddy-Setup-<版本>.exe`：安装包。
- `EarBuddy-<版本>-win-portable.zip`：免安装的压缩包。

安装包按用户安装，带开始菜单的快捷方式，可以直接覆盖安装来升级。安装包没有数字签名，第一次运行时 Windows SmartScreen 会提示“已保护你的电脑”，点“更多信息”再点“仍要运行”。

### 发版

1. 改 `nsh.json` 的 `"version"` 和 `"build"`，在 `CHANGELOG.md` 里写上改动。
2. 提交，打标签 `v<版本>`，推送：`git tag v1.1.0 && git push origin v1.1.0`。
3. [发布流程](.github/workflows/release.yml)会先跑测试，再构建安装包，然后建一个 GitHub Release，把上面两个文件挂上去。标签和 `nsh.json` 的版本号对不上时，流程直接失败。

## 项目结构

```text
earbuddy/
├── App.tsx                   入口：托盘、主窗口、外观
├── nsh.json                  应用配置：名称、版本、窗口、主题颜色
├── src/
│   ├── lib/                  i18n（一条中文配一条英文，语言可以在设置里选）、托盘图标的矢量、仓库地址、图标署名
│   ├── state/                读数、设置、外观、诊断信息
│   └── ui/                   Shell（标题栏、侧栏、换页）、三个页面、电量圆环和耳机、充电盒的图形、基础件、玻璃材质、图标、托盘
├── ext/earbuddy-native/      Rust 模块：枚举设备、读电量、画托盘位图、读系统版本
├── assets/                   应用图标
├── design/                   界面设计稿（HTML，浏览器里直接打开）
├── docs/
│   ├── design/               设计规范的原文，以及 EarBuddy 自己的取值
│   ├── screenshots/          README 里用的截图
│   └── licenses/             第三方许可的原文
├── scripts/                  build-installer.ps1
├── .github/workflows/        CI 和发版流程
└── .agents/skills/           给 Agent 用的 skill，随仓库一起开源
```

## 性能与兼容性

| 状态 | 进程数 | 应用私有内存 | CPU（单核占比） |
| --- | --- | --- | --- |
| 只在托盘运行，还没打开过窗口 | 1 | 16.5 MB | 0.08% |
| 打开过窗口再关掉 | 1 | 64–71 MB | 0–0.05% |
| 窗口停在设备页或设置页 | 1 | 69 MB | 0.08% |

前三行是 1.0.0 构建的实测，机器是一台 Windows 11（内部版本 26300，125% 缩放），采样时屏幕处在锁定状态。界面重做后的结构没有变，下面几条照旧成立：

- 读取由引擎线程上的定时任务完成，不开额外的线程；读数不变时不触发界面。
- 托盘图标只在读数、设置或任务栏主题变化时重画。
- 毛玻璃由系统窗口管理器画在窗口后面，应用里没有任何逐控件的模糊。界面只在换页、改选项、读数变化时动，平时不出帧。
- Windows 把托盘图标当作单色的模板图来画，颜色会丢。EarBuddy 用 nsh 自带的 SVG 渲染器把同一张图按任务栏的缩放比栅格化成位图再交给托盘，改一次画一次。

## 已验证 / 未验证

在一台 Windows 11（内部版本 26300）上用 1.1.0 测过的：

- 首页、设备、设置三个页面的版式，浅色和深色两套，侧栏固定、内容自己滚动。
- 首页的电量圆环，用的是一组临时的示例读数：没有读数时图形淡下来；够用是绿弧，低于提醒线是红弧并写着“低于提醒线”；带充电盒的三个环并排。浅色和深色各看了一遍。
- 圆环里的图形：nsh 的渲染器画的耳机和充电盒，镂空处分得清，左右耳各是图标里的一只。改写后的路径和 Noun Project 的原文件在浏览器里逐像素比对过，一致。
- 界面语言切到 English 立即生效，侧栏、三个页面和底下的卡片一起换，长句子会换行；写进了设置。
- 圆环的弧线从十二点方向顺时针、端点是圆的，充电盒的图形是充电盒图标的盒身加盒盖：`src/ui/*.test.ts` 里按生成的 SVG 字符串核对。
- 外观切到深色立即生效，并且写进了设置；“恢复默认”把它放回跟随系统。
- 托盘样式、界面语言和外观的保存、“恢复默认”（无头测试里逐项核对；语言和外观另在真实窗口里试过）。
- 充电盒的电量只在设备上报时出现：文字、最低值和托盘的“充电盒”选项计入它，左耳、右耳和平均值不算它；选了“充电盒”而设备没报时，托盘是没有读数的状态（无头测试）。
- 设备页的状态一栏用短词，低电量时不再压到电量一栏上（真实窗口里用示例读数看过）。
- 设置页最后一行的图标署名，标题、Noun Project 和许可各是一个链接。
- Windows 11 上的毛玻璃窗体，颜色和圆角。
- `nsh check`、`nsh test` 通过（48 项测试通过，1 项依赖本机硬件的测试跳过）。

1.0.0 在同一台机器上测过、1.1.0 没有重测的：

- 任务栏里三种图标样式和配色，包括红色低电量和三位数的 `100`。
- 全新安装后的第一次启动：5 秒内图标已经在任务栏上，并且是“始终显示”。
- 开机自动启动的开关（写入和删除注册表启动项）、只开一个实例、关掉窗口后继续在托盘工作。
- 通知能发出去。这一条是用一个只存在于测试构建里的调用验证的，安装包里没有它。
- 安装包的静默安装、覆盖安装和卸载。

在另一台 Windows 10 电脑上，1.0.0 的耳机连上之后能读到状态了。

还没有验证的：

- 真实耳机连着时的读数。手上这台机器的耳机没有连着，圆环只用示例读数看过。
- Windows 10 上的纯色版界面。
- 托盘左键开主界面、右键菜单，在打包后的 1.1.0 里；切换语言后托盘菜单跟着换，在真实任务栏上的样子。
- 换页的交叉淡入和侧栏透镜的滑动。测试时屏幕处在锁定状态，窗口不连续出帧，只看到了每一段动画的终点。
- 低电量到线时触发通知的整条链路。手上这台机器的耳机没有在到线附近停留过。
- 1.1.0 的内存和 CPU 占用。
- GitHub Actions 上的第一次运行。
- 多显示器、深色任务栏下的实际观感。

## 参与贡献

提问题和提交代码的约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。读数显示不对时，先在首页或设备页点“复制诊断信息”，把结果贴进 issue。

## 许可证与第三方内容

EarBuddy 自己的代码以 [MIT](LICENSE) 许可发布，作者 bluedev_。

仓库里带着的第三方内容（Lucide 的图标、Noun Project 的耳机和充电盒图标、`.agents/skills/` 下的 skill、`docs/design/vercel-design.md`）保留各自的许可证和版权，逐项列在 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
