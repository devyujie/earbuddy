import { locale } from "nsh";
import { chosen } from "../state/settings";

/**
 * The app's words come in four languages: Chinese, English, Japanese and
 * Korean. Which one is shown is the setting's, which goes by Windows' own
 * language when told to follow it (one it does not have reads English). The
 * setting is read through its signal, so what is on screen follows a
 * change of it.
 */
export type Tongue = "zh" | "en" | "ja" | "ko";

/** The language a tag names among the app's: Chinese, Japanese or Korean where it starts so, English otherwise. */
const tongueOf = (tag: string): Tongue => (/^zh/i.test(tag) ? "zh" : /^ja/i.test(tag) ? "ja" : /^ko/i.test(tag) ? "ko" : "en");

/**
 * The language the app is shown in. It follows that setting alone, not the
 * settings as one record: every line of the app's words is read again as
 * the language changes, and none of them is when another setting does.
 */
export const tongue = (): Tongue => {
  const language = chosen.language();
  return language === "system" ? tongueOf(locale()) : language;
};

/** Whether the app is shown in Chinese: where, in English, a comma goes between a date and a time, and "Today" is capitalized. */
export const zh = (): boolean => tongue() === "zh";

/** The same words in the four languages, in the one shown. */
export function t(zhText: string, enText: string, jaText: string, koText: string): string {
  return { zh: zhText, en: enText, ja: jaText, ko: koText }[tongue()];
}

/** A line of the app's words: Chinese, English, Japanese, Korean. */
type Words = Record<Tongue, string>;
const w = (zh: string, en: string, ja: string, ko: string): Words => ({ zh, en, ja, ko });

/** The app's words once, in its four languages. */
export const strings = {
  appName: w("EarBuddy", "EarBuddy", "EarBuddy", "EarBuddy"),
  home: w("首页", "Home", "ホーム", "홈"),
  devices: w("设备", "Devices", "デバイス", "기기"),
  settings: w("设置", "Settings", "設定", "설정"),
  // The sidebar's pages, as one list for screen readers.
  nav: w("页面", "Pages", "ページ", "페이지"),
  // The about page: its name in the sidebar, and the one line said of the app, as each README says it too.
  about: w("关于", "About", "アプリについて", "정보"),
  tagline: w("耳机电量，一眼就知道。", "Your earbuds' battery, at a glance.", "イヤホンのバッテリー残量を、ひと目で。", "이어폰 배터리를 한눈에."),
  // The search over the settings, at the top of the settings page.
  searchSettings: w("搜索设置", "Search settings", "設定を検색", "설정 검색"),
  searchPlaceholder: w("搜索…", "Search…", "検索…", "검색…"),
  searchEmpty: w("没有找到这样的设置", "No setting matches", "該当する設定はありません", "맞는 설정이 없습니다"),
  searchKeys: w("↑↓ 选择 · 回车跳过去 · Esc 关闭", "↑↓ to move · Enter to go there · Esc to close", "↑↓ で選択 · Enter で移動 · Esc で閉じる", "↑↓ 선택 · Enter 이동 · Esc 닫기"),
  quit: w("退出", "Quit", "終了", "종료"),
  restart: w("重启 EarBuddy", "Restart EarBuddy", "EarBuddy を再起動", "EarBuddy 다시 시작"),
  refresh: w("立即刷新", "Refresh now", "今すぐ更新", "지금 새로 고침"),
  connected: w("已连接", "Connected", "接続済み", "연결됨"),
  disconnected: w("未连接", "Not connected", "未接続", "연결 안 됨"),
  noBattery: w("未上报电量", "No battery reported", "残量の報告なし", "잔량이 보고되지 않음"),
  noDevices: w("没有已配对的蓝牙耳机", "No paired Bluetooth devices", "ペアリング済みの Bluetooth デバイスはありません", "페어링된 Bluetooth 기기가 없습니다"),
  noDevicesHint: w("在 Windows 设置里配对耳机后，它会出现在这里。", "Pair a device in Windows settings and it shows up here.", "Windows の設定でイヤホンをペアリングすると、ここに表示されます。", "Windows 설정에서 기기를 페어링하면 여기에 표시됩니다."),
  noBluetooth: w("此电脑的蓝牙不可用或已关闭", "Bluetooth is off or not available on this computer", "この PC では Bluetooth がオフか、利用できません", "이 PC에서 Bluetooth가 꺼져 있거나 사용할 수 없습니다"),
  reading: w("正在读取设备…", "Reading devices…", "デバイスを読み込み中…", "기기를 읽는 중…"),
  left: w("左耳", "Left", "左", "왼쪽"),
  right: w("右耳", "Right", "右", "오른쪽"),
  battery: w("电池", "Battery", "電池", "배터리"),
  lowBattery: w("耳机电量偏低", "Earbud battery is low", "イヤホンの残量が少なくなっています", "이어폰 잔량이 부족합니다"),
  // A connection, in a color and a word.
  noLink: w("没有连接的耳机", "No earbuds connected", "接続中のイヤホンはありません", "연결된 이어폰이 없음"),
  waitingCharge: w("已连接，等待电量", "Connected, waiting for charge", "接続済み、残量を待っています", "연결됨, 잔량 대기 중"),
  linkBad: w("已连接，电量低于提醒线", "Connected, charge under the line", "接続済み、残量が警告線を下回っています", "연결됨, 잔량이 경고선 미만"),
  linkWarn: w("已连接，电量偏低", "Connected, charge is low", "接続済み、残量が少なめです", "연결됨, 잔량 부족"),
  // Settings.
  trayIcon: w("托盘图标", "Tray icon", "トレイ アイコン", "트레이 아이콘"),
  percent: w("百分比", "Percent", "数字", "백분율"),
  bar: w("电量条", "Bar", "バー", "막대"),
  signal: w("信号塔", "Signal", "電波", "신호"),
  whichBattery: w("显示哪个电量", "Which charge", "表示する残量", "표시할 잔량"),
  average: w("平均", "Average", "平均", "평균"),
  eachEar: w("最低", "Lowest", "最低", "최저"),
  followDevice: w("显示哪台设备的电量", "Which device's charge", "どのデバイスの残量を表示するか", "어느 기기의 잔량을 표시할지"),
  automaticDevice: w("自动", "Automatic", "自動", "자동"),
  readSection: w("读取", "Reading", "読み取り", "읽기"),
  readEvery: w("多久读一次", "How often to read", "読み取り間隔", "읽는 주기"),
  refreshInterval: w("刷新间隔", "Refresh interval", "更新間隔", "새로 고침 간격"),
  refreshIntervalHint: w("读的是 Windows 自己记下的电量，不会唤醒耳机。", "It reads what Windows already keeps and never wakes a device.", "Windows が記録した残量を読むだけで、イヤホンを起こすことはありません。", "Windows가 기록한 잔량을 읽을 뿐 기기를 깨우지 않습니다."),
  lowWarning: w("低电量提醒", "Low battery warning", "残量不足の警告", "저전량 경고"),
  warningLine: w("提醒线", "Warning line", "警告線", "경고선"),
  warningLineHint: w("电量降到这条线以下，托盘图标变红。", "Below this line the tray icon turns red.", "この線を下回ると、トレイ アイコンが赤くなります。", "이 선 아래로 떨어지면 트레이 아이콘이 빨개집니다."),
  off: w("不提醒", "Off", "オフ", "끄기"),
  windowsNotify: w("发 Windows 通知", "Windows notification", "Windows 通知", "Windows 알림"),
  notifyAllowed: w("已允许", "Allowed", "許可済み", "허용됨"),
  noPermission: w("Windows 没有允许发送通知。", "Windows does not allow notifications from this app.", "Windows がこのアプリの通知を許可していません。", "Windows에서 이 앱의 알림을 허용하지 않습니다."),
  notifyOnceHint: w("降到提醒线时通知一次，充电或断开后才会再次通知。", "Notifies once at the line, and again only after a charge or a disconnect.", "警告線に達したら一度だけ通知し、充電するか接続が切れるまでは再通知しません。", "경고선에 닿으면 한 번 알리고, 충전하거나 연결이 끊어져야 다시 알립니다."),
  startup: w("启动", "Startup", "起動", "시작"),
  openAtLogin: w("开机自动启动", "Open at login", "ログイン時に起動", "로그인 시 시작"),
  openUnavailableHint: w("安装后才可以设置。", "(available once the app is installed)", "インストール後に設定できます。", "(설치 후 설정할 수 있습니다)"),
  showAtStart: w("启动时打开窗口", "Open the window at start", "起動時にウィンドウを開く", "시작 시 창 열기"),
  lookSection: w("语言与外观", "Language and appearance", "言語と外観", "언어 및 모양"),
  language: w("界面语言", "Language", "表示言語", "표시 언어"),
  // Each language is named in itself, so someone who reads no other finds it.
  chinese: w("简体中文", "简体中文", "简体中文", "简体中文"),
  english: w("English", "English", "English", "English"),
  japanese: w("日本語", "日本語", "日本語", "日本語"),
  korean: w("한국어", "한국어", "한국어", "한국어"),
  followSystem: w("跟随系统", "Follow system", "システムに従う", "시스템에 맞추기"),
  appearance: w("外观", "Appearance", "外観", "모양"),
  light: w("浅色", "Light", "ライト", "밝게"),
  dark: w("深色", "Dark", "ダーク", "어둡게"),
  timeFormat: w("时间格式", "Time format", "時刻の形式", "시간 형식"),
  hoursSystem: w("跟随系统", "Follow system", "システムに従う", "시스템에 맞추기"),
  hours12: w("12 小时制", "12-hour", "12時間表記", "12시간제"),
  hours24: w("24 小时制", "24-hour", "24時間表記", "24시간제"),
  trayIconSection: w("托盘图标", "Tray icon", "トレイ アイコン", "트레이 아이콘"),
  style: w("图标样式", "Icon style", "アイコンのスタイル", "아이콘 스타일"),
  trayPreviewTitle: w("各档电量在深色、浅色任务栏上的样子", "How each charge looks on a dark and on a light taskbar", "各残量がダーク／ライトのタスクバーでどう見えるか", "각 잔량이 어두운 작업 표시줄과 밝은 작업 표시줄에서 보이는 모습"),
  previewTurnsRed: w("{n}% 变红", "{n}% turns red", "{n}% で赤くなります", "{n}%에서 빨간색"),
  previewNoReading: w("没读数", "No reading", "読み取りなし", "읽은 값 없음"),
  darkTaskbar: w("深色任务栏", "Dark taskbar", "ダーク", "다크"),
  lightTaskbar: w("浅色任务栏", "Light taskbar", "ライト", "라이트"),
  repo: w("GitHub 仓库", "GitHub repository", "GitHub リポジトリ", "GitHub 저장소"),
  reset: w("恢复默认", "Reset to defaults", "初期設定に戻す", "기본값으로 복원"),
  resetAskTitle: w("恢复默认设置？", "Reset to defaults?", "初期設定に戻しますか？", "기본값으로 복원할까요?"),
  resetAskBody: w("所有设置都会回到刚安装时的样子。", "Every setting goes back to what it was when EarBuddy was installed.", "すべての設定をインストール時の状態に戻します。", "모든 설정을 설치 직후의 상태로 되돌립니다."),
  confirmReset: w("确认恢复", "Reset", "戻す", "복원"),
  resetTitle: w("恢复默认设置", "Reset to defaults", "初期設定に戻します", "기본값으로 복원"),
  // How often Windows is read, beside the state at the title's right.
  readsEvery: w("每 {n} 秒读取", "Reads every {n} s", "{n} 秒ごとに読み込み", "{n}초마다 읽음"),
  // Sidebars and short words, where the room is small.
  lowShort: w("偏低", "Low", "少なめ", "낮음"),
  belowLine: w("低于提醒线", "Below the line", "警告線より下", "경고선 미만"),
  noReading: w("还没有读到", "No reading yet", "まだ読み取っていません", "아직 읽지 못함"),
  waitingShort: w("等待电量", "Waiting for charge", "残量を待っています", "잔량 대기"),
  sideEmpty: w("在 Windows 里配对耳机后，它会出现在这里。", "Pair earbuds in Windows and they show up here.", "Windows でイヤホンをペアリングすると、ここに表示されます。", "Windows 설정에서 이어폰을 페어링하면 여기에 표시됩니다."),
  noReadingShort: w("还没有读到电量。把耳机放回充电盒再取出，通常会读到。", "No charge read yet. Putting the earbuds back in the case and out again usually does it.", "まだ残量を読み取っていません。ケースに戻してから取り出すと、たいてい読み取れます。", "아직 잔량을 읽지 못했습니다. 충전 케이스에 넣었다가 다시 꺼내면 대개 읽힙니다."),
  // Home.
  noEarbuds: w("还没有耳机", "No earbuds yet", "イヤホンがまだありません", "아직 이어폰이 없음"),
  noEarbudsLede: w("在 Windows 里配对耳机并连上，它就会出现在这里，电量每 {n} 秒读一次。", "Pair earbuds in Windows and connect them, and they show up here; the charge is read every {n} s.", "Windows でイヤホンをペアリングして接続すると、ここに表示されます。残量は {n} 秒ごとに読み込みます。", "Windows에서 이어폰을 페어링해 연결하면 여기에 표시됩니다. 잔량은 {n}초마다 읽습니다."),
  pairedNote: w("配对过但暂时没连着的耳机，会列在“设备”里。", "Earbuds that are paired and away for now are listed under Devices.", "ペアリング済みで今は接続していないイヤホンは、「デバイス」に表示されます。", "페어링되었지만 지금 연결되지 않은 이어폰은 '기기'에 표시됩니다."),
  rescan: w("重新扫描", "Rescan", "再スキャン", "다시 검색"),
  readDone: w("已读取", "Read", "読み込み済み", "읽음"),
  whatItReads: w("EarBuddy 读的是什么", "What EarBuddy reads", "EarBuddy が読むもの", "EarBuddy가 읽는 것"),
  wherePair: w("在哪里配对", "Where to pair", "ペアリングの場所", "페어링 위치"),
  wherePairText: w("Windows 设置里的“蓝牙和其他设备”。", "Bluetooth and devices, in Windows Settings.", "Windows の設定の「Bluetooth とデバイス」。", "Windows 설정의 'Bluetooth 및 디바이스'."),
  readWhere: w("读哪里", "What is read", "読むもの", "읽을 대상"),
  readWhereText: w("Windows 自己记下的电量，不向耳机发送指令。", "The charge Windows keeps itself; no command goes to the earbuds.", "Windows が自分で記録した残量です。イヤホンにコマンドは送りません。", "Windows가 직접 기록한 잔량입니다. 이어폰에 명령을 보내지 않습니다."),
  readHowOftenText: w("每 {n} 秒一次，耳机休眠时也不去打扰它。", "Every {n} s, and a sleeping earbud is left alone.", "{n} 秒ごとです。スリープ中のイヤホンはそのままにします。", "{n}초마다 읽으며, 자고 있는 이어폰은 건드리지 않습니다."),
  supported: w("支持哪些", "What is supported", "対応する機種", "지원 대상"),
  supportedText: w("会上报电量的蓝牙耳机，经典蓝牙和低功耗蓝牙都行。", "Bluetooth earbuds that report a charge, over Classic and LE alike.", "残量を報告する Bluetooth イヤホンです。Classic も LE も対応します。", "잔량을 보고하는 Bluetooth 이어폰으로, Classic과 LE 모두 지원합니다."),
  batteryHint: w("只有耳机已连接并且向 Windows 上报电量时才会显示百分比。", "A percentage shows only while a device is connected and reports its battery to Windows.", "接続中で、Windows に残量を報告しているときだけパーセントが表示されます。", "연결되어 있고 Windows에 잔량을 보고할 때만 백분율이 표시됩니다."),
  notNotedYet: w("通常要连上并播放几秒声音后才会出现；把耳机放回充电盒再取出，有时也有用。", "It usually appears after a few seconds of sound; putting the earbuds back in their case and out again can help too.", "接続して数秒間音を再生すると表示されるのが普通です。イヤホンをケースに戻してからもう一度取り出すと表示されることもあります。", "보통 연결 뒤 몇 초간 소리를 재생하면 나타납니다. 이어폰을 충전 케이스에 넣었다가 다시 꺼내면 나타나기도 합니다."),
  ledeWaiting: w("耳机连着，但 Windows 还没有记下它的电量。把耳机放回充电盒再取出，或者播放几秒声音，通常就会读到。", "The earbuds are connected, but Windows has not noted a charge yet. Putting them back in the case and out again, or playing a few seconds of sound, usually does it.", "イヤホンは接続されていますが、Windows はまだ残量を記録していません。ケースに戻してから取り出すか、数秒間音を再生すると、たいてい読み取れます。", "이어폰이 연결되어 있지만 Windows가 아직 잔량을 기록하지 않았습니다. 충전 케이스에 넣었다가 다시 꺼내거나 몇 초간 소리를 재생하면 대개 읽힙니다."),
  // What stands under the title: the charges, then how the lowest of them stands.
  chargeAverage: w("平均电量 {level}%", "Average charge {level}%", "平均残量 {level}%", "평균 잔량 {level}%"),
  chargeWhole: w("电量 {level}%", "Charge {level}%", "残量 {level}%", "잔량 {level}%"),
  ledeFine: w("{charge}。降到 {threshold}% 时会提醒。", "{charge}. It warns when a charge comes down to {threshold}%.", "{charge}。{threshold}% まで下がると知らせます。", "{charge}. {threshold}%까지 떨어지면 알려 줍니다."),
  ledePlain: w("{charge}。", "{charge}.", "{charge}。", "{charge}."),
  ledeLow: w("{charge}，电量偏低，可以充电了。", "{charge}: the charge is low; time to charge.", "{charge}。残量が少なくなっています。そろそろ充電してください。", "{charge}. 잔량이 부족합니다. 충전하시는 게 좋습니다."),
  ledeBelow: w("{charge}，已经低于 {threshold}%，该充电了。", "{charge}: under the line of {threshold}%; charge now.", "{charge}。{threshold}% を下回りました。充電してください。", "{charge}. {threshold}% 미만입니다. 충전해 주세요."),
  ledeAway: w("耳机现在没有连着。上次连接 {time}。", "The earbuds are not connected now. Last connected: {time}.", "イヤホンは今接続されていません。最終接続は {time} です。", "이어폰이 지금 연결되어 있지 않습니다. 마지막 연결: {time}."),
  // Devices.
  pairedCount: w("配对过 {n} 台", "{n} paired", "{n} 台とペアリング済み", "{n}대 페어링됨"),
  pairedEarbuds: w("这台电脑配对过的耳机", "Earbuds paired with this computer", "この PC とペアリングしたイヤホン", "이 PC와 페어링한 이어폰"),
  details: w("查看详情", "Details", "詳細", "자세히"),
  deviceDetails: w("设备详情", "Device details", "デバイスの詳細", "기기 상세"),
  thisReading: w("这次读到的", "What was read", "読み取った内容", "읽은 내용"),
  readingKept: w("Windows 把它的电量记在{where}，每 {n} 秒读一次。", "Windows keeps its charge in {where} and it is read every {n} s.", "Windows は残量を{where}に記録します。{n} 秒ごとに読み込みます。", "Windows가 잔량을 {where}에 기록하며, {n}초마다 읽습니다."),
  now: w("现在", "Now", "現在", "지금"),
  keptIn: w("电量记在", "Charge kept in", "残量の記録先", "잔량 기록 위치"),
  services: w("有的服务", "Its services", "サービス", "서비스"),
  instance: w("设备节点", "Device node", "デバイス ノード", "기기 노드"),
  reportsWhenConnected: w("连接并上报电量后显示在这里", "Shows once connected and reporting a charge", "接続して残量を報告すると表示されます", "연결되고 잔량을 보고하면 표시됩니다"),
  colDevice: w("设备", "Device", "デバイス", "기기"),
  colState: w("状态", "State", "状態", "상태"),
  colCharge: w("电量", "Charge", "残量", "잔량"),
  howTold: w("怎么判断已连接", "How a connection is told", "接続の判定方法", "연결 판정 방법"),
  address: w("设备地址", "Device address", "デバイスのアドレス", "기기 주소"),
  lastConnected: w("上次连接", "Last connected", "最終接続", "마지막 연결"),
  // As the sidebar card says it, with the moment: a label and its value in Chinese; a colon before it elsewhere, where the moment may begin with "Yesterday,".
  sideLast: w("上次连接 {time}", "Last connected: {time}", "最終接続: {time}", "마지막 연결: {time}"),
  // How a moment of today or of yesterday is named, before its time; the word for never; and the halves of a day, where the clock counts by twelves.
  never: w("从未", "Never", "なし", "없음"),
  today: w("今天", "Today", "今日", "오늘"),
  yesterday: w("昨天", "Yesterday", "昨日", "어제"),
  am: w("上午", "AM", "午前", "오전"),
  pm: w("下午", "PM", "午後", "오후"),
  // Copies.
  copiedShort: w("已复制到剪贴板", "Copied to the clipboard", "クリップボードにコピーしました", "클립보드에 복사됨"),
  copyFailedShort: w("没能复制", "Not copied", "コピーできませんでした", "복사하지 못함"),
  // The window's own three buttons, and what its close button does.
  minimize: w("最小化", "Minimize", "最小化", "최소화"),
  maximize: w("最大化", "Maximize", "最大化", "최대화"),
  restore: w("还原", "Restore", "元に戻す", "이전 크기로"),
  close: w("关闭", "Close", "閉じる", "닫기"),
  windowSection: w("窗口", "Window", "ウィンドウ", "창"),
  closeButton: w("关闭按钮", "Close button", "閉じるボタン", "닫기 버튼"),
  closeButtonHint: w("“留在托盘”只收起窗口，EarBuddy 继续在后台运行；“退出”则结束程序。", "Stay in tray only hides the window and EarBuddy keeps running; Quit ends it.", "「トレイに残す」ではウィンドウをしまうだけで EarBuddy は動き続けます。「終了」ではアプリが終わります。", "'트레이에 남기기'는 창만 숨기고 EarBuddy는 계속 실행됩니다. '종료'는 앱을 끝냅니다."),
  closeHide: w("留在托盘", "Stay in tray", "トレイに残す", "트레이에 남기기"),
  // The usage record, as a heatmap at the foot of the home page.
  usageTitle: w("使用记录", "Usage", "使用履歴", "사용 기록"),
  usageToday: w("今天 {time}", "Today {time}", "今日 {time}", "오늘 {time}"),
  usageLess: w("少", "Less", "少", "적음"),
  usageMore: w("多", "More", "多", "많음"),
  usageEmpty: w("连上耳机后，这里记下每天用了多久。", "Connect the earbuds, and how long each day they were used is kept here.", "イヤホンを接続すると、その日に使った時間をここに記録します。", "이어폰을 연결하면 날마다 얼마나 썼는지 여기에 기록됩니다."),
  // How long a stretch of use reads in words.
  durationUnder: w("不到 1 分钟", "under a minute", "1 分未満", "1분 미만"),
  durationMinutes: w("{n} 分钟", "{n} min", "{n} 分", "{n}분"),
  durationHour: w("{h} 小时", "{h} h", "{h} 時間", "{h}시간"),
  durationHours: w("{h} 小时 {m} 分", "{h} h {m} min", "{h} 時間 {m} 分", "{h}시간 {m}분"),
  // The heatmap's looks.
  heatmapSection: w("热力图", "Heatmap", "ヒートマップ", "히트맵"),
  heatmapColor: w("颜色", "Color", "色", "색상"),
  heatmapWeeks: w("显示星期", "Weekdays", "曜日を表示", "요일 표시"),
  heatmapMonths: w("显示月份", "Months", "月を表示", "월 표시"),
  heatmapScale: w("显示颜色图例", "Legend", "凡例を表示", "색상 범례"),
  themeDefault: w("默认", "Default", "デフォルト", "기본"),
  themeBlue: w("蓝", "Blue", "青", "파랑"),
  themeOrange: w("橙", "Orange", "オレンジ", "주황"),
  themePurple: w("紫", "Purple", "紫", "보라"),
  themeRed: w("红", "Red", "赤", "빨강"),
  // The licences, as the about page's link names them.
  licences: w("开源许可", "Open-source licences", "オープンソース ライセンス", "오픈소스 라이선스"),
  licencesCode: w("本项目的代码", "This app's code", "このアプリのコード", "이 앱의 코드"),
  licencesIcons: w("界面图标", "Interface icons", "インターフェースのアイコン", "인터페이스 아이콘"),
  // Updates: the about page's button and what came of a look, the settings page's row, and the sidebar's block above what the tray follows.
  updateSection: w("更新", "Updates", "更新", "업데이트"),
  checkUpdates: w("启动时检查更新", "Check for updates at startup", "起動時に更新を確認", "시작 시 업데이트 확인"),
  updateVersion: w("当前版本 {version}", "Version {version}", "現在のバージョン {version}", "현재 버전 {version}"),
  checkNow: w("检查更新", "Check now", "今すぐ確認", "지금 확인"),
  updateChecking: w("正在检查更新…", "Checking…", "確認中…", "확인 중…"),
  updateDownloading: w("正在下载新版本 {version}", "Downloading version {version}", "新しいバージョン {version} をダウンロード中", "새 버전 {version} 내려받는 중"),
  updateDownloadingShort: w("正在下载", "Downloading", "ダウンロード中", "내려받는 중"),
  updateCurrent: w("已是最新版本。", "This is the newest version.", "最新のバージョンです。", "최신 버전입니다."),
  updateReady: w("新版本 {version} 已下载，重启后生效。", "Version {version} is downloaded and takes effect after a restart.", "新しいバージョン {version} をダウンロードしました。再起動すると有効になります。", "새 버전 {version}을 내려받았습니다. 다시 시작하면 적용됩니다."),
  // As the sidebar's narrow block says it.
  updateReadyShort: w("新版本 {version} 已下载", "Version {version} is downloaded", "新しいバージョン {version} をダウンロード済み", "새 버전 {version} 내려받음"),
  updateManual: w("有新版本 {version}，请到 GitHub 下载。", "Version {version} is out; get it on GitHub.", "新しいバージョン {version} があります。GitHub からダウンロードしてください。", "새 버전 {version}이 있습니다. GitHub에서 내려받아 주세요."),
  updateManualShort: w("有新版本 {version}", "Version {version} is out", "新しいバージョン {version}", "새 버전 {version}"),
  // One word for a look that did not go through, whether the source was not reached or refused: it is the look that failed, and one thing is to be done about it.
  updateCheckFailed: w("检查更新失败，稍后再试。", "The check failed. Try again later.", "確認できませんでした。あとでもう一度お試しください。", "확인하지 못했습니다. 나중에 다시 시도하세요."),
  updateDownloadFailed: w("新版本没能下载完。", "The update did not finish downloading.", "ダウンロードが最後まで完了しませんでした。", "내려받기를 끝내지 못했습니다."),
  updateInstallFailed: w("新版本没能装上，请到 GitHub 下载安装包。", "The update could not be put in place; get the installer on GitHub.", "新しいバージョンに切り替えられませんでした。GitHub からインストーラーをダウンロードしてください。", "새 버전으로 바꾸지 못했습니다. GitHub에서 설치 파일을 내려받으세요."),
  updateRestart: w("重新启动", "Restart", "再起動", "다시 시작"),
  // While the restart that was asked for is waited for: something may still hold the files for a moment.
  updateRestarting: w("正在重新启动…", "Restarting…", "再起動しています…", "다시 시작하는 중…"),
  updateRestartVersion: w("重启并更新到 {version}", "Restart to update to {version}", "再起動して {version} に更新", "다시 시작해 {version}(으)로 업데이트"),
  updateGet: w("去 GitHub 下载", "Get it on GitHub", "GitHub でダウンロード", "GitHub에서 내려받기"),
  retry: w("重试", "Retry", "再試行", "다시 시도"),
  // The section the settings page ends in: the report of every device in full.
  diagnosticsSection: w("诊断", "Diagnostics", "診断", "진단"),
  diagnose: w("复制诊断信息", "Copy diagnostics", "診断情報をコピー", "진단 정보 복사"),
  diagnoseAskTitle: w("复制诊断信息？", "Copy diagnostics?", "診断情報をコピーしますか？", "진단 정보를 복사할까요?"),
  diagnoseAskBody: w("将复制 EarBuddy 的版本、当前设置、Windows 版本，以及各设备的连接和电量、蓝牙适配器和驱动。不会复制电脑名、用户名和任何文件；设备地址会替换成占位值，设备名称会保留。", "It copies EarBuddy's version, your settings, the Windows version, each device's connection and charge, and the Bluetooth adapter and its driver. It takes no computer name, user name or file. Device addresses are replaced by placeholders; device names are kept.", "EarBuddy のバージョン、現在の設定、Windows のバージョン、各デバイスの接続状態と残量、Bluetooth アダプターとドライバーをコピーします。コンピューター名、ユーザー名、ファイルは含まれません。デバイスの Bluetooth アドレスは置き換えられ、デバイス名はそのまま残ります。", "EarBuddy 버전, 현재 설정, Windows 버전, 각 기기의 연결 상태와 잔량, Bluetooth 어댑터와 드라이버를 복사합니다. 컴퓨터 이름, 사용자 이름, 어떤 파일도 포함되지 않습니다. 기기의 Bluetooth 주소는 임시 값으로 바뀌고 기기 이름은 그대로 남습니다."),
  cancel: w("取消", "Cancel", "キャンセル", "취소"),
  confirmCopy: w("确认复制", "Copy", "コピー", "복사"),
} as const;

/** The words of every language, for a place that answers to each of them in its own way (the search's keywords). */
export const words = (line: (typeof strings)[keyof typeof strings]): Words => line;

/** The months by their short English names, where a date is written in English. */
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** The days of the week by their short names, Monday first: English writes them out; Chinese, Japanese and Korean each have one sign. */
export const WEEKDAYS: Record<Tongue, readonly string[]> = {
  zh: ["一", "二", "三", "四", "五", "六", "日"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ja: ["月", "火", "水", "木", "金", "土", "日"],
  ko: ["월", "화", "수", "목", "금", "토", "일"],
};

/** `strings[key]` in the app's language, `{n}` and the other names filled in from `values`. */
export function s(key: keyof typeof strings, values?: Record<string, string | number>): string {
  const entry = strings[key];
  let text: string = entry[tongue()];
  for (const [name, value] of Object.entries(values ?? {})) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}
