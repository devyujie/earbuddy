# nsh 的坑

在 EarBuddy 里踩过、对着 nsh 的源码、类型声明和文档站确认过的行为。2026-12-10 从 0.8.1 升到 0.9.0。每条后面括号里写了出处和是在哪个版本上确认的；没写的早先在 0.8.1 上确认，没有逐条在新版本上重测，升级 nsh 时把它们再对一遍。查 API 看文档站（每页网址后加 `.md` 就是 Markdown）和仓库里生成的 `.nsh/types/nsh/*.d.ts`，不凭记忆。

[CONTRIBUTING 的“写 nsh”一节](../../CONTRIBUTING.md#写-nsh-时)已经写了五条，这里不重复：`transitionProperty` 认哪些属性、`maskImage` 和 `clipPath` 在 Windows 上的限制、圆角写在哪里、`currentWindow()` 的调用时机、`platform.version` 在 Windows 上的值。下面是其余的。

## 窗口

- 窗口关了再开，得到的是一个新的窗口对象（主窗口收进托盘时就是关掉：整页重排一遍，从托盘打开时先灰一下才出页面）。2026-12-11 试过改成“只隐藏不关闭”来去掉那一下灰：隐藏着的窗口不画帧、交还交换链，但四个页面都看过时在托盘里多占约 8 MB；主人量过之后要它改回关闭（2026-12-12），托盘里一点不留。`<Window open={false}>` 就是根本没有窗口；`WindowRef.hide()`、`focus()`（隐藏着的窗口也会被它显示出来）这些做法还在，只是主窗口不用了。
- nsh 做窗口是先做出来、不给人看见，画好第一帧才显示；在它第一次显示之前调 `hide()`，它就一直不显示。已经做出来的窗口再 `show()`/`focus()` 是先显示、紧接着才画，没有“画好再显示”的选项。窗口不在屏幕上时 `lifecycle()` 是 `"background"`，不画帧，也把交换链让出去。托盘所在的根窗口也是隐藏的，不要对它调 `focus()`。
- 窗口关掉时整棵视图树跟着没了，里面的 `effect` 不会再跑。靠一个 effect 在“依赖变了”时让 Rust 停下什么的，要在同一个组件里再写一句 `cleanup(…)`，否则窗口关了它还接着跑。2026-12-12 踩到：首页的「耳机音量」在托盘里每 40 ms 照读不误，直到耳机断开。无头测试里用 `app.window("main").pressClose()` 关窗，再等 Rust 收到的地址变空，就能复现和验证。
- `onOpenChange` 在 0.9.0 上只会报 `{ open: false }`（平台自己把窗口关了），不会报 `{ open: true }`。要窗口打开之后的句柄，用 `<Window ref>`，它每次做出窗口时被调一次。
- 事件处理函数里没有捕获的异常不会让程序退出，症状是“点了没反应”。要自己写日志，否则看不出出过错。
- 透明或无边框的窗口没有 nsh 自绘的标题栏按钮。只有 `!frameless()` 且 `titleBar.style == "hidden"` 时 nsh 才画最小化、最大化、关闭。`transparent={GLASS}` 属于无边框，要自己画：
  - 给视图加 `desktop={{ windowControl: "minimize" | "maximize" | "close" }}`。平台做点击命中（`HTMINBUTTON`、`HTMAXBUTTON`、`HTCLOSE`，Win11 的最大化按钮有贴靠菜单）并执行按下。视图自己收不到 press。
  - `WM_NCMOUSEMOVE` 会转发成 `onMouseEnter`、`onMouseLeave`、`onMouseMove`（`e.pressedButton`），悬停态靠这三个画。
  - 拖动标题栏用 `desktop={{ windowDrag: true }}`。是否最大化看 `windowState()?.mode === "maximized"`。关闭前拦截用 `<Window onClosePress>`，返回 false 取消。
- 位置和长度的变化用 `ViewRef.animateLayout`；长度也能用 `scale` 配合 `transformOrigin`。写进 `transitionProperty` 的布局属性会被忽略，日志里留一行 `invalid value for style`。
- 一行文字放在 `flex-row` 的容器里不换行，会一路伸到窗口外面。flex 子项的最小宽度默认是内容宽度，内容区的 `max-w` 约束不到它。会变长的句子放进 `flex-col` 的容器。
- `nsh/base` 的 `Dialog` 是一层铺满窗口的透明层。卡片要自己用 `class="m-auto …"` 居中，遮罩要自己给（`backdropClass="bg-black/30"` 或 `backdropStyle`），否则卡片贴在窗口左上角，背景也不变暗。其余属性：`open`、`animation="fade"`、`accessibilityLabel`、`onOpenChange`、`closeOnEscape`、`closeOnBackdropPress`。
- 弹窗别用 `animation="fade"`，也别给整个窗口加 `backdropFilter` 的模糊（2026-12-15，nsh 0.9）。`animation="fade"` 关闭时，Windows 后端把正在关的弹窗录成一张离屏的图（`record()` 成 `ID2D1CommandList`）再重放，中文在关闭的那一瞬间看着缩了一下；整窗的模糊让打开的第一帧卡一下，模糊又一下子到位，像贴上去的。现在的做法在 `src/ui/kit.tsx` 的 `useDialogPresence`：`animation="none"`，蒙版和卡片是活着的视图，只动 `opacity`（不加 `scale`、`translateY`，亚像素的位移也会让 Windows 反复重排字形），完全透明之后才卸载；蒙版是主题里的 `scrim`，只暗不模糊。无头测试里关掉弹窗后要等淡出结束，视图才没了。

## 热更新

- `nsh run` 的热更新按文件触发。改一个文件、出一个运行时错误，重载就停掉，之后要重启 `nsh run`。
- 同一批改动里先引用、后补导入的那一小段时间，窗口会停在报错页，之后也不再热更新。先改导入，再改用法。
- 热更新报错时，可能把本应隐藏的根 `NshWindow` 显示出来，成一个多余的空白窗口。重启 dev 进程即可，正常使用不会出现它。
- nsh 0.9 的 `nsh run`：改了 `nsh.json` 之后，新的宿主程序编好了不直接换上，窗口顶上出现一个 “Update ready · Reload”，点了才换；换的过程中窗口会关掉，要从托盘再点开。切分支让 `nsh.json` 来回变，也会触发它。应用的 Rust 源码（`ext/earbuddy-native/src` 下任何文件）一有改动，哪怕还没编进 crate，也是这样：重编、挂提示（2026-12-14）。提示挂着的时候 TSX 的热更新不再进窗口，所以改 Rust 的那阵子预览不能给人看，改完重启 `nsh run`。只查类型可以用 nsh 自带的编译器，不经过开发服务器：`%LOCALAPPDATA%\nsh\typescript-<版本>-win32-x64\package\lib\tsc.exe -p tsconfig.json --noEmit`。配图是用 `nsh test --target windows` 拍的，不会有这个提示；给人看的检查截图不要带着它。

## 托盘图标

- Windows 把 SVG 托盘图标当单色的模板来画，SVG 自己的颜色会丢，“低电量变红”用 SVG 做不到。办法是在 Rust 侧栅格化成 PNG（`nsh_core::svg::rasterize_scaled`，`nsh-core` 开 `svg` feature），以 `data:image/png;base64,…` 交给 `Tray.set({ icon })`。实现在 [`ext/earbuddy-native/src/tray.rs`](../../ext/earbuddy-native/src/tray.rs)。
- 任务栏的深浅（`SystemUsesLightTheme`）和设备一起由 Rust 的循环读取（`lib.rs` 的 `read()`），这个循环在 JS 第一次调 `Bluetooth.devices()` 时才启动。测试里用替身顶替设备读数、又没有调这一次，循环就不跑，任务栏的深浅停在默认的“深色”（白色图标）。本机给截图挂钩子时也要让这一次调用发生。
- 位图按 1 px 对应 1 pt 交给 nsh 的图片加载器，所以按任务栏小图标的尺寸渲染：`GetSystemMetricsForDpi(SM_CXSMICON = 49, GetDpiForSystem())`，125% 下是 20 px。`17` 是 `SM_CYFULLSCREEN`，别认错。
- 新程序的托盘图标默认收在隐藏区。Windows 设置里“其他系统托盘图标”改的是 Explorer 给每个程序记的一条记录：`HKCU\Control Panel\NotifyIconSettings\<hash>` 下的 `ExecutablePath`、`UID`、`IsPromoted`。把 `IsPromoted` 设成 1，一秒内图标就上到任务栏，不用重启 Explorer，下次启动也认。手造一条随取名字的键不生效。
- Explorer 写这条记录的时机：程序图标第一次出现之后过一小会儿，锁屏时也写，每个 exe 路径写一次。在它背后删掉的记录不会再写，它记得自己读过的。删了再跑看起来像“从没写过”，这样就测不对；要测首次运行，换一个 Explorer 没见过的文件夹。
- 匹配记录用完整的 exe 路径，不用文件名：便携版和安装版是两条。
- 让任务栏把图标放上任务栏（`Taskbar.promote()`）要读 `NotifyIconSettings` 下每一家的 `ExecutablePath`。取一次长路径名要问文件系统，本机一次约 1.4 ms，五十条就是 70 ms，跑在引擎线程上会把那一轮整个堵住。它放在 `blocking` 线程上（模块里写 `async fn`，`blocking(f).await`），只由启动后一个带退避的循环去问，不跟着 `Tray.set` 每次重画各问一次。路径里没有 `~` 的就是长名，不必再问。
- `Tray.set` 做到内容没变就不再调：把图标、提示和菜单各项拼成一段文字，和上一次的比较。图标按样式、状态、电量、颜色和尺寸记一次，读数没动到这几样的不重新栅格化。
- 第一个提示文字会留下。记录里的 `InitialTooltip` 是图标第一次 `Tray.set` 时的文字，之后不再改写；UI Automation 里托盘按钮的名字是第一个提示加当前提示。异步读数到来之前就设图标的话，一个瞬时的状态（“没有已配对的蓝牙耳机”）会留成永久的名字。注册时先用稳定的文字（应用名），下一次 `Tray.set` 再换成实时状态。
- 清理测试残留时删这些记录有代价：本次登录里 Explorer 见过的路径，记录删了就不再写，下次启动图标留在隐藏区，没有记录可改，直到 Explorer 重启或重新登录。清理时留着默认安装路径的那条。重启 Explorer 动的是用户正在用的 shell，先问。
- nsh 的托盘回调是发给应用隐藏的顶层 `NshWindow` 的 `WM_APP + 6`（消息号 `0x8006`）：`wParam = anchor << 16 | uid 1`，`lParam` 是 `NIN_SELECT`（`0x400`，左键）或 `WM_CONTEXTMENU`（`0x7B`，右键）。用 `PostMessageW` 把这条消息投给那个窗口，不碰任务栏也能触发 `Tray.set({ onClick })`。那个窗口是隐藏的，句柄要用 `EnumWindows` 按进程号和类名 `NshWindow` 找，主窗口的 `MainWindowHandle` 不是它。

## 通知

- Windows 上 `Notifications.permission()` 不会是 `"default"`。`nsh.json` 没有 `capabilities` 块的应用拿到旧的全量能力（通知、应用、状态栏、剪贴板等为 true；sockets、process、filesystem、host 要显式授权）。只要用户没在 Windows 设置里关掉这个应用的通知，结果就是 `"granted"`。`requestPermission()` 不弹提示，启动时调一次 `permission()` 就够。
- 发 toast 需要 AppUserModelID。打包的 exe 注册 `HKCU\Software\Classes\AppUserModelId\<应用标识>`（`DisplayName`、`IconUri`、`CustomActivator`）和一个 CLSID（`LocalServer32` 是 exe 加上 ` -ToastActivated`），每次用到通知的运行都会重写；挪过位置的程序留下的键会失效。开发进程里只有在它运行期间才听得到点击。
- toast 发出去了的凭据：`HKCU\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\<应用标识>` 出现（带 `LastNotificationAddedTime`），并且 `Notifications.show()` 返回 `true`。锁屏时发的看不到现场，`Notifications.close(id)` 能撤掉。
- 低电量通知很难等到一次真的低电量。验过可行的做法：在应用入口临时加一行，发一条 toast，把结果写进 `Storage`；验完把入口从留底的副本恢复回去。
- 卸载后要清的残留：`%APPDATA%\<应用标识>` 和 `%LOCALAPPDATA%\<应用标识>` 两个数据文件夹、`AppUserModelId` 键、它指向的 CLSID 键、`Notifications\Settings\<应用标识>`。

## 渲染

- 组件函数体只跑一次：在函数体里直接读的信号只读到那一刻的值，之后变了也不会重来。电量环的图（`const strip = sheet()`）和热力图的格子（`const record = usage()`）都这样停住过，应用开着就一直是最初的样子。信号要在 JSX 的属性和子节点、`computed`、`effect` 里读。
- 宿主视图的子节点里用 `.map()` 生成的一串视图，跟着外面那段表达式一起重新求值。表达式里读了信号，哪怕只为取一句 `s(...)`，信号一变这串视图就全部拆掉重建：`nsh test --trace` 里一次点击有上千个 mount items、成对的 `Remove` 和 `Create`，就是这里。要留着的行用 `<Each of={…} key={(item) => item.value}>`，键取不随时间变的原始值（按位置保留是 `key="index"`）；行函数里用 `item()` 读条目，才跟得上变化。组件的属性是惰性的 getter，在属性表达式里读信号没有这个问题。
- 依赖面小一步，重的活少一片：`settings()` 是一条信号，`s()` 经它读语言，于是改任何一项设置，全应用的文字都会重算。界面上读单项设置一律经 `src/state/settings.ts` 的 `chosen.x()`（每项一个 `computed`，只有这一项变了才通知）。
- 要浮在整个窗口上面的东西用 `<Overlay class="inset-0">`：它画在根视图的最上层，不被所在的页面、滚动区裁剪，`pointerEvents: "none"` 时不挡手势。视图在根视图里的位置用 `ref.measure()` 拿 `pagePosition`（异步的，下一次布局后才有）。
- 写时刻用 nsh 的 `Intl`（`new Intl.DateTimeFormat(语言, { timeZone, hourCycle })`，时区和小时制取自 `localeSettings()`）：`timeZone` 只认设备自己的时区、`UTC`、`+08:00` 这种偏移，以及 `nsh.json` 的 `timeZones` 列出的名字，写别的会抛 `RangeError`；它不翻译月份（`zh-CN` 也给出 `Dec 5`），也没有“上午/下午”。所以 EarBuddy 只用它的 `formatToParts` 取数字，文字自己拼（`src/lib/moment.ts`）。无头测试里设备时区是 `UTC`。按 12 小时制它也不给“上午/午前/오후”：`dayPeriod` 只有 `AM`、`PM`，所以半天的名字和它在时间前还是后也自己写（`timeText`）。`hourCycle` 取自 `localeSettings()`；设置里固定 12 或 24 小时制，就是把这个值换掉，别处不用管。
- 进度条用 `nsh/base` 的 `Progress`（`src/ui/kit.tsx` 的 `Bar`）：比重用 `value`；大小未知时 `indeterminate`，指示条的宽度由 `indicatorClass` 的 `w-1/3` 给，位移用一个无限往复的动画值。动效关着时（`motion()` 为假）它停在正中。比重、颜色这些要写在传给它的属性表达式里：在组件体里先算好再传，传的只是创建时的那一个值，之后不再变。
- 要逐帧动的图形用 `Canvas`，把动画值直接交给 `draw(cx)`：`cx.arc` 的起止角可以是动画值，之后不用再调 `draw`，运行时在 UI 线程跟着它画，应用再忙它也按着时钟走（电量环的弧，`src/ui/charge.tsx`）。同一个值派生成别的一律用 `.mul()`、`.add()`：没有 `.multiply`（`Animated.multiply` 是静态的另一个）。派生的节点在组件体里做一次后绑进 `style`；卸载时 `cleanup(() => value.stop())`。
- `nsh/base` 的 `Tabs` 自带的指示条走多远就花多长时间，隔两页时落在页面内容后面。不传 `indicatorClass`、`indicatorStyle` 就没有指示条。EarBuddy 的侧栏不用指示条，也不让任何东西滑动（`src/ui/Shell.tsx` 的 `Item`）：每一行自己画底色，按选没选中淡入淡出（120 ms，`opacity` 过渡），图标画两层、亮的那层淡入，文字的颜色也做过渡，三样同一时刻变。字重没法过渡，只能立刻换。2026-12-10 之前是一块高亮块靠 `translate` 滑过去：隔一项切换时掠过中间那一行，看着像闪，而且总比立刻变亮的文字晚到；更早那条带回弹的曲线还让它在 38 点的行程上过头约一个像素再滑回来，用户看着像在抖。
- 一个视图只认它最初绑定的那组动画节点，在 `computed` 里重建的节点到不了它。颜色不要放进动画图，运行时切外观后文字颜色不会跟着变。
- 弹簧只在离目标 0.001 以内才算静止。要干脆的结束，用定时器收尾。
- 平铺的 `<View>` 上的 `onTouchStart`、`onTouchMove`、`onTouchEnd`、`onTouchCancel` 对整次按压都上报。拖动 10 pt 之后，按压会被取消。
- `nsh/base` 的 `Select`：`itemClass` 里用 `focus:`、`selected:`。`spanStyle` 读到的颜色是 `#rrggbbaa`。
- nsh 的 SVG 渲染器支持 `fill-rule="evenodd"`（镂空）和起点为负的 `viewBox`（例如 `-4 0 15 15`）。镂空要写在同一条路径里：一个 `d` 里带两个闭合的轮廓。拆成两个 `<path>` 就各自填满，没有镂空。
- TSX 里写成 `readonly ({ a: number } | { b: number })[]` 的类型会让解析报一连串语法错误。先声明一个 `interface`。
- `nsh/base/plot` 的带状刻度（`Scale { type: "band" }`）：`paddingInner` 是相邻两格的间距占**每格步长**的比例，取值 0 到 1，和 d3 的 `scaleBand` 一样。格子宽 = 步长 ×（1 − `paddingInner`），比例过了 1 格子宽就是负的，整片什么都不画。按「间距 ÷ 格子尺寸」传是错的，窗口一宽就空白；传「间距 ÷（格子 + 间距）」。热力图的排布算在 `src/ui/heatmap.ts` 的 `shape()`。（出处：nsh 仓库 `website/elements/plot.md` 的 Band scale 一节，`crates/nsh-base/src/plot/scale.rs` 的 `Band`；现象在 0.8.1 上遇到。）
- 拖动：视图只要有拖动回调（`onPanStart`、`onPanEnd`）或者拖动值（`pan`）就能被拖。按状态开关时条件写在属性表达式里，回调本身也要加条件；只把 `pan` 设成 `undefined`，拖动照样开始。（出处：nsh 仓库 `website/docs/touch-and-gestures.md` 的 Native gestures 一节；现象在 0.8.1 上遇到。）
- 指针的样式写 `cursor`，认 CSS 的那串关键字。Windows 上没有“张开的手 / 握紧的手”这两个指针：`grab` 显示系统的手形（和链接的 `pointer` 是同一个），`grabbing` 显示四向箭头。（出处：crates.io 的 `nsh-platform-windows` 0.9.0，`src/input.rs` 的 `css_cursor`。）按下和松开的事件在类型里叫 `onPressDown`、`onPressUp`；一个视图上它们可以和拖动并存，拖动一开始这次按压就结束（`onPressUp` 会来一次）。命中判断会把视图的位移算进去，所以拖着视图走的时候指针样式一直是它的。（电量环里的耳机，`src/ui/charge.tsx`，2026-12-14。）
- 滚动区的内容至少一屏高：`Scroll` 的 `contentClass` 加 `grow`，内容比视口矮时有东西可以贴到底（`mt-auto`）。（出处：nsh 仓库 `website/elements/scroll.md`；`App.test.tsx` 有一条读使用记录在页面上的位置。）
- 弹出层不受裁切：`nsh/base` 的 `Select` 这类弹出列表和 `Dialog` 都画在核心的覆盖层（`nsh_core::element::overlay`）里，铺在整个窗口的最上层。放在带 `overflow: hidden` 的视图里（设置页的卡片）也不会被裁掉。（出处：nsh 仓库 `crates/nsh-base/src/popup.rs` 的模块说明，v0.9.0；卡片里的弹窗在 0.9.0 的真实窗口里确认。）
- 在 `Page` 的滚动区里居中一栏：内容是纵向排的，给子视图写 `self-center` 加 `width: "100%"`、`maxWidth`，宽度没有按预期来（卡片缩成了内容那么宽，它里面写了 `w-full` 的子视图反而比它宽）。要固定宽度的一栏就把宽度写成点数，里面的东西也写同样宽；内容不多时什么都不写，让每一项按自己的宽度居中。（0.9.0 上：「关于」页。）
- 搜索高亮要和底色比：行原来用的 `accent` 只比卡片的底色深两级，等于看不见。叠在卡片上另行给了一层（主题里的 `lit`）。
- 在会重跑的副作用里调用一个“读了信号、又写同一个信号”的函数，要把它包在 `untracked` 里。`toast()`、`updateToast()` 读又写 toast 的内容，跟踪着调用的话副作用读到自己刚写的东西，立刻再跑，运行时报 `potential infinite loop: an effect keeps changing what it reads`，界面停在空白。事件处理函数里调用不受影响。（0.9.0 上：在副作用里跟着更新状态弹 toast，第一版就是这样白屏的。）
- toast 的状态是模块里共用的：测试文件里的前后两个应用接手同一个 `Toaster`。 `<Toaster />` 每次挂载都从空开始（放掉上一个 `ToastManager`、清掉内容和计时器），否则后一个应用一开门就顶着前一个还没到期的提示。`ToastManager` 的时钟是引擎的，手动时钟的应用要等步骤把时间推过去，提示才会到点消失。

## 无头测试

- `open(entry, { modules })` 能替换原生模块和运行时模块的导出，`"nsh/updater"` 和 `"nsh"` 的单个导出（如 `openUrl`）都试过。
  - 值替身直接取代导出。
  - 函数替身收到应用传的实参，可以用闭包，但必须返回一个值。返回 `undefined` 会报 `the embedding app did not answer`；`async () => null` 可以。
  - 传进替身的回调不可调用，下载进度这类靠回调驱动的东西驱动不了。EarBuddy 让更新流程走一个可替换的端口（`src/state/updater.ts` 的 `runtime`）：单元测试换端口，应用级测试只用瞬间完成的替身。
- 应用里的 `setTimeout` 只在测试执行步骤（`press`、`wait`、`waitUntil`）时推进。测试侧自己用 `setTimeout` 轮询，推动不了应用。等应用里的异步结果用 `app.waitUntil` 或 `app.wait`，别先轮询再断言。
  - 替身的调用也一样，只在步骤进行中才有谁应答。应用在步骤结束之后才调到替身（比如按下之后先等 300 ms 再调），这个调用就没人接，日志是 `host.call("nsh/updater#…"): the embedding app did not answer`。等这种晚一步的结果，用 `app.waitUntil(() => 记录到了)`。
- 量一次改动的代价：`nsh test <文件> --trace` 在每一步下面列 `perf commit: N ops, T µs (list js …), M mount items` 和这一批里的每一项。可以比的数字是 ops 和 mount items（同一次运行里前后一致），时间是本机这一次的。
- 选择器有 `id:`、`label:`、`text:`，可以复合（`id:x >> text:y`）。一段文字匹配到两个视图会报错。`app.layout("id:x")` 给位置，可以用来断言上下关系。
- `effect(fn)` 的 fn 可以返回清理函数。`computed(fn)` 是派生的 accessor。依赖整个设置对象会在任何设置变化时重跑，只关心一个开关时写 `computed(() => settings().x)`。
- 每个测试文件一个引擎，文件里的模块状态跨测试保留。要自己复位，或者让上一条流程走完。每次 `open` 是一个新应用。
- 无头测试的视口是应用窗口的默认大小（`App.tsx` 里 `<Window defaultSize>`），除非 `open` 里给了 `width`、`height`。0.9.0 上给了就起作用（2026-12-11 量了 1600 × 866、1920 × 1080、2200 × 1300 几种，页面的位置和大小都对得上）；0.8.1 上不起作用，量不到很宽或很高的窗口里的布局。
- `--target windows` 下 `open()` 给的 `width`、`height` 这一版同样不起作用（0.9.0 上测到：给 1600 × 1000，窗口和截图仍是默认的 1040 × 720）。要看很宽的窗口，把正在运行的窗口拉大再抓图。
- 无头测试不改真实的 `%APPDATA%` 存储，`nsh run` 会改。区别见 [verify-on-device.md](verify-on-device.md#独立的数据目录)。
- 命令行：`nsh test <文件>`，`--filter` 选用例，`-v` 看 `console.log` 和 warn。
- `async () => throw` 不是合法的 JS。
- `nsh test` 一次只收一个文件路径；`--filter` 是用例标题的子串，不是正则。
- `Text` 没有 `numberOfLines`（传了日志里只有一行 `unsupported prop`）：单行截断用 `truncate`。
- `Scroll` 默认会画 nsh 自己的滚动条：竖着的一根，贴在滚动区右缘，只在内容比一屏多、并且正在滚动时才画。不想画就传 `scrollbar={false}`（首页传了）。
- `kit.tsx` 的 `Page` 传 `grow` 时，内容那一列至少有一屏高，里面要上下居中的东西给它 `justify-center` 就行（「关于」页）；不传时内容只有自己的高度。
- `nsh/base/plot` 的柱子（`Bar`）在数据变化时不做补间，只有出场（`appear`）动画；“波形”这类每 40 ms 换一次行数据就行，每根柱子直接跳到新高度。行里的值是 `null` 就不画这一根（可以用来给还没读到的位置留位）；每根的颜色用 `color={(row) => …}` 配 `colorScale={{ type: "ordinal", domain, range }}`；参考线用 `<Grid y={[值]} style={{ stroke, strokeDasharray }} />`，数字用 `PlotLabel`（带状刻度上 `x` 是行的序号，`-translate-y-full` 把字放到线的上方）。`PlotLabel` 的 `style` 是视图样式，不收 `color`，颜色写在 `class` 里。（首页的「耳机音量」，`src/ui/SoundMeter.tsx`；0.9.0。）
- 替身表写成 `Record<string, () => unknown>` 时，带参数的替身（如 `(address: string) => undefined`）放不进去，类型写成 `Record<string, (...args: never[]) => unknown>`。替身给出的值一成不变（`held` 把它当不变的读数），要测同一个量的不同状态，多开几个应用实例各给一个值。
- 替身返回的值不能是函数：`Bluetooth.devices()` 该返回的 accessor 过不了边界，应用里报 `not a function`。所以 `monitor.ts` 也接受一份现成的读数：测试用 `"Bluetooth.devices": () => 快照` 给第一份，用 `"Bluetooth.refresh": () => 快照` 加侧栏的刷新按钮（`id:device-refresh`）换后面的。
- `open(entry, { clock: { time } })` 给应用一个手动时钟，`Date.now()`、`new Date()` 都跟着它；`app.clock!.fastForward(ms)` 一次拨过去，到期的定时器各跑一次。测计时、跨零点用它。刷新按钮要转 0.7 秒才松开，两次按之间先拨过 1 秒。
- 一直循环的动画（下载中的转圈按钮、来回扫的进度条）让应用永远不“安静”，这时 `app.wait`、`app.waitUntil`、`press` 这些步骤会等到超时。测试里读界面用测试侧自己的轮询加 `app.texts()`；没有步骤经过时 `app.layout`、`app.shows` 读到的还是上一次布局。
- `dragAndHold`、`touch` 只有无头模式能用，`drag` 在 Windows 上不支持自定义 `hold`。要看拖动中途的样子，临时在组件里把位移设好，再用 `nsh test --target windows` 截图。
- 应用写进剪贴板的东西用 `app.clipboard()` 读，一开始是 `null`；“取消”和“确认复制”两条路就是这样分的（`App.test.tsx` 的诊断一条）。
- 函数替身的调用一律返回 Promise，原函数是同步的也一样。同步的原生读取（`System.proxy()`、`System.updateRoute()`）没法用函数替身换成别的值：界面上读它们的文字，把读到的值当参数来测（`diagnostics.ts` 的 `routeLine(went)`），应用级测试里换不了。
- `app.scroll(选择器, 距离)` 的选择器要落在滚动区里面：设置页顶部的搜索框（`id:settings-search`）不在，会报 `no scroll view matches`。用页面里的选项文字（“信号塔” / “Signal” / “電波” / “신호”）。

## 构建

- Rust 模块的 TypeScript 声明（`.nsh/types/<crate>.d.ts`）是 nsh 跑一个小程序“描述”模块后写出来的，`nsh check` 和 `nsh test` 各管自己那一份。改了 Rust 模块的导出之后一直报 `earbuddy-native has no export …`、而 `nsh check` 或者测试并不过不去时，看这两份声明的时间是不是停在改之前。
- 用会无视 `--target-dir` 的 cargo（比如 huacnlee 的分支，它警告 `this cargo always uses ./target`）时，nsh 去跑的那个描述程序不会被替换，声明就一直是旧的。把 `.nsh/rust-describe/target` 和 `.nsh/rust/target` 做成指向仓库根目录 `target` 的目录链接就好（2026-12-11 在一台这样的机器上确认）。多个工作副本共用一份构建目录时也有同样的现象：共同目录里留着一份旧的描述程序。

## 给窗口投递消息

锁屏的时候没有鼠标可用，只能给窗口投递消息。做法见 [verify-on-device.md](verify-on-device.md)。和 nsh 有关的几条：

- 点击坐标按“布局的点数 × DPI 缩放”算，不凭截图估。侧栏四项在默认窗口（1040 × 720）里是 pt (77, 74) 首页、(77, 112) 设备、(77, 150) 设置、(77, 188) 关于。
- 热更新之后主窗口的句柄会变。发给旧句柄的消息没有任何效果，也不报错。每次点击之前重新列一遍窗口。
- 窗口不连续出帧，过渡只停在终点，要等 `PrintWindow` 抓图来看结果。
- 锁屏或远程会话下悬停留不住，系统立刻补一条 leave。悬停态用无头测试的 `app.hover()` 和强制状态截图来验。
