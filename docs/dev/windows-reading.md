# Windows 怎么记蓝牙设备的电量和连接

EarBuddy 不向耳机发指令，只读 Windows 自己记下的东西。读一遍是一次被动的枚举，不到一毫秒，不会唤醒设备。

读什么、怎么判断在 [`pnp.rs`](../../ext/earbuddy-native/src/pnp.rs)，键和 Win32 调用在 [`win32.rs`](../../ext/earbuddy-native/src/win32.rs)。这篇说数据在哪，规则各自为了什么。

## 设备节点

一台配对过的设备在系统里有好几个节点：

- 设备自己的节点。Classic 设备是 `BTHENUM\DEV_<地址>\7&…`，LE 设备是 `BTHLEDEVICE\DEV_<地址>\7&…`。地址是不带冒号的十二位十六进制。
- 各项服务的节点，`BTHENUM\{<服务 UUID>}_…\7&…&0&<地址>_C00000000`。UUID 以 `0000110a`、`0000110b` 开头的是音频，`0000110c`、`0000110e`、`0000110f` 是遥控，`0000111e`、`0000111f` 是免提。
- 免提的节点，`BTHHFENUM\…`。很多耳机的电量记在这里。
- 声音端点，`SWD\MMDEVAPI\…`。它不在上面任何一个枚举器下面，要按设备类另外枚举。

一次读取枚举三样：

- `BTHENUM`、`BTHHFENUM`、`BTHLE`、`BTHLEDEVICE` 四个枚举器下此刻在机器上的全部节点。
- 蓝牙设备类（`GUID_DEVCLASS_BLUETOOTH`）下的全部设备，包括关着的。关着的设备也留着节点，带不带问题码看传输方式，见下面“连没连上”。
- 声音端点类（`GUID_DEVCLASS_AUDIOENDPOINT`）下此刻在的端点。

节点属于哪台设备，先看 `DEVPKEY_Bluetooth_DeviceAddress`。节点没有这个键时，从实例 ID 里取：`DEV_` 后面那一段，或者服务、接口节点里 `&<地址>_` 前面那一段。

设备类的 GUID 查 SDK 头文件里的 `devguid.h`，或者读 Windows 自己报的 `DEVPKEY_Device_ClassGuid`，不要凭记忆写。声音端点的 GUID 曾经写错一位，读到的端点数从此是零，所有耳机都显示未连接，而且没有任何报错。

## 键

一个键是一个属性集 GUID 加一个 PID。`DEVPKEY_Device_*`、`DEVPKEY_DeviceContainer_IsConnected` 和 `DEVPKEY_NAME` 在 SDK 的 `devpkey.h` 里，全表由 `tools/devkeys.awk` 生成在 [`devkeys.rs`](../../ext/earbuddy-native/src/devkeys.rs)。`DEVPKEY_Bluetooth_*` 不在那个头文件里。电量相关的另外四个键任何头文件里都没有，是从 Windows 实际写出的属性里找出来的。

| 用途 | 键 | 值 |
| --- | --- | --- |
| 地址 | `{2bd67d8b-8beb-48d5-87e0-6cda3428040a} 1` | 字符串，`AABBCCDDEEFF` |
| 设备类型 | `{2bd67d8b-8beb-48d5-87e0-6cda3428040a} 4` | 整数。major class 是第 8 到 12 位，4 是音视频，5 是外设 |
| 上次连接 | `{2bd67d8b-8beb-48d5-87e0-6cda3428040a} 11` | FILETIME，按本机时钟写的（见下）。有些 Windows 版本哪台设备都不记 |
| 电量 | `{1040ad65-9cbc-4c66-8d10-4dce150acb05} 2` | 字节数组，一块电池一个字节。0 表示设备自己不知道 |
| 电量的名字 | `{1040ad65-9cbc-4c66-8d10-4dce150acb05} 3` | 字符串列表，和电量按位置对应 |
| 免提电量 | `{104ea319-6ee2-4701-bd47-8ddbf425bbe5} 2` | 在 `BTHHFENUM` 节点和 `0000111e` 服务节点上。耳机按对手机的方式报电量时记在这里，设备自己的节点上没有 |
| 免提电量的时间 | `{104ea319-6ee2-4701-bd47-8ddbf425bbe5} 7` | FILETIME，按 UTC 写的，节点最后一次听到设备报电量。连接期间一直在写，断开后留着。直接当 Unix 秒数用 |
| HID 电量 | `{104ea375-3209-4873-8aa4-414a67efe990} 2` | 以设备自己的方式报给 Windows 的电量 |
| 旧版 Windows 的电量 | `{1040ad65-b4c1-4eb5-9a80-ee0a0bf0177b} 2` | `DEVPKEY_Bluetooth_Battery` 的前身 |
| 名字 | `DEVPKEY_NAME` | 配对时设备报的名字，关着的时候也在 |
| 改过的名字 | `DEVPKEY_Device_FriendlyName` | 用户重命名过才有 |
| 整台设备连没连 | `DEVPKEY_DeviceContainer_IsConnected` | Boolean。Windows 不说的系统上这个键不存在 |
| 驱动说没说设备不在 | `DEVPKEY_Device_DevNodeStatus` | 状态位，见下 |
| 问题码 | `DEVPKEY_Device_ProblemCode` | 整数，0 是没有 |
| 节点在不在机器上 | `DEVPKEY_Device_IsPresent` | Boolean |
| 父节点 | `DEVPKEY_Device_Parent` | 实例 ID |
| 属于哪个物理设备 | `DEVPKEY_Device_ContainerId` | GUID。一台耳机的声音、免提、蓝牙几个节点共用一个 |
| 连接开始 | `DEVPKEY_Device_LastArrivalDate` | FILETIME，按 UTC 写的，节点这一次来到机器上的时刻。取的是这台设备自己的声音端点上最早的那个：Classic 音频设备连接建立时端点才出现。服务节点上这个键的时间是开机时间，不用 |
| 驱动的版本、日期、提供者 | `DEVPKEY_Device_DriverVersion`、`DriverDate`、`DriverProvider` | 只进诊断报告 |
| 制造者 | `DEVPKEY_Device_Manufacturer` | 字符串，只进诊断报告 |

完整的 GUID 在 `win32.rs`，那里有一条测试逐位核对头文件。

## 电量

- 四个键按上面的顺序试。同一台设备的几个节点、几个键里都有读数时，取说得出最多块电池的那个；一样多就取排在前的键。
- 1 到 100 才算读数。0 是设备自己不知道，大于 100 不认。
- 名字只在和电量一样多的时候用。名字像充电盒的（带 `case`、“盒”、“仓”）那块不算，EarBuddy 显示的是耳机。
- 只有连着的时候才把读数当真。节点会把最后一次听到的电量留在那里，断开以后还在。

## 连没连上

电量说明不了连接，所以要另外判断。拿到的证据按可靠性排：

- Classic 设备：
  1. `DEVPKEY_DeviceContainer_IsConnected` 说连着，就连着。这是 Windows 对整台设备的说法。
  2. 没有这个键，但它有自己的声音端点，也连着。Classic 音频设备连着的时候有端点，断开就没了。
  3. 驱动说它不在、Windows 说不连、或者节点不在机器上，就没连。
  4. 其余情况算连着：配着对，节点在，驱动没说它不在。Classic 设备可以连着而没有声音端点，比如不带音频的设备。
- LE 设备：节点在机器上、不是 phantom、驱动没说它不在，就算连着。关着的 LE 设备留下一个 phantom 节点，问题码是 45（`CM_PROB_PHANTOM`）。

“驱动说它不在”是 `DEVPKEY_Device_DevNodeStatus` 的 `0x02000000` 位（`DN_DEVICE_DISCONNECTED`）。配过对的 Classic 设备关机后节点还在，它的驱动就在这个位上说设备不在。`0x0180600A` 是连着的，`0x0380600A` 是配着对、关着的。

`DEVPKEY_Device_IsPresent` 不说明连接。关着的设备也留着节点：LE 设备的问题码变 phantom，Classic 设备什么都没有。

一个声音端点属于哪台设备，看两条：端点的父节点是不是这台设备的某个节点；端点的 `DEVPKEY_Device_ContainerId` 和设备的相不相同。

## 其余规则

- 传输方式看节点 ID 的开头：`BTHLEDEVICE` 是 LE，其余是 Classic。
- 是不是音频设备看 major class。没有 `DEVPKEY_Bluetooth_ClassOfDevice` 的也当音频设备。
- 名字依次取 `DEVPKEY_NAME`、`DEVPKEY_Device_FriendlyName`、地址。`DEVPKEY_Device_DeviceDesc` 不是名字，每台设备都是“Bluetooth Device”，分不出两副耳机。
- 上次在线取 `DEVPKEY_Bluetooth_LastConnectedTime` 和免提电量时间两样里晚的那个，两个都没有就是不知道。
- 这两个时间的写法不一样。“上次连接”是按本机时钟写的 FILETIME，不是 UTC：当成 UTC 读会晚一个时区偏移（这台机器在 UTC+8，晚 8 小时），`win32.rs` 的 `local_filetime` 按当前时区把它换算成真正的时刻（含夏令时的两种偏移）。免提电量的时间是按 UTC 写的，不换算。两者都是在这台机器上对着真实连接验证过的：一个刚断开的耳机按本机时钟读出来是“第二天早上”；一个连着并在报电量的耳机，免提时间读出来就是当时。
- 换算完，界面里一律由 JS 按系统时区显示，不再加时差。
- 整台设备连着时才有 `connectedSince`：它自己的声音端点里最早的到达时刻，按 UTC 直接当 Unix 秒数用。断开着就是没有。使用记录拿它推算应用打开之前的那一段（`src/state/usage.ts` 的 `reckoned`）：第一份真读数到来时，从连接开始到此刻算进去，至少 1 分钟才算、最多 12 小时；另存在 `earbuddy.usage.guessed.v1`，并记下已经推算到哪一刻（`covered`），同一次连接里重启应用不重复算。没有这个时间就不推算。

## 排查

- 设置页“诊断”一节的“复制诊断信息”先弹窗说明会复制什么，确认后才复制：每台设备的这些键、值和所在节点，加上应用的版本和设置、Windows 的版本、蓝牙适配器（厂商、驱动版本和日期）。报告是脱敏的：设备按“device 1”“device 2”排，地址换成 `AA:00:00:00:00:NN`，实例 ID 里的地址段也换掉，没有电脑名、用户名和任何文件（`pnp.rs` 的 `diagnose()`）。设备名称保留，不想公开的贴进 issue 前删掉。
- Windows 不让程序列出一个节点有哪些键：问一个全零的键，回答是没有。所以报告只能一个一个键地问，问的范围是 `devpkey.h` 的全部键、四个电量键、以及它们所在属性集的 PID 1 到 64。
- 看某一台设备此刻的状态，用 PowerShell 自带的命令。先列出蓝牙节点拿到实例 ID，再取一个节点上一个键的值。这几条只读，不改任何东西：

  ```powershell
  Get-PnpDevice -Class Bluetooth, BluetoothLE | Format-Table Status, FriendlyName, InstanceId -AutoSize
  Get-PnpDeviceProperty -InstanceId '<实例 ID>' -KeyName '{1040ad65-9cbc-4c66-8d10-4dce150acb05} 2' | Select-Object -ExpandProperty Data
  Get-PnpDevice -Class AudioEndpoint -PresentOnly
  ```

  第三条列出此刻在机器上的声音端点。状态位 `DEVPKEY_Device_DevNodeStatus`、整台设备连没连 `DEVPKEY_DeviceContainer_IsConnected`，也用第二条的形式取。

- Windows 把这些属性记在注册表里：`HKLM\SYSTEM\CurrentControlSet\Enum\<实例 ID>\Properties`，子键按属性集的 GUID 分。普通权限读不了，要用管理员启动的 PowerShell。找一个还没收录的电量键从这里开始：列出来，对着 [`win32.rs`](../../ext/earbuddy-native/src/win32.rs) 里电量所在的几个属性集找没见过的 ID，再用上面的 `Get-PnpDeviceProperty` 向节点要那个键，看它的类型和值。

  ```powershell
  $key = 'HKLM:\SYSTEM\CurrentControlSet\Enum\<实例 ID>\Properties'
  Get-ChildItem -LiteralPath $key | ForEach-Object {
    "set " + $_.PSChildName
    foreach ($name in $_.GetValueNames()) {
      $value = $_.GetValue($name)
      if ($value -is [byte[]]) { $value = (($value | Select-Object -First 20 | ForEach-Object { '{0:x2}' -f $_ }) -join ',') }
      "  $name = $value"
    }
  }
  ```

在某一台机器上读数看着不对时，先对照报告里这几项：设备连没连、连没连是凭什么判断的、电量是从哪个节点的哪个键读到的。
