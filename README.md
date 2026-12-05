<p align="center">
  <img src="assets/icon.png" width="128" height="128" alt="EarBuddy">
</p>
<h1 align="center">EarBuddy</h1>
<p align="center"><strong>耳机电量，一眼就知道。</strong></p>
<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="#功能">功能</a> ·
  <a href="#截图">截图</a> ·
  <a href="#安装">安装</a> ·
  <a href="#开发">开发</a> ·
  <a href="#构建与打包">构建与打包</a> ·
  <a href="#项目结构">项目结构</a> ·
  <a href="#参与贡献">参与贡献</a>
</p>

常驻 Windows 任务栏的蓝牙耳机电量监控。托盘图标显示电量，左键单击打开主界面，右键打开菜单。读的是 Windows 自己记下的电量，不向耳机发指令。

## 功能

- **托盘图标跟着读数变**。百分比、电量条、信号塔三种样式；显示哪块电量可以选：最低的、左耳、右耳、充电盒、平均，也可以固定跟随某一台设备。图标颜色跟任务栏走，电量低于提醒线时变红，可以同时发一条 Windows 通知。
- **电量画成圆环**。左耳、右耳各一个环，设备上报了充电盒的电量时多一个环。已连接、偏低、低于提醒线、没有连接各有颜色，旁边写着状态。
- **三个页面加一块侧栏**。首页是每一块电量的圆环；设备页列出配对过的耳机和读取详情；设置页管图标、读取、提醒、语言、外观、窗口和启动。
- **窗口按钮**。右上角有最小化、最大化、关闭。关闭按钮做什么可以选：只收起主界面，或者退出程序。
- **中文和英文**。跟随系统或自选，界面、托盘菜单和通知一起换。
- **毛玻璃窗体**。Windows 11 22H2 及以上用系统毛玻璃，更早的 Windows 上是同样布局的纯色版。

## 截图

上排中文，下排英文；前三张浅色，后三张深色。

| <img src="docs/screenshots/home-zh-light.png" alt="首页（浅色）" width="130"> | <img src="docs/screenshots/devices-zh-light.png" alt="设备页（浅色）" width="130"> | <img src="docs/screenshots/settings-zh-light.png" alt="设置页（浅色）" width="130"> | <img src="docs/screenshots/home-zh-dark.png" alt="首页（深色）" width="130"> | <img src="docs/screenshots/devices-zh-dark.png" alt="设备页（深色）" width="130"> | <img src="docs/screenshots/settings-zh-dark.png" alt="设置页（深色）" width="130"> |
| --- | --- | --- | --- | --- | --- |
| <img src="docs/screenshots/home-en-light.png" alt="Home (light)" width="130"> | <img src="docs/screenshots/devices-en-light.png" alt="Devices (light)" width="130"> | <img src="docs/screenshots/settings-en-light.png" alt="Settings (light)" width="130"> | <img src="docs/screenshots/home-en-dark.png" alt="Home (dark)" width="130"> | <img src="docs/screenshots/devices-en-dark.png" alt="Devices (dark)" width="130"> | <img src="docs/screenshots/settings-en-dark.png" alt="Settings (dark)" width="130"> |

## 安装

1. Windows 10 1809 及以上，或 Windows 11，64 位。
2. 在 [Releases](https://github.com/devyujie/earbuddy/releases) 下载 `EarBuddy-Setup-<版本>.exe`，双击安装。按用户安装，不需要管理员权限，覆盖安装即可升级。
3. 安装包没有数字签名，第一次运行时 SmartScreen 会提示“已保护你的电脑”，点“更多信息”再点“仍要运行”。

## 开发

### 环境

- [nsh](https://nsh.dev) 0.8.1：PowerShell 里执行 `$env:NSH_VERSION = 'v0.8.1'; irm https://nsh.dev/install.ps1 | iex`，装完开一个新终端。CI 装的也是这一版。
- Rust 稳定版，MSVC 宿主。
- Visual Studio 2022 生成工具，勾选“使用 C++ 的桌面开发”。
- [Inno Setup 6](https://jrsoftware.org/isinfo.php)，生成安装包时需要。
- Git。

### 命令

```sh
git clone https://github.com/devyujie/earbuddy.git
cd earbuddy
nsh run        # 开发运行：改 TSX 热更新，改 Rust 重新编译
nsh check      # cargo check，再 TypeScript 类型检查
nsh test       # cargo test，再无头运行 TS 测试
nsh build      # 把界面打包成字节码
```

界面设计稿是 [`design/ui-sketch.html`](design/ui-sketch.html)，浏览器直接打开；地址栏参数如 `?p=home&s=low&glass=0&motion=0&theme=dark`。

## 构建与打包

```sh
nsh package --target windows -o out
```

输出程序目录 `EarBuddy/`、压缩包 `EarBuddy.zip`、Inno Setup 脚本 `EarBuddy.iss`。

发版用的安装包：

```powershell
powershell -File scripts\build-installer.ps1    # 输出到 dist\
```

得到 `EarBuddy-Setup-<版本>.exe` 和 `EarBuddy-<版本>-win-portable.zip`。

### 发版

平时的 push 只跑 CI，不发版。推送 `v` 开头的标签才发版，标签是 `v` 加上 `nsh.json` 里的版本，比如 `v1.1.0`。

1. 改 `nsh.json` 的 `"version"`，在 `CHANGELOG.md` 和 `CHANGELOG.en.md` 里写上改动。
2. 提交并推送：`git push origin main`。
3. 等 CI 通过，再打标签推送：`git tag v1.1.0 && git push origin v1.1.0`。
4. [发布流程](.github/workflows/release.yml)跑测试、构建安装包、建 GitHub Release 并挂上两个文件。

## 项目结构

```text
earbuddy/
├── App.tsx                 入口：托盘、主窗口
├── nsh.json                应用配置：名称、版本、窗口、主题颜色
├── src/
│   ├── lib/                文案、托盘图标的矢量、耳机轮廓、许可清单、仓库地址
│   ├── state/              读数、设置、外观
│   └── ui/                 Shell、三个页面、电量圆环、基础件、玻璃材质、图标、弹窗、托盘
├── ext/earbuddy-native/    Rust 模块：枚举设备、读电量、画托盘位图
├── assets/                 应用图标
├── design/                 界面设计稿（HTML）
├── docs/                   设计规范原文、截图、第三方许可原文
├── scripts/                打包脚本、重试脚本、图标生成脚本
├── .github/workflows/      CI 和发版流程
└── .agents/skills/         给 Agent 用的 skill
```

## 参与贡献

提问题和提交代码见 [CONTRIBUTING.md](CONTRIBUTING.md)。读数不对时，在首页或设备页点“复制诊断信息”，把结果贴进 issue。

## 许可证

[MIT](LICENSE)，作者 bluedev_。第三方许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
