# 在真机上验证打包件

无头测试（`nsh test`）看不到窗口、托盘和通知；`checkForUpdate()` 在 `nsh run` 里恒为 null。这几样只能用打包件在真实的 Windows 上验。

顺序是打包、起测试副本、截图和点击、看日志、停掉。下面每一步给出最少要的代码。PowerShell 片段在 Windows PowerShell 5.1 里粘贴就能跑。两件事先知道：

- 每个片段单独起一个 PowerShell。`Add-Type` 编译过的类不能在同一个进程里重定义，改了代码再跑要换个新窗口。
- 把这些步骤串起来的辅助脚本（找一个进程的全部窗口、按页轮换截图、一次投递一串动作）是写这篇时那台机器上的工具，不随仓库分发。

## 先看是不是锁屏

远程开发时工作站常在锁屏状态。锁屏会让一批办法失效，所以验证之前先问一句。前台窗口属于 `LockApp`，就是锁屏：

```powershell
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Fg {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
}
'@
$owner = [uint32]0
[void][Fg]::GetWindowThreadProcessId([Fg]::GetForegroundWindow(), [ref]$owner)
(Get-Process -Id $owner).Name
```

| | 锁屏时 |
| --- | --- |
| 截屏（`CopyFromScreen`） | 只得到锁屏画面。“图标不见了”这类从截屏得出的结论都是错的 |
| 鼠标键盘注入（`SendInput`、`mouse_event`、对任务栏调 UI Automation 的 Invoke） | 不被接收 |
| 打开隐藏图标的弹出面板、对应用窗口截屏 | 不行 |
| 帧率和动画的 CPU | 读数是零。DWM 锁屏时不往外送帧，计时只覆盖空闲时的工作 |
| `PrintWindow`、读 UI Automation 树、读写注册表、给窗口投递消息 | 可以 |
| `nsh run` 的热更新、`cargo`、`nsh check`、`nsh test` | 可以 |
| `nsh package`、Inno Setup 的静默安装和卸载、启动打包出来的 exe | 可以 |

## 独立的数据目录

同一个应用标识的每一份共用同一个 `%APPDATA%\com.earbuddy.app\storage.json`：`nsh run` 的开发进程、装好的应用、同标识的打包件都是。在里面点来点去、切外观切语言，改的是用户自己的设置。无头测试不碰这个文件。

验证打包件时用两样东西把它隔开。

测试副本用另一个应用标识打包，它有自己的 `%APPDATA%\com.earbuddy.app.e2e\`：

```sh
nsh package --target windows --id com.earbuddy.app.e2e -o .nsh/e2e/packages
```

`.nsh\` 在 `.gitignore` 里，打到它下面还避开了 [environment.md](environment.md#终端安全软件短暂占用新文件) 里说的文件占用。

启动时把子进程的 `APPDATA` 和 `LOCALAPPDATA` 指到一个临时目录。应用的日志和设置都写到那里，经 `Application.restart()` 重启出来的新进程也继承。在仓库根目录的 PowerShell 里：

```powershell
$copy = Join-Path $PWD ".nsh\e2e\packages\EarBuddy"
$data = Join-Path $PWD ".nsh\e2e\data\test"
$env:APPDATA = $data; $env:LOCALAPPDATA = $data
Start-Process -FilePath (Join-Path $copy "EarBuddy.exe") -WorkingDirectory $copy -PassThru | Select-Object Id
```

环境变量只改在这个窗口里，只有从它启动的进程受影响。一次只跑一份副本：后面几个片段都取名字叫 `EarBuddy` 的进程。

停掉它，只动这个目录下的进程：

```powershell
$copy = Join-Path $PWD ".nsh\e2e\packages\EarBuddy"
Get-Process EarBuddy | Where-Object { $_.Path -and $_.Path.StartsWith("$copy\", [StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force
```

不要动用户自己的 `%APPDATA%\com.earbuddy.app\storage.json`，验证用独立的 APPDATA。确实要在用户的数据上跑开发进程时，动手前记下这个文件的 md5，跑完再对一遍。

副本的设置在 `<数据目录>\<应用标识>\storage.json`，键是 `earbuddy.settings.v1`，值是一段 JSON 字符串。应用启动时读到它，没写的项用默认值：不出窗口（只在托盘里）、发低电量通知、查更新、显示平均电量。只有存储里还没有设置（第一次运行）时，应用才会自己把“登录时启动”打开，并随即将默认值写进存储；之后的应用更新和热更新不会再触发。要让开发进程每次都从默认值开始，给它一个独立的数据目录并在启动前清空：把 `APPDATA` 和 `LOCALAPPDATA` 指到仓库里一个 git 忽略的文件夹（比如 `.nshdev-data`），先删掉里面的数据再启动。这样预览也不碰你自己的设置。只让副本启动时不打开窗口、不发通知，再把语言和外观钉住：

```sh
node -e "const fs = require('node:fs'), dir = process.argv[1]; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dir + '/storage.json', JSON.stringify({ 'earbuddy.settings.v1': JSON.stringify({ showOnStart: false, lowNotify: false, language: 'en', appearance: 'dark' }) }))" .nsh/e2e/data/test/com.earbuddy.app.e2e
```

`language` 是 `system`、`zh`、`en`、`ja`、`ko` 之一，`appearance` 是 `system`、`light`、`dark` 之一，`hours`（时间的写法）是 `system`、`12`、`24` 之一，其余的键见 [`src/state/settings.ts`](../../src/state/settings.ts)。设置文件在应用启动之前写。

## 截图

```powershell
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Cap {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hwnd, out RECT rect);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowW(string cls, string title);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd, IntPtr hdc, uint flags);
  public static void Grab(IntPtr hwnd, string file) {
    RECT r; GetClientRect(hwnd, out r);
    using (Bitmap bitmap = new Bitmap(r.Right - r.Left, r.Bottom - r.Top)) {
      using (Graphics g = Graphics.FromImage(bitmap)) {
        IntPtr hdc = g.GetHdc();
        PrintWindow(hwnd, hdc, 2);    // 2 is PW_RENDERFULLCONTENT
        g.ReleaseHdc(hdc);
      }
      bitmap.Save(file, ImageFormat.Png);
    }
  }
}
'@ -ReferencedAssemblies System.Drawing
[void][Cap]::SetProcessDpiAwarenessContext([IntPtr](-4))                                   # per-monitor DPI aware, v2: sizes come in the screen's own pixels
$app = Get-Process EarBuddy
[Cap]::Grab($app.MainWindowHandle, (Join-Path $PWD "home.png"))                             # the main window; its handle is 0 while the window is away
[Cap]::Grab([Cap]::FindWindowW("Shell_TrayWnd", $null), (Join-Path $PWD "taskbar.png"))     # the taskbar, with the tray's corner at its right end
```

- `PrintWindow(hwnd, hdc, PW_RENDERFULLCONTENT)`（`PW_RENDERFULLCONTENT` 是 2）返回顶层窗口经 DWM 合成的内容，WebView2 的也在内。被别的窗口盖着、锁屏时都能用，锁屏时这是唯一的截图办法。
- 主窗口的句柄是进程的 `MainWindowHandle`，窗口收在托盘里时是 0。要在窗口收着的时候找托盘所属的那个隐藏窗口，得用 `EnumWindows` 按进程号、类名（`NshWindow`）和“不可见”去找，那是辅助脚本做的事。
- 尺寸和坐标都是屏幕像素。每个进程先 `SetProcessDpiAwarenessContext(-4)`，再取任何坐标；片段里设了。
- 长页面不用滚动：先用 `SetWindowPos` 把窗口的客户区拉高（比如 2300 像素），等半秒，再截。标志给 `SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE`（`0x0002 | 0x0004 | 0x0010`），窗口不会被拉到最前面；宽度用 `GetWindowRect` 减 `GetClientRect` 把边框补上。Windows 会把窗口限制到屏幕高度，超出部分截不到。
- 刚切到一页就截，可能截到空白页。页面第一次挂载要等 `requestAnimationFrame` 才开始淡入，锁屏时 rAF 来得很晚。切走再切回，然后截。

## 点击

DPI 感知单独编一个类，不和投递消息的类放在一起，原因见片段后面。

```powershell
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Dpi { [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value); }
'@
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Post {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hwnd, ref POINT point);
  [DllImport("user32.dll")] public static extern bool PostMessageW(IntPtr hwnd, uint message, IntPtr wparam, IntPtr lparam);
  static IntPtr At(int x, int y) { return (IntPtr)(((y & 0xFFFF) << 16) | (x & 0xFFFF)); }
  // WM_MOUSEMOVE, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEWHEEL, WM_CLOSE, as WinUser.h numbers them.
  public static void Move(IntPtr h, int x, int y) { PostMessageW(h, 0x0200, IntPtr.Zero, At(x, y)); }
  public static void Left(IntPtr h, bool down, int x, int y) { PostMessageW(h, down ? 0x0201u : 0x0202u, down ? (IntPtr)1 : IntPtr.Zero, At(x, y)); }
  public static void Wheel(IntPtr h, int notches, int x, int y) {
    POINT p; p.X = x; p.Y = y; ClientToScreen(h, ref p);    // the wheel names its place in screen pixels
    PostMessageW(h, 0x020A, (IntPtr)((notches * 120) << 16), At(p.X, p.Y));
  }
  public static void Close(IntPtr h) { PostMessageW(h, 0x0010, IntPtr.Zero, IntPtr.Zero); }
}
'@
[void][Dpi]::SetProcessDpiAwarenessContext([IntPtr](-4))     # per-monitor DPI aware, v2, before any coordinate
$h = (Get-Process EarBuddy).MainWindowHandle
$s = [Post]::GetDpiForWindow($h) / 96.0                    # 96 dpi is one pixel per point
$x = [int](77 * $s); $y = [int](112 * $s)                  # the sidebar's Devices entry: a layout point times the scale
[Post]::Move($h, $x, $y); Start-Sleep -Milliseconds 40
[Post]::Left($h, $true, $x, $y); Start-Sleep -Milliseconds 70
[Post]::Left($h, $false, $x, $y)
[Post]::Wheel($h, -10, [int](520 * $s), [int](330 * $s))   # negative notches scroll down
```

- 终端安全软件可能不让这段编译：`Add-Type` 报对 `%TEMP%` 下某个 `.dll` 拒绝访问，重试也没用。开发机上，`SetProcessDpiAwarenessContext`、`GetDpiForWindow` 和 `PostMessageW` 同在一个类里就被拒，去掉其中任意一个都能编译。所以片段把 DPI 那个调用单独放在 `Dpi` 类里。
- 一次点击是 `WM_MOUSEMOVE`，隔一小会儿 `WM_LBUTTONDOWN`（`wParam` 带键的状态，左键是 `MK_LBUTTON = 1`），再 `WM_LBUTTONUP`。JSX 的 `onPress` 会执行，鼠标本身不动，锁屏时也能用。右键照此换消息号：`WM_RBUTTONDOWN = 0x0204`、`WM_RBUTTONUP = 0x0205`，按下时 `wParam` 是 `MK_RBUTTON = 2`。
- `lParam` 是客户区像素，等于布局的点数乘窗口的缩放。缩放从窗口自己的 DPI 读（`GetDpiForWindow` 除以 96），不写死。点数从布局里取，不凭截图估。
- `WM_MOUSEWHEEL` 的 `wParam` 是格数乘 `WHEEL_DELTA`（120）再左移 16 位，`lParam` 是屏幕坐标，所以先 `ClientToScreen`。一次向上滚几千像素会让那一页的滚轮失灵，一次 2200 px 左右，或者重启进程。
- `WM_CLOSE`（`0x0010`）等于按一次关闭。
- 应用自己画的标题栏按钮用非客户区消息按：`WM_NCMOUSEMOVE`、`WM_NCLBUTTONDOWN`、`WM_NCLBUTTONUP`（`0x00A0`、`0x00A1`、`0x00A2`），`wParam` 是命中码，最小化 `HTMINBUTTON = 8`、最大化 `HTMAXBUTTON = 9`、关闭 `HTCLOSE = 20`，`lParam` 是屏幕坐标。最小化、最大化、还原、关闭也可以发系统命令 `WM_SYSCOMMAND`（`0x0112`），`wParam` 是 `SC_MINIMIZE = 0xF020`、`SC_MAXIMIZE = 0xF030`、`SC_RESTORE = 0xF120`、`SC_CLOSE = 0xF060`。
- 重挂载之后旧的句柄就失效了，热更新也会换句柄。每次点击之前重新取句柄，发给旧句柄的消息没有任何效果，也不报错。
- 重渲染之后紧接着发的点击可能被吞掉。看一下发了之后发生了什么，再发一次。

## 托盘

Windows 11 的托盘在 UI Automation 里是 `Shell_TrayWnd` 下面的 `Taskbar.TaskbarFrameAutomationPeer`，再下面是 `SystemTray.NormalButton`（AutomationId 是 `NotifyItemIcon`），名字就是各自的提示文字。PowerShell 加载 `UIAutomationClient` 和 `UIAutomationTypes` 两个程序集，就能用 `System.Windows.Automation.AutomationElement` 把这棵树读出来。某个按钮在里面，说明图标在任务栏上；不在，说明在隐藏区，或者没有注册。锁屏时读得到，锁屏时打不开的只是隐藏图标的弹出面板。

Explorer 给程序记的那条在注册表里，看它用：

```powershell
Get-ChildItem 'HKCU:\Control Panel\NotifyIconSettings' | Get-ItemProperty | Where-Object { $_.ExecutablePath -like '*EarBuddy*' } | Select-Object ExecutablePath, IsPromoted, InitialTooltip
```

`IsPromoted` 是 1，图标就在任务栏上。这条记录什么时候写、删了有什么代价，见 [nsh-gotchas.md](nsh-gotchas.md#托盘图标)。

## 通知

锁屏时看不到 toast。凭据是注册表里出现 `HKCU\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\<应用标识>`，加上 `Notifications.show()` 返回 `true`。

## 一次完整的验证

1. 打测试副本（上面的 `nsh package`）。
2. 写好设置，带独立的数据目录启动。起之前可以先记下用户正在看的前台窗口（锁屏片段里的 `GetForegroundWindow()`），副本的窗口出来以后用 `SetForegroundWindow` 把注意力还回去。
3. 截图、点击，按 [nsh-gotchas.md](nsh-gotchas.md#给窗口投递消息) 里的点位。
4. 看日志。应用自己的日志在 `<数据目录>\<应用标识>\logs\app.log`，`console.warn` 都落在那里，查更新失败的原因是其中一行 `update: not checked Error: …`。应用有没有崩看事件日志：

   ```powershell
   Get-WinEvent -FilterHashtable @{ LogName = 'Application'; StartTime = (Get-Date).AddMinutes(-30) } | Where-Object { $_.Message -match 'EarBuddy' -and $_.Level -le 2 } | Format-List TimeCreated, ProviderName, Id, Message
   ```

5. 停掉副本（上面的 `Stop-Process`）。

README 的截图也这样拍：设置里钉住 `language` 和 `appearance`，用独立的测试副本截。

## 测试留下的东西

- 副本和它的数据都在 `.nsh\e2e\` 下，整个目录删掉即可。
- Explorer 给每个运行过的 exe 路径记一条托盘记录（`HKCU\Control Panel\NotifyIconSettings`），测试副本的也在。删不删见 [nsh-gotchas.md](nsh-gotchas.md#托盘图标) 里说的代价。
- 通知的注册留了 `AppUserModelId\<测试标识>` 和它指向的 CLSID 两个键。
