<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>耳机电量，看一眼就知道</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=release"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="platform: Windows" src="https://img.shields.io/badge/platform-Windows-0078D6?style=flat-square">
    <a href="https://nsh.dev/"><img alt="built with nsh" src="https://img.shields.io/badge/built_with-nsh-F0704A?style=flat-square"></a>
    <a href="https://github.com/devyujie/earbuddy/blob/main/LICENSE"><img alt="license: MIT" src="https://img.shields.io/github/license/devyujie/earbuddy?style=flat-square&amp;label=license"></a>
  </p>
  <!-- /badges -->
  <p>
    <strong>简体中文</strong> ·
    <a href="docs/README.en.md">English</a> ·
    <a href="docs/README.ja.md">日本語</a> ·
    <a href="docs/README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><img src="assets/download-zh.svg" height="56" alt="下载安装包"></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/demo/demo-zh-dark.gif">
  <img alt="EarBuddy 的一段操作动图：首页的耳机音量跟着声音起伏，随后切到设备页和关于页，再回到首页" src="assets/demo/demo-zh.gif">
</picture>

EarBuddy 是一款常驻 Windows 任务栏的蓝牙耳机电量工具，采用原生界面，占用极低。软件直接读取系统已经记录的电量，不主动向耳机发请求，不会额外耗电，也不会打断耳机休眠。

> [!NOTE]
> 安装包暂未购买代码签名。首次运行若弹出 Windows 安全提示“已保护你的电脑”，点击“更多信息”，再点“仍要运行”即可。

## 任务栏图标

- **三种图标样式**：提供百分比、电量条、信号塔三种样式，自动适配任务栏的浅色和深色主题。电量低于提醒线时图标变红，也可同时弹出系统通知提醒充电。
- **自动跟随或固定设备**：默认显示当前已连接且有电量数据的耳机；也可以在设置里固定某一台耳机，该耳机断开时图标会变淡。
- **连接状态即时更新**：已连接但耳机暂未上报电量时显示绿色耳机图标，未连接时显示淡色图标。耳机连上或断开后，图标会立刻切换，无需等待下一次刷新。

## 首页

- **电量圆环**：用圆环直观展示当前耳机电量，多只电池时显示平均电量；连上耳机后，环内的耳机图标还可以拖动玩一下。
- **实时音量参考**：耳机连接且窗口打开时，右侧会实时显示当前播放声音的频谱和估算分贝，超过 80 分贝时变黄提醒音量偏高。该功能只读取系统输出音频，不调用麦克风，窗口收起到托盘后立即停止监听。
- **每日使用热力图**：自动按天累计耳机连接时长，以年度热力图呈现，鼠标移到对应日期即可查看当天使用时长。所有记录只保存在本机，卸载重装也不会丢失。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/home-zh-dark.png">
  <img alt="EarBuddy 首页：左边是电量环，右边是耳机音量，下方是一年的使用记录热力图" src="assets/promo/home-zh.png">
</picture>

## 设备页

集中列出这台电脑配对过的所有蓝牙耳机，逐行展示连接状态、当前电量和上次连接时间，方便排查多台耳机或未上报电量的情况。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/devices-zh-dark.png">
  <img alt="EarBuddy 设备页：这台电脑配对过的耳机、各自的连接状态和上次连接时间" src="assets/promo/devices-zh.png">
</picture>

## 设置页

- **快速搜索设置**：点击顶部搜索框或按 `Ctrl+K`，输入关键词即可直达对应选项。
- **常用偏好随时调**：托盘图标样式、电量刷新间隔、低电量提醒线与系统通知、热力图配色与标签、界面语言、浅色与深色外观、关闭按钮行为以及开机自动启动等，所有修改立即生效并保存在本机。
- **一键复制诊断信息**：遇到电量读取异常时，可在设置页底部复制诊断信息发来排查。复制前会弹窗说明包含的内容，并且会自动隐藏真实蓝牙地址，不包含电脑名、用户名和任何个人文件。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/settings-zh-dark.png">
  <img alt="EarBuddy 设置页：顶部的搜索框，下面是一张张圆角卡片：托盘图标在各档电量下的样子、样式和读取间隔的分段开关" src="assets/promo/settings-zh.png">
</picture>

## 下载与更新

前往 [GitHub Releases](https://github.com/devyujie/earbuddy/releases) 下载：

| 平台 | 安装包 | 系统要求 |
| --- | --- | --- |
| **Windows**（64 位） | 安装版 `EarBuddy-Setup-<版本>.exe`，或免安装压缩包 `EarBuddy-<版本>-win-portable.zip` | Windows 10（1809 及以上）或 Windows 11；毛玻璃窗体效果需要 Windows 11 22H2 及以上，更早系统自动使用纯色界面 |

- 按当前用户安装，不需要管理员权限，后续覆盖安装即可升级。
- 软件启动后会自动在后台静默检查更新，有新版本时自动下载，也可在“关于”页手动点“检查更新”。仅涉及界面调整的小更新会直接在线生效，无需重新安装。
- 检查和下载更新会自动跟随 Windows 系统代理设置，代理不可用时自动切回直连。

## 支持的耳机

只要耳机连接 Windows 后会向系统上报电量，无论传统蓝牙还是低功耗蓝牙耳机均可使用。部分耳机只上报一个总电量，少数耳机需要播放几秒音频后才会开始上报；充电盒电量暂不读取。

界面支持简体中文、英文、日文、韩文四种语言，可以跟随系统或手动切换。

## 反馈与开发文档

- 使用中遇到问题或有功能建议，欢迎前往 [问题反馈页面](https://github.com/devyujie/earbuddy/issues) 留言。
- [贡献指南](CONTRIBUTING.md)：环境搭建、代码规范与提交修改的流程。
- [开发笔记](docs/dev/README.md)：记录系统电量读取机制、开发踩坑与在线更新实现细节。
- [更新日志](CHANGELOG.md)：各版本变更记录（中英双语）。

EarBuddy 基于 [MIT 开源协议](LICENSE) 发布，作者 [0x5E](https://github.com/devyujie)；第三方开源组件及素材署名见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 致谢

EarBuddy 离不开以下开源项目与素材：

- [nsh](https://nsh.dev)：跨平台原生桌面框架与更新支持。
- [Rust](https://www.rust-lang.org)：系统底层蓝牙设备与电量读取。
- [Inno Setup](https://jrsoftware.org/isinfo.php)：Windows 安装包打包工具。
- [GitHub Actions](https://github.com/features/actions)：自动化测试与版本发布。
- [Tabler Icons](https://tabler.io/icons) 与 [Lucide](https://lucide.dev)：界面图标。

耳机图形素材来自 [Noun Project](https://thenounproject.com) 作者 Jerry Cannary。

## 星标曲线

[![星标曲线](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
