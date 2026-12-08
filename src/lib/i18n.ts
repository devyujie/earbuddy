import { locale } from "nsh";
import { settings } from "../state/settings";

/**
 * Whether the app is shown in Chinese, every other language reading English:
 * by the setting, which goes by Windows' own language when told to follow
 * it. The setting is read through its signal, so what is on screen follows a
 * change of it.
 */
export const zh = () => {
  const language = settings().language;
  return language === "zh" ? true : language === "en" ? false : /^zh\b/i.test(locale());
};

/** `zhText` in Chinese, `enText` in every other language. */
export function t(zhText: string, enText: string): string {
  return zh() ? zhText : enText;
}

/** A language's strings: the app's words once, with the English beside. */
export const strings = {
  appName: { zh: "EarBuddy", en: "EarBuddy" },
  home: { zh: "首页", en: "Home" },
  devices: { zh: "设备", en: "Devices" },
  settings: { zh: "设置", en: "Settings" },
  // The sidebar's three pages, as one list for screen readers.
  nav: { zh: "页面", en: "Pages" },
  // The search over the settings, at the top of the settings page.
  searchSettings: { zh: "搜索设置", en: "Search settings" },
  searchPlaceholder: { zh: "输入要找的设置…", en: "Type a setting…" },
  searchEmpty: { zh: "没有找到这样的设置", en: "No setting matches" },
  searchKeys: { zh: "↑↓ 选择 · 回车跳过去 · Esc 关闭", en: "↑↓ to move · Enter to go there · Esc to close" },
  quit: { zh: "退出", en: "Quit" },
  refresh: { zh: "立即刷新", en: "Refresh now" },
  connected: { zh: "已连接", en: "Connected" },
  disconnected: { zh: "未连接", en: "Not connected" },
  noBattery: { zh: "未上报电量", en: "No battery reported" },
  noDevices: { zh: "没有已配对的蓝牙耳机", en: "No paired Bluetooth devices" },
  noDevicesHint: { zh: "在 Windows 设置里配对耳机后，它会出现在这里。", en: "Pair a device in Windows settings and it shows up here." },
  noBluetooth: { zh: "此电脑的蓝牙不可用或已关闭", en: "Bluetooth is off or not available on this computer" },
  reading: { zh: "正在读取设备…", en: "Reading devices…" },
  left: { zh: "左耳", en: "Left" },
  right: { zh: "右耳", en: "Right" },
  battery: { zh: "电池", en: "Battery" },
  diagnose: { zh: "复制诊断信息", en: "Copy diagnostics" },
  diagnoseHint: {
    zh: "电量显示不对时，把 Windows 记录的每台设备的全部属性复制出来发给我，就能看出电量存在了哪里。",
    en: "When a charge looks wrong, copy what Windows keeps of every device in full, and it says where the charge was kept.",
  },
  restart: { zh: "重启 EarBuddy", en: "Restart EarBuddy" },
  trayIcon: { zh: "托盘图标", en: "Tray icon" },
  percent: { zh: "百分比", en: "Percent" },
  bar: { zh: "电量条", en: "Bar" },
  signal: { zh: "信号塔", en: "Signal" },
  whichBattery: { zh: "电量显示", en: "Charge shown" },
  lowest: { zh: "最低", en: "Lowest" },
  average: { zh: "平均", en: "Average" },
  eachEar: { zh: "单耳", en: "Each ear" },
  followDevice: { zh: "显示哪台设备", en: "Which device" },
  automaticDevice: { zh: "自动（连着的那台）", en: "Automatic (what is connected)" },
  refreshInterval: { zh: "刷新间隔", en: "Refresh interval" },
  refreshIntervalHint: { zh: "读的是 Windows 自己记下的电量，不会唤醒耳机。", en: "It reads what Windows already keeps and never wakes a device." },
  off: { zh: "不提醒", en: "Off" },
  lowWarning: { zh: "低电量提醒", en: "Low battery warning" },
  windowsNotify: { zh: "同时发 Windows 通知", en: "Also send a Windows notification" },
  showAtStart: { zh: "启动时打开窗口", en: "Open the window at start" },
  showAtStartHint: { zh: "关闭后，启动时只出现在托盘里。", en: "Off: it starts in the tray alone." },
  audioOnlyHint: { zh: "鼠标、键盘这类不显示。", en: "A mouse or a keyboard is left out." },
  audioOnlyHintAll: { zh: "鼠标、键盘这类也显示。", en: "A mouse or a keyboard is listed too." },
  openAtLoginHint: { zh: "登录 Windows 时自己启动。", en: "It starts itself when you sign in to Windows." },
  openUnavailableHint: { zh: "安装后才可以设置。", en: "(available once the app is installed)" },
  reset: { zh: "恢复默认", en: "Reset to defaults" },
  // How often Windows is read, beside the state at the title's right.
  readsEvery: { zh: "每 {n} 秒读取", en: "Reads every {n} s" },
  keptIn: { zh: "电量记在", en: "Charge kept in" },
  services: { zh: "有的服务", en: "Its services" },
  instance: { zh: "设备节点", en: "Device node" },
  lastConnected: { zh: "上次连接", en: "Last connected" },
  // As the sidebar card says it, with the moment: a label and its value in Chinese; a colon before it in English, where the moment may begin with "Yesterday,".
  sideLast: { zh: "上次连接 {time}", en: "Last connected: {time}" },
  never: { zh: "从未", en: "Never" },
  audioOnly: { zh: "仅显示耳机等音频设备", en: "Show audio devices only" },
  lowBattery: { zh: "耳机电量偏低", en: "Earbud battery is low" },
  notNotedYet: {
    zh: "通常要连上并播放几秒声音后才会出现；把耳机放回充电盒再取出，有时也有用。",
    en: "It usually appears after a few seconds of sound; putting the earbuds back in their case and out again can help too.",
  },
  everySeconds: { zh: "每 {n} 秒", en: "Every {n} s" },
  openAtLogin: { zh: "开机自动启动", en: "Open at login" },
  noPermission: { zh: "Windows 没有允许这个应用发送通知。", en: "Windows does not let this app notify." },
  batteryHint: {
    zh: "只有耳机已连接并且向 Windows 上报电量时才会显示百分比。",
    en: "A percentage shows only while a device is connected and reports its battery to Windows.",
  },
  // A connection, in a color and a word.
  noLink: { zh: "没有连接的耳机", en: "No earbuds connected" },
  waitingCharge: { zh: "已连接，等待电量", en: "Connected, waiting for charge" },
  linkBad: { zh: "已连接，电量低于提醒线", en: "Connected, charge under the line" },
  linkWarn: { zh: "已连接，电量偏低", en: "Connected, charge is low" },
  // Settings.
  appearance: { zh: "外观", en: "Appearance" },
  followSystem: { zh: "跟随系统", en: "Follow system" },
  light: { zh: "浅色", en: "Light" },
  dark: { zh: "深色", en: "Dark" },
  followDeviceHint: { zh: "选“自动”时，是当前连着、会上报电量的那一台。", en: "Automatic is what is connected and reports a charge." },
  trayIconSection: { zh: "托盘图标", en: "Tray icon" },
  style: { zh: "样式", en: "Style" },
  readSection: { zh: "读取", en: "Reading" },
  readEvery: { zh: "多久读一次", en: "How often to read" },
  startup: { zh: "启动", en: "Startup" },
  lookSection: { zh: "语言与外观", en: "Language and appearance" },
  language: { zh: "界面语言", en: "Language" },
  // Each language is named in itself, so someone who reads no Chinese finds it.
  chinese: { zh: "简体中文", en: "简体中文" },
  english: { zh: "English", en: "English" },
  trayPreviewTitle: { zh: "深色和浅色任务栏上各档电量的样子", en: "How each charge looks on a dark and on a light taskbar" },
  previewTurnsRed: { zh: "{n}% 变红", en: "{n}% turns red" },
  previewNoReading: { zh: "连着，没读数", en: "Connected, no reading" },
  lowShort: { zh: "偏低", en: "Low" },
  belowLine: { zh: "低于提醒线", en: "Below the line" },
  noReading: { zh: "还没有读到", en: "No reading yet" },
  notifyAllowed: { zh: "已获允许", en: "Allowed" },
  notifyOnceHint: { zh: "到达提醒线时发一条，充上电或断开后才会再次提醒。", en: "One when it reaches the line; it can warn again after a charge or a disconnect." },
  warningLine: { zh: "提醒线", en: "Warning line" },
  warningLineHint: { zh: "最低的那块电量降到这条线，托盘图标变红。", en: "When the lowest charge comes down to this line, the tray icon turns red." },
  audioOnlyShort: { zh: "只看音频设备", en: "Audio devices only" },
  repo: { zh: "GitHub 仓库", en: "GitHub repository" },
  // Home.
  noEarbuds: { zh: "还没有耳机", en: "No earbuds yet" },
  noEarbudsLede: { zh: "在 Windows 里配对耳机并连上，它就会出现在这里，电量每 {n} 秒读一次。", en: "Pair earbuds in Windows and connect them, and they show up here; the charge is read every {n} s." },
  pairedNote: { zh: "配对过但暂时没连着的耳机，会列在“设备”里。", en: "Earbuds that are paired and away for now are listed under Devices." },
  rescan: { zh: "重新扫描", en: "Rescan" },
  readDone: { zh: "已读取", en: "Read" },
  whatItReads: { zh: "EarBuddy 读的是什么", en: "What EarBuddy reads" },
  wherePair: { zh: "在哪里配对", en: "Where to pair" },
  wherePairText: { zh: "Windows 设置里的“蓝牙和其他设备”。", en: "Bluetooth and devices, in Windows Settings." },
  readWhere: { zh: "读哪里", en: "What is read" },
  readWhereText: { zh: "Windows 自己记下的电量，不向耳机发送指令。", en: "The charge Windows keeps itself; no command goes to the earbuds." },
  readHowOftenText: { zh: "每 {n} 秒一次，耳机休眠时也不去打扰它。", en: "Every {n} s, and a sleeping earbud is left alone." },
  supported: { zh: "支持哪些", en: "What is supported" },
  supportedText: { zh: "会上报电量的蓝牙耳机，经典蓝牙和低功耗蓝牙都行。", en: "Bluetooth earbuds that report a charge, over Classic and LE alike." },
  ledeWaiting: {
    zh: "耳机连着，但 Windows 还没有记下它的电量。把耳机放回充电盒再取出，或者播放几秒声音，通常就会读到。",
    en: "The earbuds are connected, but Windows has not noted a charge yet. Putting them back in the case and out again, or playing a few seconds of sound, usually does it.",
  },
  ledeBelow: { zh: "{part}只剩 {level}%，已经低于 {threshold}% 的提醒线。", en: "{part} has {level}% left, under the {threshold}% line." },
  ledeLow: { zh: "{part} {level}% 是最低的一块电量，再降一些就该充电了。", en: "{part} at {level}% is the lowest charge; a little lower and it is time to charge." },
  ledeFine: { zh: "{part} {level}% 是最低的一块电量，降到 {threshold}% 时会提醒。", en: "{part} at {level}% is the lowest charge; it warns at {threshold}%." },
  ledePlain: { zh: "{part} {level}% 是最低的一块电量。低电量提醒关着。", en: "{part} at {level}% is the lowest charge. The low battery warning is off." },
  howTold: { zh: "怎么判断已连接", en: "How a connection is told" },
  address: { zh: "设备地址", en: "Device address" },
  copiedShort: { zh: "已复制到剪贴板", en: "Copied to the clipboard" },
  // Devices.
  pairedCount: { zh: "配对过 {n} 台", en: "{n} paired" },
  pairedEarbuds: { zh: "这台电脑配对过的耳机", en: "Earbuds paired with this computer" },
  // What a row of the table opens: a dialog with all that was read of the device.
  details: { zh: "查看详情", en: "Details" },
  deviceDetails: { zh: "设备详情", en: "Device details" },
  thisReading: { zh: "这次读到的", en: "What was read" },
  readingKept: { zh: "Windows 把它的电量记在{where}，每 {n} 秒读一次。", en: "Windows keeps its charge in {where} and it is read every {n} s." },
  now: { zh: "现在", en: "Now" },
  // How a moment of today or of yesterday is named, before its time.
  today: { zh: "今天", en: "Today" },
  yesterday: { zh: "昨天", en: "Yesterday" },
  // The halves of a day, where the clock counts by twelves.
  am: { zh: "上午", en: "AM" },
  pm: { zh: "下午", en: "PM" },
  reportsWhenConnected: { zh: "连上后若上报电量，会显示在这里", en: "Its charge shows here once it reports one" },
  colDevice: { zh: "设备", en: "Device" },
  colState: { zh: "状态", en: "State" },
  colCharge: { zh: "电量", en: "Charge" },
  ledeAway: { zh: "耳机现在没有连着。上次连接 {time}。", en: "The earbuds are not connected now. Last connected: {time}." },
  copyFailedShort: { zh: "没能复制", en: "Not copied" },
  resetTitle: { zh: "恢复默认设置", en: "Reset to defaults" },
  // The sidebar's card, where the words have to be short.
  sideEmpty: { zh: "在 Windows 里配对耳机后，它会出现在这里。", en: "Pair earbuds in Windows and they show up here." },
  noReadingShort: { zh: "还没有读到电量。把耳机放回充电盒再取出，通常会读到。", en: "No charge read yet. Putting the earbuds back in the case and out again usually does it." },
  waitingShort: { zh: "等待电量", en: "Waiting for charge" },
  // The tray preview.
  darkTaskbar: { zh: "深色任务栏", en: "Dark taskbar" },
  lightTaskbar: { zh: "浅色任务栏", en: "Light taskbar" },
  // The window's own three buttons, and what its close button does.
  minimize: { zh: "最小化", en: "Minimize" },
  maximize: { zh: "最大化", en: "Maximize" },
  restore: { zh: "还原", en: "Restore" },
  close: { zh: "关闭", en: "Close" },
  windowSection: { zh: "窗口", en: "Window" },
  closeButton: { zh: "关闭按钮", en: "Close button" },
  closeButtonHint: {
    zh: "选“关闭主界面”时，点 × 只收起窗口，EarBuddy 继续在托盘里工作；选“退出”则结束程序。",
    en: "On Hide window, the × only puts the window away and EarBuddy stays in the tray; on Quit, the app ends.",
  },
  closeHide: { zh: "关闭主界面", en: "Hide window" },
  // The licences the settings page ends in.
  licences: { zh: "开源许可", en: "Open-source licences" },
  licencesCode: { zh: "本项目的代码", en: "This app's code" },
  licencesIcons: { zh: "界面图标", en: "Interface icons" },
  // Updates: the settings page's rows, and the sidebar's block above what the tray follows.
  updateSection: { zh: "更新", en: "Updates" },
  checkUpdates: { zh: "启动时检查更新", en: "Check for updates at startup" },
  checkUpdatesHint: {
    zh: "有新版本时在后台下载，下载完就换上；窗口开着的时候，等你点“重新启动”。",
    en: "A newer version is downloaded in the background and put in place then; while the window is open, it waits for Restart.",
  },
  updateVersion: { zh: "当前版本 {version}", en: "Version {version}" },
  checkNow: { zh: "检查更新", en: "Check now" },
  updateChecking: { zh: "正在检查更新…", en: "Checking…" },
  updateDownloading: { zh: "正在下载新版本 {version}", en: "Downloading version {version}" },
  updateDownloadingShort: { zh: "正在下载", en: "Downloading" },
  updateCurrent: { zh: "已是最新版本。", en: "This is the newest version." },
  updateReady: { zh: "新版本 {version} 已下载，重新启动后换上。", en: "Version {version} is downloaded and runs after a restart." },
  // As the sidebar's narrow block says it.
  updateReadyShort: { zh: "新版本 {version} 已下载", en: "Version {version} is downloaded" },
  updateManual: { zh: "有新版本 {version}，这里不能自己安装，请到 GitHub 下载。", en: "Version {version} is out. It cannot be installed from here; get it on GitHub." },
  updateManualShort: { zh: "有新版本 {version}", en: "Version {version} is out" },
  updateCheckFailed: { zh: "检查更新失败，稍后再试。", en: "The check failed. Try again later." },
  updateUnreached: { zh: "连不上 GitHub，看一下网络或代理，稍后再试。", en: "GitHub could not be reached. Check the network or the proxy, then try again." },
  updateDownloadFailed: { zh: "新版本没能下载完。", en: "The update did not finish downloading." },
  updateInstallFailed: { zh: "新版本没能换上，请到 GitHub 下载安装包。", en: "The update could not be put in place; get the installer on GitHub." },
  updateRestart: { zh: "重新启动", en: "Restart" },
  updateRestartVersion: { zh: "重启并更新到 {version}", en: "Restart to update to {version}" },
  updateGet: { zh: "去 GitHub 下载", en: "Get it on GitHub" },
  // The section the settings page ends in: the device the tray shows, and the report of every device in full.
  diagnosticsSection: { zh: "诊断", en: "Diagnostics" },
  // The usage record, as a heatmap at the foot of the home page.
  usageTitle: { zh: "使用记录", en: "Usage" },
  usageToday: { zh: "今天 {time}", en: "Today {time}" },
  usageLess: { zh: "少", en: "Less" },
  usageMore: { zh: "多", en: "More" },
  usageEmpty: { zh: "连上耳机后，这里记下每天用了多久。", en: "Connect the earbuds, and how long each day they were used is kept here." },
  durationUnder: { zh: "不到 1 分钟", en: "under a minute" },
  durationMinutes: { zh: "{n} 分钟", en: "{n} min" },
  durationHour: { zh: "{h} 小时", en: "{h} h" },
  durationHours: { zh: "{h} 小时 {m} 分", en: "{h} h {m} min" },
  // The heatmap's looks.
  heatmapSection: { zh: "热力图", en: "Heatmap" },
  heatmapColor: { zh: "颜色", en: "Color" },
  heatmapWeeks: { zh: "显示周标签", en: "Week labels" },
  heatmapMonths: { zh: "显示月份标签", en: "Month labels" },
  heatmapScale: { zh: "显示颜色指示器", en: "Color indicator" },
  themeDefault: { zh: "默认", en: "Default" },
  themeBlue: { zh: "蓝", en: "Blue" },
  themeOrange: { zh: "橙", en: "Orange" },
  themePurple: { zh: "紫", en: "Purple" },
  themeRed: { zh: "红", en: "Red" },
  // The window's panes, on Windows 11.
  paneSection: { zh: "面板", en: "Panels" },
  frost: { zh: "面板透明度", en: "Panel transparency" },
  frostHint: { zh: "Windows 11 的毛玻璃：往左更透，往右更实。", en: "Windows 11's frosted glass: left shows more of what is behind, right less." },
  retry: { zh: "重试", en: "Retry" },
} as const;

/** The months by their short English names, where a date is written in English. */
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** `strings[key]` in the app's language, `{n}` and `{ms}` filled in from `values`. */
export function s(key: keyof typeof strings, values?: Record<string, string | number>): string {
  const entry = strings[key];
  let text: string = zh() ? entry.zh : entry.en;
  for (const [name, value] of Object.entries(values ?? {})) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}
