# 开发笔记

开发时踩出来的事实，按主题记。一条一个事实，写清楚为什么。

- [windows-reading.md](windows-reading.md)：Windows 把蓝牙设备的电量和连接状态记在哪里，EarBuddy 据此怎么判断。
- [nsh-gotchas.md](nsh-gotchas.md)：nsh 里踩过的坑（0.8.1 上记的，2026-12-10 升到 0.9.0）：窗口、托盘、通知、渲染、无头测试。
- [verify-on-device.md](verify-on-device.md)：在真机上验证打包件，包括工作站锁屏的时候。
- [updater.md](updater.md)：应用内更新和 OTA 怎么做，每个选择的原因，本地端到端怎么跑。
- [environment.md](environment.md)：开发环境和 CI 里会卡住人的几件事，以及处理办法。

搭环境和提交代码见 [CONTRIBUTING](../../CONTRIBUTING.md)。

写这些笔记时用到的辅助脚本（截图、给窗口投递消息、盯文件占用、调 GitHub API）是写笔记那台机器上的工具，不随仓库分发。用到它们的地方，笔记写的是做法和关键代码；长的只说它做什么。
