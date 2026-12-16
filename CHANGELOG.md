# 更新日志 · Changelog

每个版本先列中文、再列英文，各分四类：新增功能、体验优化、问题修复、其他变更。格式照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号照[语义化版本](https://semver.org/lang/zh-CN/)。

Each version lists its Chinese entries first and its English entries after, in four groups: new features, improvements, bug fixes and chores. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

<!-- zh -->

### 其他变更

- 四份 README 换了个样子：下载改成一张按钮图，按钮下面放了一段操作的动图，浅色和深色各一版，跟着页面的明暗走；徽章统一用英文，去掉了星标，加了开源协议和可点进 nsh 官网的徽章，平台写成 Windows；每页的截图挪到讲那一页的小节下面；关于签名的提醒改成 Note 的样子。其他语言的文档（英、日、韩文的 README，英文的贡献指南和第三方声明）都归进了 docs 文件夹，根目录只留中文的那一份，链接都跟着改了。

<!-- en -->

### Chores

- The four READMEs were given a new look: the way to the installer is a picture of a button, with a short recording under it, one for a light page and one for a dark page, following the page's scheme; the badges are in English in every edition, without the stars, with the licence and one that leads to nsh's site, and the platform is Windows; each page's picture stands under the part that tells of that page; the word about the signature is a note now. The documents of the other languages (the English, Japanese and Korean READMEs, the English guide and the English notices) are under docs, with the Chinese ones alone at the root, and their links were changed with them.


## [1.3.2] - 2026-12-16

<!-- zh -->

### 体验优化

- 设置页的文字理了一遍：各行下面的提示、确认弹窗里的话和搜索的提示词在四种语言里说得更清楚、彼此一致；“跟随哪台设备”“启动时检查更新”“复制诊断信息”各多了一句提示，应用还没装好时、这个环境发不了通知时也各有说法。
- 首页、设备页、更新卡片和「关于」页上的话润了一遍：读取间隔满一分钟按“每几分钟”写；电量到达提醒线那句话改成“已降至……及以下”；更新失败的三句话说得更明确；“暂无读数”“已配对的耳机”这样的说法统一了；「关于」页名字下面的那一句，四种语言都和 README 开头的一样。

### 问题修复

- 点任务栏图标打开主界面，窗口偶尔没有跳到最前面。现在先按常规办法把它提到前面，被 Windows 拦住时再换两种办法，并在新窗口打开后补一次确认。
- 耳机断开或切换设备的瞬间，「耳机音量」的柱子偶尔整排拉满、黄一下：那是已经断开的端点交上来的一个假的满量程读数，现在读之前先确认端点还在，这样的读数不再算。断开也发现得更快，40 毫秒内，不再等残留的免提节点卸完。

### 其他变更

- Issue 的两份表单改成全英文。表单里版本号的位置改成「关于」页（设置页的“更新”一行已经没有了）。
- 提交信息改用英文。
- 四份 README 重写了一遍：说法更平实，去掉了界面布局的细节；“关于”页一节并进“下载与更新”，四种语言的结构一致。

<!-- en -->

### Improvements

- The words of the Settings page were gone over: the hints under the rows, what the confirming dialogs say and the words the search knows are clearer and agree across the four languages; following a device, checking for updates at startup and copying the diagnostics each have a hint now, and so have the cases where the app is not installed and where this environment cannot send notifications.
- The words of the home page, the Devices page, the update card and the About page were gone over too: a reading interval of a minute or more is written in minutes; the sentence about the warning line says the charge has come down to it or under it; the three messages of an update that failed say more; "No reading", "Paired earbuds" and the like are said the same way everywhere; and the line under the app's name on the About page is, in each of the four languages, the one the README opens with.

### Bug Fixes

- Opening the window from the tray icon sometimes left it behind other windows. It is brought to the front the usual way first, by two other ways where Windows holds that back, and it is checked once more after the window is open.
- As earbuds disconnect or the device is switched, the columns of the “Earbud volume” meter sometimes stood all at full height and amber for a moment: a false full-scale reading handed over by an endpoint that was already gone. The endpoint is asked first whether it is still there, and such a reading counts for nothing now. A disconnect is noticed sooner too, within 40 ms, without waiting for the hands-free node that lingers.

### Chores

- The two issue forms are in English only. The form says the version is on the About page, where it is shown now (the Updates row of the Settings page is gone).
- Commit messages are in English from now on.
- The four READMEs were rewritten in plainer words, without the details of the interface's layout; the About page's part is in the download and updates part now, and the four have the same structure.

## [1.3.1] - 2026-12-15

<!-- zh -->

### 体验优化

- 「耳机音量」的每根柱子顶上有一道峰值帽：跟着柱子跳到最高处，停一小会儿，再慢慢落下来；没有声音时，柱脚留着一条淡色的基线。柱子变黄、变回绿色是渐变的。切到别的页面时声波的动画不再空转，回到首页立刻接上。
- 电量环：电量变了，弧平滑地转过去，不再一下跳到位；窗口打开或者回到首页时那一圈转动从 720 毫秒缩到 540 毫秒；按住或者拖着环里的耳机时，它略微缩小一下。
- 切换页面更快：旧的一页在原地淡出（45 毫秒），新的一页再淡进来（90 毫秒），两页不叠在一起；侧栏选中项的高亮缩到 85 毫秒。
- 鼠标有反馈了：停在侧栏的页面、右上角的窗口按钮、各处的按钮和设备页的行上时有淡淡的底色，按下去再深一点。
- 弹窗后面的页面不再整窗模糊，改成一层随主题深浅的暗幕；弹窗自己淡入淡出，打开时文字不再抖，关闭时不再缩。设置页搜索框后面的也是这层暗幕。
- 读取设备更快：日常的周期读取只读变过的部分，不再每次把属性逐个排一遍（本机实测，crate 的测试构建：一次完整扫描 4.6 毫秒，一次周期读取 0.23 毫秒）。属性的说明文字只在出诊断报告时才整理。
- 耳机连上或断开发现得更快：专门听着声音端点的出现和消失，发现一次就在 250 毫秒内补读，之后 750 毫秒、2 秒、6 秒各再确认一次。
- 声波的分析每 40 毫秒只算一次，计算量减半，没有声音时不算。开源许可弹窗和设置搜索在打开时才画；图标和各处文字的查询有缓存。
- 设备页里没连接的耳机，电量一栏写一个“-”，原来是一句“连接并上报电量后显示在这里”。上次连接一栏加宽了，较早的日期和时间写在同一行里，不再折到第二行。

### 问题修复

- 第一次运行时，「开机自动启动」的状态可能被两路查询同时写乱；连点它的开关时，后到的结果可能盖掉先到的。现在这两步互斥，结果按先后次序校验。
- 系统里关了动效时，「耳机音量」的柱子不显示。
- 弹窗打开时文字抖一下，关闭时文字缩一下。

<!-- en -->

### Improvements

- Each column of the “Earbud volume” meter has a small cap: it rides with the column to its crest, rests there a moment and glides down; and while nothing plays a faint baseline stays at the foot of the columns. The change between green and amber is gradual now. On another page the meter's animation rests, and on coming back to the home page it is current at once.
- The charge ring glides to a new charge instead of jumping to it; its sweep when the window is opened or the page is come back to takes 540 ms, where it took 720; and the mark gets a little smaller while it is held or dragged.
- Pages change faster: the page left fades out where it lies (45 ms), then the one come to fades in (90 ms), never both at once; the sidebar's light takes 85 ms.
- The pointer is answered: a faint wash under a sidebar row, a caption button, a button or a row of the Devices page while the pointer rests on it, and a deeper one while it is pressed.
- Behind a dialog the page is dimmed by a veil that follows the theme, no longer blurred over the whole window; the dialog fades in and out by itself, without the shake of its words as it opens or their shrinking as it closes. The search of the Settings page has the same veil.
- Reading the devices is faster: a periodic reading reads only what changed and no longer lays out every property each time (measured on one computer, in the crate's test build: a full scan 4.6 ms, a periodic reading 0.23 ms). The words of a property are put in order only for a diagnostics report.
- An earbud connecting or disconnecting is noticed sooner: the arrival and the going of sound endpoints are listened for, and after one the device is read again within 250 ms, then at 750 ms, 2 s and 6 s.
- The sound is analysed once every 40 ms with half the arithmetic, and not at all while nothing plays. The licences dialog and the search of the Settings page are drawn as they are opened; what is looked up for icons and words is kept.
- On the Devices page an earbud that is away has a stroke where its charge will be, where a sentence stood before. When it was last connected is wider now, so the date of an earlier day and its time stay on one line.

### Bug Fixes

- On a first run the state of “Open at login” could be written wrongly by two asks at once, and pressing its switch in a row could have a later answer overwrite an earlier one: the two are kept apart now, and answers are taken in their order.
- With the system's animations off, the columns of the “Earbud volume” meter were not shown.
- A dialog's words shook as it opened and shrank as it closed.

## [1.3.0] - 2026-12-14

<!-- zh -->

### 新增功能

- 新增「关于」页，侧栏多了这一项。页面中间是应用的图标、名字、一句话介绍和版本号，下面是「检查更新」按钮，以及「GitHub 仓库」和「开源许可」两个链接。这些原来在设置页的末尾，设置页现在只剩设置。
- 窗口里有了提示（toast）。手动点「检查更新」而结果已是最新版本时，在窗口右下角弹一条，带一声轻响，一会儿自己消失，不再写在按钮下面。后台的自动检查不弹提示，窗口开着也一样。
- 首页加了「耳机音量」。耳机没连接时电量环在页面正中；连上后环滑到左边，右边是正在播放的声音，按频率分成 24 段，一根竖条一段：低音在左、高音在右，鼓点和镲各动各的，竖条和电量环一样高。整体超过 80 分贝那条灰线时竖条一起变黄，字从“正常”变成“偏高”，没有声音时是“安静”。断开时声音先淡出，环再回到中间。只在窗口开着、耳机连着时读。读的是系统混好、正要送给耳机的那一路声音（音量之前的），不碰麦克风，窗口回到托盘采集就停。分贝是按音量和声音强弱估算的，不是测量值，和耳机自己的灵敏度有关。

### 体验优化

- 窗口比首页的内容高时，使用记录贴在页面底部。
- 设置页的每一类设置是一张圆角卡片：标题在卡片上面，卡片里一行是一项，行与行之间是一条两端不顶到卡片边缘的细线。哪一项属于哪一类，一眼看得清。
- 侧栏切换页面时，底色在选中的那一项原地淡入，不再从上一项滑过去：隔一项切换时不再掠过中间那一项，底色、图标和文字同时变。
- 切换到哪个页面，哪个页面都立刻回到最顶部。设置页原来会停在上次看到的位置。
- 托盘图标的右键菜单多了「关于」，和侧栏一样能直接打开关于页。
- 一台耳机都没配对时，首页只剩居中的一句说明和「重新扫描」，设备页只剩居中的一行“暂无连接设备”。首页原来还有的标题和使用记录、设备页原来还有的标题和第二句说明都去掉了。
- 「关于」页的内容上下居中，不再只是贴在标题下面。
- 首页的滚动视图不画滚动条：窗口够高时页面本来就滚不动。
- 窗口很大（比如全屏）时，每个页面的内容最宽 1120 点、居中显示，不再从一头撑到另一头。
- 「关于」页的「检查更新」按钮：检查中和下载中显示进行中、不受理连点，结束后恢复可用；按下时刚好赶上后台的自动检查，会等它查完再查一次；点了「重新启动」之后、等待文件被放开的那一小段时间里也显示进行中，重启不成时恢复可用。连不上 GitHub 和检查失败不再分成两句话。
- 首页的电量只画成一个圆环，环里是一对耳机，摆在页面的左边；不再是左耳一个环、右耳一个环。设置里的「显示哪个电量」去掉了，一律取两只耳机的平均。
- 耳机连上或断开当场反映出来，不再等下一次读取：读取间隔设成 30 秒、1 分钟时，托盘、首页和侧栏也马上跟着变。
- 自动检查更新从运行期间每 6 小时一次改成每 3 小时一次。
- 「耳机音量」的竖条丝滑了：每根竖条由运行时按帧追到新的高度，升得快、落得慢，不再每 40 毫秒硬跳一下。每根跟着自己那一段声音的起伏动；转音量、按静音时整排一起变（音量改成每次都读，原来 16 次才读一次），静音时整排一起落下。刚连上时不再一格一格地出现，开头的几根黄柱也没有了；声音很小时不再留底下的小凸起。
- 「耳机音量」在窗口开着时一直读，不管在哪个页面；收进任务栏或耳机断开时才停。回到首页时竖条是现成的。
- 环里的耳机：鼠标移上去指针变手形，按住变四向箭头，松手变回。只在耳机连着、能拖的时候才变。

### 问题修复

- 窗口最大化时首页的使用记录是一片空白。格子之间的距离交给了绘图库认错的那个比例，窗口一宽它就过了头，格子被排成了负的宽度。现在任何宽度下都画得出来。
- 耳机没连接时，首页圆环里的耳机图标还能被鼠标拖走。现在只在耳机连接着的时候才能拖动。
- 设置页的标题比别的页低了四个点：顶部的搜索框参与了对齐，把标题挤了下去。现在搜索框围着标题那一行居中，各页的标题一样高。

### 其他变更

- 功能建议的表单里，“截图或草图”改成必填，排在“期望的效果”后面。
- nsh 从 0.8.1 升到 0.9.0：本机开发、CI、发版都用这个版本。
- 「开源许可」弹窗多了 Native Shell、Rust 和 Inno Setup 三项，每一项的名字下面用一句话写明它是做什么用的，随界面语言切换。仓库的第三方声明里补了这三样的许可全文。
- 署名统一成一个：0x5E，GitHub 上 devyujie 这个账号的昵称。MIT 许可的版权人、安装包的「发布者」和 README 里的作者都写它，网址仍然用账号名。

<!-- en -->

### New Features

- An About page, and a fourth row in the sidebar for it. In the middle of the page stand the app's picture, its name, the one line said of it and its version; under them a button to look for an update, and the links to the GitHub repository and to the licences. They stood at the foot of the Settings page, which is settings alone now.
- Toasts in the window. A check the person asks for that finds nothing newer is said in a toast in the window's bottom corner, with a sound, and the toast goes by itself: no longer written under the button. A look the app makes on its own sends none, window shown or away.
- An “Earbud volume” meter on the home page. While the earbuds are away their ring stands in the middle of the page; connected, the ring takes the left and the sound of the moment takes the right, cut into 24 bands of frequency, a column for each, the lowest at the left, so that a bass drum and a cymbal move different columns. The columns are as tall as the ring. Past the grey line at 80 decibels they turn amber together and the word goes from Normal to Loud, and with nothing playing it says Quiet. As they go the sound fades out first, then the ring comes back to the middle. It is read only while the window is open and the earbuds are connected: the sound Windows has mixed and is sending to the earbuds, before the volume, and the microphone is not touched. The reading stops as the window goes to the tray. The decibels are an estimate made of the volume and the strength of the sound, not a measurement: a pair of earbuds plays louder or softer than it says.

### Improvements

- Where the window is taller than what the home page shows, the record of use stands at the foot of the page.
- On the settings page every group of settings is a rounded card: its title stands above it, each setting is a row on it, and the line from one row to the next keeps clear of the card's edges. Which setting belongs to which group reads at a glance.
- On a change of page in the sidebar the light fades in under the row chosen, where it is, instead of sliding there from the row left: over two rows it no longer passes under the one between, and the light, the mark and the words change together.
- A page come back to stands at its top again, at once. The Settings page used to stay where it was left.
- The tray icon's menu has About too, and opens its page, as the sidebar does.
- Where no earbuds are paired, the home page has one sentence and Rescan in its middle, and the Devices page one line in its middle, “No devices connected yet”. The home page's title and record of use, and the Devices page's title and second sentence, are gone with them.
- What the About page shows stands in the middle of the page up and down, no longer just under the title.
- The home page's scroll view draws no scrollbar: where the window is tall enough for the page there is nothing to scroll.
- In a window as large as a maximized one, what each page shows is at most 1120 points wide and stands in the middle, no longer stretched from one side to the other.
- The “Check now” button on the About page. It is busy, and takes no press in a row, while it looks and while a download goes on, and free again as each ends. Pressed while one of the app's own looks is going on, it is not turned away: it waits for that one and then looks. After Restart is pressed it stays busy for the moment the restart is waited for, and is free again where the app was not started again. A source not reached and a check that failed are said the same.
- The home page draws one ring for the earbuds' charge, with the pair for its mark, at the left of the page; no longer a ring for the left earbud and one for the right. The setting that chose which charge to show is gone: the average of the earbuds' charges is what is shown.
- As earbuds connect or disconnect that shows at once, not at the next reading: with the interval at 30 seconds or at a minute, the tray, the home page and the sidebar change with them.
- The automatic look for an update comes every three hours while the app runs, where it came every six.
- The columns of the “Earbud volume” meter move smoothly: the runtime takes each to its new height frame by frame, up quickly and down slowly, where each jumped every 40 ms. Each follows the changes of its own band. Turning the volume or muting moves them all together (the volume is read with every reading, where it was read every sixteenth), and a mute lets them all down together. As the earbuds connect they no longer stand up one by one, nor do the first few stand over the line as amber, and where the sound fades out no stubs are left at the foot.
- The “Earbud volume” meter is read while the window is open, whatever page it shows, and let go of only as the window goes to the tray or the earbuds go away: come back to the home page and its columns are there.
- Over the earbuds in a ring the pointer is a hand, the four arrows while they are held, and the hand again on letting go. Only while they can be dragged.

### Bug Fixes

- In a maximized window the record of use on the home page was blank. The gap between its squares went to the plot as a share it does not take, and in a wide window that share passed one, which laid the squares out narrower than nothing. The grid draws at any width now.
- With the earbuds away, their mark inside a ring on the home page could still be dragged with the mouse. It can be dragged only while they are connected.
- The title of the Settings page sat four points lower than on the other pages: the search field at the top took part in its alignment and pushed it down. The field is centred on the title's line now, and every page's title is at the same height.

### Chores

- In the feature proposal form, the screenshot is required and comes right after what you expect it to do.
- nsh is upgraded from 0.8.1 to 0.9.0, for development, CI and releases alike.
- The licences dialog lists Native Shell, Rust and Inno Setup too, and under every name says in one sentence, in the interface's language, what it is used for. The repository's notices hold the full texts of their licences now.
- One name for the author everywhere: 0x5E, the nickname of the GitHub account devyujie, as the copyright holder in the MIT license, the installer's publisher and the author the READMEs name; the addresses keep the account's name.

## [1.2.1] - 2026-12-09

<!-- zh -->

### 新增功能

- 设置页的搜索打开时，后面的页面被模糊并压暗，搜索框和页面不再混在一起。
- README 顶部的标签：星标数、最新版本、CI 的状态、支持的系统。四种语言的 README 各用自己的文字。
- 界面新增日语和韩语，可以跟随系统，也可以自选；日语、韩语的 README 换成各自语言的截图。
- 设置里新增“时间格式”：跟随系统、12 小时制、24 小时制。

### 体验优化

- 使用记录只按年显示，去掉了“月 / 年”的切换。
- 从侧栏切换页面时，旧的一页先淡出，新的一页再淡入，两页不再叠在一起；回到设置页时保留原来的滚动位置。
- 设置页“深色和浅色任务栏上各档电量的样子”一行下面留出更大的间距。
- 使用记录跟着连接实时走：耳机连着时每到一分钟，今天的时间和格子就更新；断开时当场结算；没人连着也照样在零点换到新的一天。鼠标在格子上移动时，气泡跟着指针走，日期和时长是指的那一天此刻的值。
- 检查更新下载时，侧栏从一开始就显示进度条：文件大小还不知道时一条来回扫动，知道后按比例填满并在右边显示百分比。去掉了只有文字的阶段，也不再显示“已下载多少 MB”。
- 首页右上角不再显示“状态记于几点”：它是上一次发现设备变化的时刻，容易看成当前时间。
- 时刻按系统的时钟来写：系统的时区，系统的 12 或 24 小时制。今天和昨天的只写“今天 16:48”“昨天 21:14”，更早的写“12月5日 21:14”，不是今年的才带年份；英文是 “Today, 4:48 PM”“Dec 5, 4:48 PM”。首页、侧栏和设备页用的是同一套写法。
- 点“复制诊断信息”先弹窗，说明会复制什么、不复制什么，由你选“取消”或“确认复制”。诊断信息里加了 EarBuddy 的版本、当前的设置、Windows 的版本、蓝牙适配器和驱动；每台设备按“device 1”“device 2”排，地址换成占位值，不带电脑名、用户名和任何文件。
- 检查和下载更新时，系统的代理 8 秒内没有应答就改成直连：代理程序关着也能更新。
- 开源许可、复制诊断信息两个弹窗背后，页面和设置搜索一样模糊并压暗。
- “开源许可”弹窗放大，列表可以滚动；每一行只有名称和许可，作者只在该许可要求署名时出现。
- 设置页行与行之间的分割线是直的，不带圆角。
- 设置页各部分的标题放大，和下面的每一行分得开；标题下面留出一截，滚动的内容不再贴着它。
- “恢复默认设置”先弹窗确认；所有确认弹窗的“取消”改成描边按钮，和确认区分开。
- 取值的默认改成平均电量：托盘、首页和侧栏跟着显示平均；读取间隔去掉 2 分钟；“启动”一节的说明去掉。
- 设置页的几行改了名字，说得更短：样式改叫“图标样式”，电量的取值是“最低 / 平均”，关闭按钮是“留在托盘 / 退出”，去掉了几处说明。
- 电量环的出现动画由运行时逐帧绘制：弧从空扫到电量，耳机图标跟着浮出来，应用再忙也不掉帧。
- 侧栏的高亮块无论隔几页都在 110 毫秒内到位，和页面一起换过去。
- 首页电量下面的那句话重写了。
- README 的下载链接单独一行；末尾加了“致谢”（用到的技术）和星标曲线。
- 改一项设置只动用到它的地方。以前改任何一项，各分段控件的选项、侧栏的三个页面、托盘预览都整个拆掉重建，几百段文字也重读一遍；现在它们按各自的键留着，文字只在换了语言时重读。切换深浅色是原地换色。
- 窗口打开时只建当前这一页，另外两页第一次切过去时才建。从托盘点开的窗口少建三分之二的东西。
- 托盘图标只在它画的内容变了时重画；图标、提示和菜单都没变时，不再再去设置任务栏。
- 使用记录只在耳机连上或断开、连着时每隔几分钟、退出时写盘，不再跟着每一次电量的变化整份重写。
- 启动更快：让任务栏把图标放到任务栏上的那一步挪到了后台，也不再跟着托盘图标的每次重画各做一次。首次运行时它让应用一启动就停住一小会儿。
- 设置页托盘预览里“连着，没读数”改成“没读数”；英文和韩文的标签原先太长，被截掉了一截，现在放得下。

### 问题修复

- “上次连接”的时间晚 8 小时。Windows 按本机时钟登记这个时间，EarBuddy 之前把它当成了 UTC；现在换算成真正的时刻，项目里所有时间都按系统时区显示。
- 电量环在应用运行期间不跟着读数变：环里的弧一直是第一次读数时画的那张，断开后圆环还留着上次的颜色。现在弧随电量变化，断开后回到没连过的样子（灰色的环、变淡的耳机图标），电量那一行留空，不再显示“–”。
- 首页热力图的格子在应用运行期间从不刷新，只有下面“今天多久”在变。
- 拖动中的耳机会被页面的边缘、侧栏和标题栏裁掉。现在它浮在整个窗口的最上层。
- 拖着耳机时切到别的页面，耳机图标会留在别的页面上。现在一切页它就当场回正。
- 侧栏的下载进度条只在出现时画一次，之后不动。现在它跟着下载往前走，颜色也跟着外观变。

### 其他变更

- 提 issue 的表单分成“问题”和“需求”两种，每一种都是中英双语。
- 变更日志改成一份文件，每个版本先中文、后英文；GitHub Release 的说明也照这个写。
- 贡献指南改成给贡献者看的开发流程：fork、分支、pull request。
- 去掉“仅显示耳机等音频设备”这个设置：EarBuddy 只列音频设备。
- 贡献指南写明界面文字四种语言各一条，以及诊断弹窗的流程。
- 不再维护设计稿，`design/` 目录去掉了。
- `main` 只收 pull request：别的分支经 `dev` 攒到一起、复核过了，才合进去；`dev` 是默认分支。README 顶部“热更新包版本”的标签去掉了，它要工作流直接往 `main` 提交文件。
- 去掉“面板透明度”的滑块，面板保持设计时的透明度。
- 默认值只在第一次运行时生效：那一刻写进存储，之后的应用更新和热更新不再触发。设置项有增减时，读到的设置按现在的样子归一并写回。
- 仓库用到的第三方内容集中记在一个文件里（`THIRD_PARTY_NOTICES.json`）：“开源许可”弹窗的列表和两份第三方声明顶部的一览表由它生成，CI 核对它们一致。
- 装好后的样子：图标是百分比，显示平均电量，每 5 秒读一次，提醒线 20%，允许通知，随 Windows 登录自启（第一次运行时开启），启动时只在托盘里，其余跟随系统。
- CI 快了：一次运行 26 分钟里有 24 分钟在让 nsh 为这个应用编译运行时。现在它编译一次后缓存起来，CI、Release 和 OTA 共用，由推到 `dev` 时的一个作业备好。

<!-- en -->

### New Features

- With the settings page's search open, the page behind it is blurred and dimmed, so the search no longer runs into it.
- Badges at the top of the README: the stars, the newest version, the state of CI, and the systems supported. Each of the four READMEs says them in its own language.
- The interface is in Japanese and Korean too, following the system or as chosen; the Japanese and Korean READMEs have screenshots in their own languages.
- A “Time format” setting: as the system counts the hours, 12-hour or 24-hour.

### Improvements

- The usage record is shown by the year alone; the “Month / Year” switch is gone.
- A page changed from the sidebar goes out before the next one comes in, so the two are never seen on top of each other; the settings page keeps the scroll position it had.
- More room under the title of “How each charge looks on a dark and on a light taskbar” in the settings.
- The usage record keeps up with the connection: while the earbuds are connected, today's time and its square change as each minute of use ends; when they go it is settled at once; and with none connected it still changes to the new day at midnight. As the pointer moves over the squares the tooltip follows it, with the date and the duration of the day under it as they are.
- While an update downloads, the sidebar shows its progress bar from the start: a sweep going across and back until the file's size is known, then the bar filling in proportion with the percent at its right. The text-only phase is gone, and “x MB downloaded” is not shown.
- The home page's title no longer says when the state was noted: it was the moment of the last change, and read as the time now.
- A moment is written by the clock of the system: its time zone, and 12 or 24 hours as the system counts them. Today's and yesterday's are their time alone (“今天 16:48”, “昨天 21:14”), an earlier one its date (“12月5日 21:14”), with the year where it is not this one's; in English “Today, 4:48 PM” and “Dec 5, 4:48 PM”. The home page, the sidebar and the devices page all write it the same way.
- “Copy diagnostics” asks first, in a dialog that says what would be copied and what would not; the choice is “Cancel” or “Copy”. The report now has EarBuddy's version, the settings, the Windows version, the Bluetooth adapter and its driver; each device stands as “device 1”, “device 2”, with its address replaced by a placeholder, and no computer name, user name or file is taken.
- While an update is checked for and downloaded, a proxy that has not answered in eight seconds is left for a straight connection: the update still comes with the proxy program closed.
- Behind the “Open-source licences” and “Copy diagnostics?” dialogs the page is blurred and dimmed, as behind the search over the settings.
- The “Open-source licences” dialog is larger and its list scrolls; a line has a name and a licence, and a maker only where the licence asks for one.
- The lines between the rows of the settings page are straight, with no rounded ends.
- The titles of the settings page's parts are larger, apart from the rows under them, and there is room under the page's title, so that what scrolls no longer lies against it.
- “Reset to defaults” asks first; the Cancel of every confirming dialog is an outlined button, apart from the confirm beside it.
- The charge followed from the start is the average, in the tray, on the home page and in the sidebar; the two-minute reading interval is gone, and so are the descriptions of the Startup part.
- Some rows of the settings page are named otherwise and say less: Icon style, the charge as Lowest or Average, the close button as Stay in tray or Quit, and a few descriptions are gone.
- The rings' appearance is drawn by the runtime frame by frame: the arc sweeps from empty to the charge and the mark comes up with it, keeping up with the clock however busy the app is.
- The sidebar's lens arrives within 110 ms however many pages it crosses, with the page.
- The sentence under the charge on the home page is written anew.
- In the README the download is on a line of its own, and at the end come “Thanks” (what the app is built with) and the chart of its stars.
- Changing a setting touches only what depends on it. Any change used to take apart and make again every segmented control's choices, the sidebar's three pages and the tray preview, and to read again some hundreds of lines of the interface; they are kept now by their own keys, and the words are read again only as the language changes. Light and dark are switched in place.
- The window opens with its own page alone, and the other two are made the first time they are come to: a window opened from the tray makes two thirds less.
- The tray icon is drawn again only as what it shows changes; with the icon, the tooltip and the menu as they were, the taskbar is not set again.
- The usage record is written when an earbud connects or goes, every few minutes while one stays, and at the end: no more whole writes with every change of a charge.
- The start is quicker: asking the taskbar to keep the icon out of its hidden icons is done in the background, and no longer again with every drawing of the icon. On a first run it held the app still for a moment as it began.
- In the tray preview of the settings page, the charge that has no reading is “No reading”; the English and the Korean words were too long and were cut.

### Bug Fixes

- “Last connected” was eight hours late. Windows notes that time by the clock of the computer, and EarBuddy took it for UTC; it is now read as the moment it was, and every time in the app is shown by the clock of the system.
- The rings did not follow the readings while the app ran: each arc stayed the one drawn at the first reading, and a ring kept its color after the earbuds went. The arc follows the charge now, and once they go the ring is as before they ever connected (the grey track, the dimmed mark); the line under it stays empty instead of a “–”.
- The squares of the home page's heatmap never changed while the app ran; only “Today …” under them did.
- An earbud being dragged was clipped by the page's edge, the sidebar and the title bar. It now shows over the whole window.
- An earbud left out of its ring by a drag stayed over whichever page was come to. It is put home at once when the page changes.
- The download's bar in the sidebar was drawn once as it appeared and never moved. It goes along with the download now, and its color follows the appearance.

### Chores

- The issue forms: a bug report and a feature proposal, each in Chinese and in English.
- The changelog is one file, each version in Chinese first and in English after; the notes of a GitHub Release are written the same way.
- The contributing guide is the development flow for contributors: fork, branch, pull request.
- The “Show audio devices only” setting is gone: EarBuddy lists audio devices alone.
- The contributing guide says that the interface's words come in four languages, and how the diagnostics dialog goes.
- The design sketch is no longer kept: the `design/` folder is gone.
- `main` takes pull requests only: what is made elsewhere gathers on `dev`, is gone over, and is merged from there; `dev` is the default branch. The badge of the OTA version is gone from the top of the README, for it had a workflow commit to `main` straight.
- The “Panel transparency” slider is gone: the panes keep the transparency they were designed with.
- The defaults take effect once, on the first run, and are written to the storage then; an update or a hot update does not trigger them again. When settings are added or removed, what was saved is read as the settings are now and written back.
- The third-party content the repository carries is listed in one file (`THIRD_PARTY_NOTICES.json`): it makes the list of the “Open-source licences” dialog and the overview table at the top of both notices, and CI checks that they agree.
- As installed: the icon shows the percent of the average charge, read every 5 s, the warning line at 20%, notifications allowed, starting at sign-in (turned on at the first run), in the tray alone at its start, and the rest as the system has it.
- CI is quicker: of the 26 minutes a run took, 24 went into nsh compiling its runtime for the app. It is compiled once and kept now, in one cache for CI, Release and OTA, made by a job that runs as dev is pushed to.

## [1.2.0] - 2026-12-07

<!-- zh -->

### 新增功能

- 使用记录：按天累计耳机连接着的时长，一天里多次连接累加；耳机连上、断开时更新，运行时每分钟更新一次今天的时间。记录和应用设置一起存在本机。首页下方是热力图：年视图是每周一列的格子，月视图是带日期的日历，用分段控件切换，中英文都适配。设置页“热力图”一节选主题色（默认的绿、蓝、橙、紫、红，照样子选），周标签、月份标签和颜色指示器各能开关。
- 设置页顶部的搜索：点搜索框或按 `Ctrl+K`，输入后回车跳到那一行并高亮；滑块、开关都在内。
- Windows 11 的“面板透明度”滑块（设置页“面板”一节）：调毛玻璃面板的透明程度，往左更透，往右更实。
- 耳机连着时，首页环里的耳机图标可以往任意方向拖，松手后带一点弹性回到中间（[nsh gallery](https://nsh.dev/play/gallery/) 的 Physics：Spring、Bouncy）。
- OTA 更新：只改了界面的新版本打成一个签名包，已安装的应用下载后下次启动直接运行它，不用重装；新包启动的前 10 秒出错时自动回到上一版。Release 流程在安装包之外同时发布这个包；新的 OTA 流程几分钟内只发代码包。更新清单从这一版起带签名（`latest.json.sig`）。

### 体验优化

- 界面快了很多：每个组件只在打开时构建一次。之前 `Text`、`View` 经 `kit.tsx` 转出，被当成普通组件，子节点按嵌套深度成倍重复构建，无头测试里首帧约 1 秒、切一次页约 0.8 秒；现在首帧约 70 毫秒，切页不到 1 毫秒。
- 首页的电量环放大、居中；每次回到首页，环从 0 转到当前电量；环下的“低于提醒线”文字去掉了。耳机断开后，首页保持它连着时的环和图标。
- “显示哪块电量”改为“电量显示”：单耳或平均。单耳时首页是左耳、右耳各一个环，托盘取两者里低的；平均时首页是一个环，托盘取平均；设备只报一个电量时只有“平均”一项。旧设置里的“最低的”“充电盒”读作“单耳”，“平均”不变。
- 侧栏导航和各处的分段开关换成 `nsh/base` 的 `Tabs`，选中的那一块由运行时原生移动；热力图用 `nsh/base/plot` 的 `Cell` 绘制，指针停在哪一格就显示那天和时长。
- 设置页：去掉各处的说明文字和“界面动效”一项；标题固定在顶部，下面的内容滚动；切到哪一页都从顶部开始。
- 设备页：每行的“读取详情”收成行末的小按钮，点开在那一行下面展开；每台设备旁的“诊断信息”按钮去掉，设备地址和“诊断信息”按钮放到设置页的“诊断”一节。
- 托盘图标：数字换成 [Tabler Icons](https://tabler.io/icons) 的数字；连着但没有读数时是一只绿色的耳机。
- 下拉菜单的项之间留出间距；侧栏“立即刷新”的图标在读取时转动，读完才停；更新卡片出现时从上落下。

### 问题修复

- 耳机已经连上，应用仍显示“未连接”，也没有电量。判断连接时数的是“属于这台设备的声音设备”，而声音设备的设备类编号写错了几位，一直没有数到一个；有的 Windows 版本不再说明“整台设备是否已连接”，在那上面所有耳机都被当成了没连接。现在按挂在该设备节点下的声音设备判断，再看驱动有没有报告设备已断开（关着的耳机有，连着的没有）。Windows 没有记“上次连接”时，取这台设备最后一次上报电量的时间。
- 安装包文件属性里的文件版本、产品版本是 0.0.0.0，现在是应用的版本号。

### 其他变更

- GitHub Actions：Release 的运行名带上版本号（`release: v1.2.0`，点按钮时在 `version` 里填版本号）；CI 只在有 pull request 或手动点的时候运行，推送到 main 不再触发（发版流程自己先跑测试）。
- 文档：README 不再放截图列表，配图换成 `assets/promo/` 里的一套；`docs/screenshots/` 里的旧图去掉。
- 充电盒的电量：不读了，也不显示了。设备上报的电池里叫充电盒的那一块不计入。
- “界面动效”设置：动效跟着系统“减少动画”的设置走。

<!-- en -->

### New Features

- The usage record: how long the earbuds were connected, added up by the day; it is counted again as one connects or goes, and once a minute while they stay. The record is kept on this computer with the settings. At the foot of the home page is a heatmap: by year, a column of days a week; by month, a calendar with its days numbered; moved between in the app's segmented control, in both languages. The "Heatmap" section of the settings picks its color (the default green, blue, orange, purple or red, from how each looks), and the week labels, the month labels and the color indicator each switch off.
- The search at the top of the settings page: press the field or `Ctrl+K`, type, and Return goes to that row and lights it up; sliders and switches too.
- The "Panel transparency" slider on Windows 11 (the "Panels" section of the settings): how see-through the frosted panes are, more to the left and less to the right.
- While the earbuds are connected, the mark in a ring on the home page can be dragged any way, and springs back to the middle when let go (the [nsh gallery](https://nsh.dev/play/gallery/)'s Physics: Spring, Bouncy).
- OTA updates: a newer version that changes the interface alone is a signed package, which an installed app downloads and runs from its next start with nothing installed; when the new code fails in its first ten seconds, the app goes back to what it ran before. The Release workflow publishes the package beside the installer, and the new OTA workflow publishes a package alone in minutes. From this version on, the update's manifest is signed (`latest.json.sig`).

### Improvements

- The interface is much faster: each thing is built once, as it opens. `Text` and `View` were handed on through `kit.tsx`, so they were taken for ordinary components and their children were built again for every level of nesting: in the headless tests the first frame took about a second and a change of page about 0.8 s. They take about 70 ms and under 1 ms now.
- The home page's rings are larger and in the middle; each time the page is come back to, every ring sweeps round from nothing to its charge; the "below the line" words under a ring are gone. While the earbuds are away, the page keeps the rings and marks it had while they were connected.
- "Which battery" is "Charge shown": each ear, or average. On each ear, the home page has a ring for the left earbud and one for the right, and the tray shows the lower of them; on average, one ring and the mean. A device that reports a single charge has the average alone. A choice saved by an earlier version, "lowest" or "case", reads as each ear now; the average stays.
- The sidebar's pages and every segmented control are `nsh/base`'s `Tabs`, whose selected block the runtime moves itself; the heatmap is drawn with `nsh/base/plot`'s `Cell`, and the day under the pointer and how long it was are shown.
- The settings page: the explanatory lines are gone, and so is the "Interface motion" setting; its title stays at the top with the rest scrolling under it; every page, come to, starts at its top.
- Devices: each row's details are a small toggle at the row's end, and open under that row. The "Copy diagnostics" button beside each device is gone: the device's address and the button are in the settings page's "Diagnostics" section.
- The tray icon: its digits are [Tabler Icons](https://tabler.io/icons)' digits now; connected with no reading, it is a green earbud.
- The items of a drop-down stand a little apart; the sidebar's refresh mark turns while it reads and stops once it has; the update's card drops in as it shows.
- Documentation: the README has no table of pictures any more, and its pictures are the set under `assets/promo/`; the old ones under `docs/screenshots/` are gone.

### Bug Fixes

- Earbuds that were connected showed "Not connected", with no charge. A connection was told by counting the sound endpoints that belong to the device, and the class of the sound endpoints was a digit out, so none was ever counted; and on a Windows that no longer says whether a device as a whole is connected, every earbud read as away. A connection is told now by the sound endpoints under a device's own nodes, and by whether its driver reports the device away (a switched-off earbud's does, a connected one's does not). Where Windows notes no "last connected", the time the device last said its charge is shown.
- The file version and the product version in the installer's file properties were 0.0.0.0; they are the app's version now.

### Chores

- GitHub Actions: a Release run is named for its version (`release: v1.2.0`; the version is typed into `version` at the button); CI runs for a pull request or from the button alone, and no longer for a push to main (a release runs the tests first as it is).
- The charging case's charge: neither read nor shown. The battery a device calls its case is left out of what it reports.
- The "Interface motion" setting: motion follows the system's reduced-motion setting.

## [1.1.0] - 2026-12-07

<!-- zh -->

### 新增功能

- 窗口右上角有最小化、最大化、关闭三个按钮。设置页的“窗口”一节里选关闭按钮做什么：关闭主界面，或者退出。
- 界面语言可以选跟随系统、简体中文或 English，在设置页的“语言与外观”里，选了立即生效并保存，侧栏、三个页面、托盘菜单和通知一起换。
- 外观可以选跟随系统、浅色或深色。Windows 11 22H2 及以上，窗体是系统的毛玻璃材质（Acrylic）；更早的 Windows 上是同样布局的纯色版。
- 侧栏底部的卡片显示托盘正在跟随的那台耳机、它的连接状态和电量，旁边的按钮立即读取。
- 在线更新：启动时查一次，运行期间每 6 小时再查一次。更新包在后台下载，侧栏左下角、设备信息的上方显示进度；下载完，窗口关着就自己重启换上，开着就等点“重新启动”，退出时也会装上。重启前先等安全软件放开程序的文件；重启后没换上会再试一次，两次都没换上就改为提示到 GitHub 下载安装包。设置页的“更新”一节里可以关掉检查、手动查一次。
- 查更新和下载更新包的请求都照 Windows 的系统代理设置走，和浏览器一样，应用运行中开关代理也跟得上。连不上 GitHub 时，“检查更新”写明连不上 GitHub、去看网络或代理。

### 体验优化

- 界面重做：左侧栏固定，右侧内容自己滚动。内容区照 Vercel 设计规范。设置页的选项是一排排胶囊控件。
- 首页的电量改画成圆环：灰色的轨道，有颜色的一段弧，环里是这一块的图形。左耳、右耳各一个环。原来的电量条去掉了。
- 切换页面时右侧不再闪动：每一页各占一层并保持挂载，旧的淡出，新的从空白淡入。
- 充电盒的电量在设备上报时才显示：首页多一个充电盒的圆环，电量文字、最低的那块、状态颜色和低电量提醒都计入它，托盘“显示哪块电量”里也有“充电盒”。设备没有报充电盒时，界面上没有它这一块。
- 颜色只给状态：已连接绿色，电量偏低黄色，低于提醒线红色，没有连接灰色，颜色旁边都写着状态。
- 托盘：左键单击打开主界面；右键打开菜单，菜单里有首页、设备、设置、当前读数、立即刷新、开机自动启动、重启、退出。
- 托盘图标重画：百分比、电量条、信号塔三种样式；“没有连接”和“连着但没有电量”两个状态图形用的是首页圆环里的那只耳机。
- 应用图标重画：一块充到七成的电池，耳机在里面。窗口标题栏的标记也换成这只耳机。
- 设置页底部只剩一行：版本、仓库链接和“开源许可”。点“开源许可”弹出一个窗口，列出 EarBuddy（MIT）、Lucide（ISC）和两个 Noun Project 图标（CC BY 3.0，带作者与链接）。
- 设置页写明 Windows 把电量记在哪里、靠什么判断已连接；首页和设备页加了“复制诊断信息”。
- 界面文字之外，图标换成 [Lucide](https://lucide.dev) 的十一个图标。

### 问题修复

- 托盘卡片上的“主窗口”按钮点了没有反应。
- 设备页的状态一栏在低电量时写不下，压到了电量一栏上；现在这一栏用的是短词。
- 耳机已经连上却显示没有状态：判断连接时多看了几处 Windows 留下的记录（声音设备、设备容器、低功耗蓝牙的在位状态）。

### 其他变更

- 发版的 Release 里多一个更新包和版本清单 `latest.json`，带中英文的更新说明；从这一版起，之后的新版本由应用自己下载。
- `scripts/build-installer.ps1` 生成带版本号的安装包 `EarBuddy-Setup-<版本>.exe`，写上发行者；同目录还有一个免安装的 zip。
- 应用图标可以重新生成：`scripts/make-icon.cjs` 从耳机轮廓写出 `assets/mark.svg`，`scripts/render-icon.ps1` 渲染成 `assets/icon.png`。
- 文档中英各一份：`README`、`CONTRIBUTING`、`CHANGELOG`、`THIRD_PARTY_NOTICES`，顶部有语言切换和章节跳转。
- GitHub Actions：每次提交跑 `nsh check`、`nsh test`、`nsh build`。发版在 Actions 页点“Run workflow”，或者推一个 `v<版本>` 标签：先跑测试，再构建安装包并发布 Release。
- three.js 的 3D 首页，连同它的 WebView2 容器。

<!-- en -->

### New Features

- Minimize, maximize and close buttons at the window's top right. The "Window" section of the settings says what the close button does: hide the window, or quit.
- The language can follow the system, be Simplified Chinese or English, under "Language and appearance". It takes effect at once and is saved; the sidebar, the three pages, the tray menu and the notifications change with it.
- The appearance can follow the system, be light or dark. On Windows 11 22H2 and later the window is the system's acrylic; on earlier Windows it is the same layout in flat colors.
- The card at the foot of the sidebar shows the earbuds the tray follows, their connection and their charge, with a button that reads again now.
- Updates from inside the app: a look when it starts and every six hours while it runs. A newer version is downloaded in the background, with its progress in the sidebar above the device's card; once it is in, the app restarts into it when its window is away, waits for Restart when the window is open, and puts it in place as it quits. Before a restart it waits for security software to let go of the app's files; a restart that does not put the update in place is made once more, and then the installer on GitHub is pointed at. The "Updates" section of the settings turns the look off and checks on request.
- The look for an update, and its download, go by the proxy Windows' settings name, as a browser's traffic does, and follow one turned on or off while the app runs. Where GitHub cannot be reached, "Check now" says so and points at the network or the proxy.

### Improvements

- The interface was redone: a fixed sidebar at the left, the content scrolling on its own. The content follows the Vercel design rules. The settings page is rows of capsule controls.
- The charge on Home is drawn as rings: a grey track, a colored arc, and the battery's mark inside the ring. One ring for the left earbud and one for the right. The old charge bars are gone.
- Switching pages no longer flickers: each page keeps a layer of its own and stays mounted; the old one fades out and the new one fades in from blank.
- The charging case's charge shows only when the device reports it: Home has one more ring, and the charge text, the lowest charge, the state color and the low battery warning all count it; "Which battery" in the settings has "Case". When the device does not report the case, the interface has no case.
- Color is for states alone: connected green, charge low amber, under the line red, not connected grey, with the state written beside it.
- The tray: a left click opens the window; a right click opens the menu with Home, Devices, Settings, the current reading, Refresh now, Open at login, Restart and Quit.
- The tray icon was redrawn: three styles (percent, battery bar, signal bars), and two state drawings ("not connected", "connected with no reading") that use the earbud of the home page's rings.
- The app icon was redrawn: a battery seven tenths full, the earbud in it. The mark in the title bar is that earbud too.
- The settings page ends in one line: the version, the repository link and "Open-source licences". It opens a dialog listing EarBuddy (MIT), Lucide (ISC) and the two Noun Project icons (CC BY 3.0, with their makers and links).
- The settings page says where Windows keeps the charge and how a connection is told; "Copy diagnostics" on Home and on Devices.
- The interface's icons are eleven from [Lucide](https://lucide.dev).

### Bug Fixes

- The "Main window" button on the tray card did nothing.
- The state column of the devices table did not fit a low charge and ran into the charge column; it uses short words now.
- Earbuds that were connected showed no state: telling a connection now also looks at what Windows keeps elsewhere (the sound endpoint, the device container, the presence of the LE device). 

### Chores

- A Release carries the update archive and the manifest `latest.json` with the notes in Chinese and English; from this version on, the app downloads the next ones itself.
- `scripts/build-installer.ps1` builds the versioned installer `EarBuddy-Setup-<version>.exe` with its publisher set, and a portable zip beside it.
- The app icon can be generated again: `scripts/make-icon.cjs` writes `assets/mark.svg` from the earbud's outlines, and `scripts/render-icon.ps1` renders it to `assets/icon.png`.
- The documentation has a Chinese and an English copy: `README`, `CONTRIBUTING`, `CHANGELOG` and `THIRD_PARTY_NOTICES`, with a language switch and section links at the top.
- GitHub Actions: every commit runs `nsh check`, `nsh test` and `nsh build`. A release starts with "Run workflow" on the Actions page, or with a pushed `v<version>` tag: it runs the tests, builds the installer and publishes a Release.
- The three.js 3D home page, with its WebView2 container.

## [1.0.0] - 2026-12-04

<!-- zh -->

首个可用版本。
- 托盘图标三种样式（百分比、电量条、信号塔），颜色跟随任务栏的深浅，低电量变红并发 Windows 通知。
- 主窗口三个页面：首页、设备、设置；点托盘图标弹出状态卡片。
- Rust 模块读 Windows 记下的电量，不向耳机发指令。

<!-- en -->

The first usable release.
- A tray icon in three styles (percent, battery bar, signal bars) that takes the taskbar's color, turns red on a low charge and posts a Windows notification.
- A window with three pages: Home, Devices, Settings; the tray icon opened a status card.
- A Rust module reads the charge Windows keeps; no command goes to the earbuds.
