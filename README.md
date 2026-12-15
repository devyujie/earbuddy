<div align="center">
  <img src="assets/icon.png" width="92" height="92" alt="EarBuddy">
  <h1>EarBuddy</h1>
  <p><strong>耳机电量，一眼就知道。</strong></p>
  <!-- badges -->
  <p>
    <a href="https://github.com/devyujie/earbuddy/stargazers"><img alt="星标" src="https://img.shields.io/github/stars/devyujie/earbuddy?style=flat-square&amp;label=%E6%98%9F%E6%A0%87"></a>
    <a href="https://github.com/devyujie/earbuddy/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/v/release/devyujie/earbuddy?style=flat-square&amp;sort=semver&amp;filter=%21ota-*&amp;label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC"></a>
    <a href="https://github.com/devyujie/earbuddy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/devyujie/earbuddy/ci.yml?branch=main&amp;style=flat-square&amp;label=CI"></a>
    <img alt="平台: Windows 10 / 11" src="https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-Windows%2010%20%2F%2011-0078D6?style=flat-square">
  </p>
  <!-- /badges -->
  <p>
    <strong>简体中文</strong> ·
    <a href="README.en.md">English</a> ·
    <a href="README.ja.md">日本語</a> ·
    <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/devyujie/earbuddy/releases"><strong>下载安装包</strong></a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/home-zh-dark.png">
  <img alt="EarBuddy 首页：左边是电量环，右边是耳机音量，下方是一年的使用记录热力图" src="assets/promo/home-zh.png">
</picture>

EarBuddy 是一款常驻 Windows 任务栏的蓝牙耳机电量监控，用 [nsh](https://nsh.dev) 写成，不用 Electron。它读的是 Windows 自己记下的电量，不向耳机发指令，耳机休眠时也不去打扰它。

> 安装包没有数字签名。第一次运行时 SmartScreen 会提示“已保护你的电脑”，点“更多信息”，再点“仍要运行”。

## 托盘里的一眼

- **图标跟着读数变。** 百分比、电量条、信号塔三种样式，颜色跟随任务栏的深浅。电量低于提醒线时变红，可以同时发一条 Windows 通知。
- **跟着哪台设备，你来定。** 默认是当前连着、会上报电量那一台；也可以固定一台，它没连着时图标变淡。
- **连着但没读数，一眼能看出来。** 这时图标是一只绿色的耳机；没连着时是淡色的。耳机连上或断开，图标当场跟着变，不用等下一次读取。

## 首页：电量环、耳机音量和使用记录

- **电量画成环。** 一副耳机一个环，环里是两只耳机，取两只耳机的平均电量，摆在页面正中。窗口打开或者回到首页时，环从 0 转到当前电量；电量变了，弧平滑地转过去。
- **连上耳机，右边多出音量。** 环滑到左边，右边是正在播放的声音：按频率分成 24 段，一根竖条一段，低音在左、高音在右，鼓点和镲各动各的；柱顶有一道峰值帽，停在刚跳到过的高度，再慢慢落下。竖条和电量环一样高。调音量、按静音时整排一起变，整体超过 80 分贝那条灰线时一起变黄，字从“正常”变成“偏高”。窗口开着、耳机连着时才读。分贝是估算的：电脑没有耳朵，它按系统音量和正在播放的声音强弱推算，和耳机自己的灵敏度有关。读的是系统混好、正要送给耳机的那一路声音，不碰麦克风；窗口回到托盘时，什么都不读。
- **耳机连着的时候，环里的耳机可以拖。** 往任意方向拖出去，松手后带一点弹性回到中间。鼠标移上去指针变手形，按住变四向箭头，松手变回。拖出去的耳机浮在整个窗口的最上层，不会被页面的边缘、侧栏或标题栏裁掉。
- **用了多久，都有记录。** 耳机连着电脑的时长按天累加：连着时每满一分钟，今天的时间和格子就更新；断开时当场结算；过了零点换到新的一天。首页下方的热力图按年看，每周一列格子，气泡跟着指针，写着所指的那天用了多久。
- **记录只存在本机。** 和设置一起放在应用的数据目录里，卸载重装也还在。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/devices-zh-dark.png">
  <img alt="EarBuddy 设备页：这台电脑配对过的耳机、各自的连接状态和上次连接时间" src="assets/promo/devices-zh.png">
</picture>

## 设备页

- **每台耳机的状态在一行里。** 连没连着、电量多少（没读到时是“-”）、上次什么时候连的（按系统时区，日期和时间在同一行里）。鼠标停在一行上，这一行有淡淡的底色。
- **一台都没有时只说一句。** 设备页正中一行“暂无连接设备”；首页只留一句说明和「重新扫描」。

## 设置页

- **找不到哪一项，搜一下。** 点顶部的搜索框或按 `Ctrl+K`，输入名字，回车就跳到那一行并高亮。
- **一类一张卡片。** 托盘图标、读取、低电量提醒、语言与外观……每一类是一张圆角卡片，标题在卡片上面，卡片里一行是一项，行与行之间是一条不顶到边的细线。哪一项属于哪一类，一眼看清。
- **热力图随你调。** 五种主题色（默认的绿、蓝、橙、紫、红），照样子选；周标签、月份标签和颜色指示器各自可以关掉。
- **其余的都在这里。** 托盘样式、读数的间隔、提醒线、时间格式、关闭按钮的作用、开机自启（默认开启）、启动时检查更新。每一项改了立即生效，并保存在本机；恢复默认前会先确认。
- **读数不对时，复制诊断信息。** 先弹窗说明会复制什么：软件版本、设置、系统版本、蓝牙适配器和每台设备的读数；设备地址换成占位值，不带电脑名、用户名和任何文件。确认后再复制，贴进 issue 就行。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/settings-zh-dark.png">
  <img alt="EarBuddy 设置页：顶部的搜索框，下面是一张张圆角卡片：托盘图标在各档电量下的样子、样式和读取间隔的分段开关" src="assets/promo/settings-zh.png">
</picture>

## 关于页

- **是什么，一眼看完。** 页面中间是应用的图标、名字和“耳机电量，一眼就知道。”，跟着界面语言走；下面是版本号。
- **想自己查更新，点这里。** “检查更新”按一下：已是最新版本时，窗口右下角弹一条带轻响的提示，一会儿自己消失；有新版本时左下角会出现一张卡片，带着下载进度，下完按钮变成“重新启动”；检查失败时卡片说明原因，按钮变成“重试”。查的时候按钮显示“正在检查”，不受理连点。
- **代码在 GitHub。** “GitHub 仓库”打开项目主页；“开源许可”列出用到的开源库和它们的许可证，每一项下面一句话说明它是做什么用的。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/promo/about-zh-dark.png">
  <img alt="EarBuddy 关于页：页面中间是应用图标、名字、一句话介绍和版本号，下面是检查更新按钮，以及仓库和开源许可两个链接" src="assets/promo/about-zh.png">
</picture>

## 自己更新

- **启动时查一次，之后每 3 小时查一次。** 有新版本就在后台下载，侧栏底部从一开始就显示进度条。下载完，窗口关着就自己重启换上，开着就等你点“重新启动”。想自己查，去“关于”页点“检查更新”。
- **后台的自动检查不打扰。** 不管窗口开没开，它都不显示文字、不弹提示；有新版本时才在侧栏底部出现卡片。
- **只改了界面的版本走 OTA。** 新代码打成一个几百 KB 的签名包，下次启动直接运行它，不用重装；新包启动失败时，应用自动回到上一个版本。
- **更新优先走代理，连不上就直连。** Windows 设了代理，就先经代理去 GitHub 下载；代理没有应答，就改成直连。

## 下载

前往 [GitHub Releases](https://github.com/devyujie/earbuddy/releases)：

| 平台 | 安装包 | 要求 |
| --- | --- | --- |
| **Windows**（x64） | `EarBuddy-Setup-<版本>.exe`，或免安装的 `EarBuddy-<版本>-win-portable.zip` | Windows 10（1809）或 Windows 11；毛玻璃窗体要 Windows 11 22H2 及以上，更早的系统上是同样布局的纯色版 |

> 按用户安装，不需要管理员权限，覆盖安装即可升级；1.1.0 及以后的版本会自己更新。

## 支持的耳机

会上报电量的蓝牙耳机都行，经典蓝牙和低功耗蓝牙都可以。电量由 Windows 记下，EarBuddy 只读不问。有的耳机只报一个电量，有的要连上并播放几秒声音后才报；充电盒的电量不读。

界面语言是简体中文、English、日本語、한국어，可以跟随系统或自选。

## 文档与参与

- [CONTRIBUTING.md](CONTRIBUTING.md)：提问题、fork 和发 pull request、搭环境、写代码的约定。
- [docs/dev/](docs/dev/README.md)：开发笔记，Windows 怎么记电量和连接、nsh 的坑、更新和 OTA 的做法。
- [CHANGELOG.md](CHANGELOG.md)：每个版本改了什么，先中文、后英文。

## 反馈

欢迎通过 [Issues](https://github.com/devyujie/earbuddy/issues) 提交 Bug 与建议。

EarBuddy 以 [MIT](LICENSE) 发布，作者 [0x5E](https://github.com/devyujie)；用到的第三方内容见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 致谢

EarBuddy 站在这些项目的肩膀上：

- [nsh](https://nsh.dev)：界面、系统资源和更新机制；一份 TypeScript，编译成原生代码，不用 Electron。
- [Rust](https://www.rust-lang.org)：读 Windows 记下的设备和电量，对接系统。
- [Inno Setup](https://jrsoftware.org/isinfo.php)：安装包。
- [GitHub Actions](https://github.com/features/actions)：每次提交的检查、发版和 OTA。
- [Tabler Icons](https://tabler.io/icons) 和 [Lucide](https://lucide.dev)：界面图标。

界面的耳机图形来自 [Noun Project](https://thenounproject.com) 上 Jerry Cannary 的作品。

## 星标曲线

[![星标曲线](https://api.star-history.com/svg?repos=devyujie/earbuddy&type=Date)](https://www.star-history.com/#devyujie/earbuddy&Date)
