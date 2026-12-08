import { appInfo, Clipboard, locale, localeSettings, platform } from "nsh";
import { runningPackage, shellInfo } from "nsh/updater";
import { Bluetooth, System, type Device } from "earbuddy-native";
import { s, t, tongue } from "../lib/i18n";
import { momentText } from "../lib/moment";
import { notifyPermission } from "./monitor";
import { settings } from "./settings";

/**
 * What the app knows of itself and of what it reads, in words: for the
 * person whose device shows no charge (what a reading says of it), and for
 * whoever looks into a report of it (everything below, on the clipboard).
 */

/** How Windows said that a device is connected, in words. */
export function connectionTold(device: Device): string {
  switch (device.connectedBy) {
    case "sound":
      return t("它的声音设备正在使用", "its sound endpoint is present", "サウンド エンドポイントがある", "사운드 엔드포인트가 있음");
    case "container":
      return t("Windows 把它记为已连接", "Windows marks it connected", "Windows が接続済みとしています", "Windows가 연결된 것으로 표시");
    case "present":
      return t("它的设备在电脑旁（低功耗蓝牙）", "it is present, by Bluetooth LE", "デバイスが近くにあります（Bluetooth LE）", "기기가 가까이에 있습니다 (Bluetooth LE)");
    case "driver":
      return t("它的驱动没有报告它断开", "its driver does not report it away", "ドライバーは切断を報告していません", "드라이버가 끊어졌다고 보고하지 않음");
    default:
      return t("没有看到它连接的迹象", "nothing says it is connected", "接続を示すものがありません", "연결된 흔적이 없습니다");
  }
}

/** Where Windows keeps a device's charge, in words; `none` when there is none kept. */
export function chargeKeptIn(device: Device): string {
  switch (device.batterySource) {
    case "device":
      return t("设备自己的属性里", "the device's own properties", "デバイス自身のプロパティ", "기기 자체의 속성");
    case "handsFree":
      return t("免提通话记录里", "its hands-free record", "ハンズフリーの記録", "핸즈프리 기록");
    case "other":
      return t("它的其他记录里", "one of its other records", "ほかの記録", "다른 기록");
    default:
      return t("还没有记录", "not recorded yet", "まだ記録されていません", "아직 기록되지 않음");
  }
}

/** What a service node of a device is for, in words (as `Device.services` names them). */
export function serviceName(kind: string): string {
  switch (kind) {
    case "audio":
      return t("音频", "Audio", "オーディオ", "오디오");
    case "avrcp":
      return t("遥控", "Remote control", "リモコン", "리모컨");
    case "hands-free":
      return t("免提通话", "Hands-free", "ハンズフリー通話", "핸즈프리 통화");
    case "serial":
      return t("串口", "Serial", "シリアル", "시리얼");
    default:
      return t("其他", "Other", "その他", "기타");
  }
}

/** The words of a list as the language joins them: ",", "、", " · ". */
export const listJoin = (): string => t("、", ", ", "、", ", ");
/** The word for nothing in a list. */
export const noneOf = (): string => t("无", "none", "なし", "없음");

/** What a reading says of one device, in a sentence or two: for the person whose device shows no charge, or who wonders what became of it. */
export function explain(device: Device): string {
  if (device.connected === true && device.batteries.length > 0) return t("Windows 把它的电量记在{where}。", "Windows keeps its charge in {where}.", "Windows は残量を{where}に記録しています。", "Windows가 잔량을 {where}에 기록합니다.").replace("{where}", chargeKeptIn(device));
  if (device.connected === true) {
    const notYet = t("已连接，但 Windows 还没有记下它的电量。", "Connected, but Windows has not noted a charge yet.", "接続されていますが、Windows はまだ残量を記録していません。", "연결되어 있지만 Windows가 아직 잔량을 기록하지 않았습니다.");
    return `${notYet} ${s("notNotedYet")} (${t("连接依据：", "told by: ", "接続の判定: ", "연결 판정: ")}${connectionTold(device)})`;
  }
  if (device.connected === false) return t("未连接。连上后，若耳机向 Windows 上报电量，会显示在这里。", "Not connected. Once it is, its charge shows here if it reports one to Windows.", "未接続です。接続してイヤホンが Windows に残量を報告すると、ここに表示されます。", "연결되지 않았습니다. 연결 뒤 이어폰이 Windows에 잔량을 보고하면 여기에 표시됩니다.");
  return t("Windows 没有说明它现在是否连接。", "Windows does not say whether it is connected now.", "Windows は今接続しているかどうかを示していません。", "Windows가 지금 연결되어 있는지 알려 주지 않습니다.");
}

/** Whether the address of a proxy is this computer's own (`http://127.0.0.1:7890`), which a report may name: any other names a network of someone's, and is said of only as set. */
const ownComputer = (address: string): boolean => /^http:\/\/(127\.\d+\.\d+\.\d+|\[::1\]|localhost)[:/]/.test(address);

/** The way the update goes now, as the system names it: through its proxy where it names one, and straight out where none. */
export function proxyLine(): string {
  return System.proxy() === "" ? s("wayDirect") : s("wayProxy");
}

/**
 * How the last check for an update went, in words: whether it went through,
 * and where the proxy did not answer, that it went straight out after. The
 * way is the Rust side's word (`went`), told once a request is over, so that
 * a way which got no answer is not said to have reached.
 */
export function routeLine(went: string = System.updateRoute()): string {
  switch (went) {
    case "proxy":
    case "direct":
      return s("routeDone");
    case "proxy then direct":
      return s("routeFallback");
    case "direct, not reached":
    case "neither reached":
      return s("routeFailed");
    default:
      return s("routeUnknown");
  }
}

/** The network as a report says of it: the proxy the system names (named by its address where that is this computer's own; any other is the name of someone's network, and is said only to be set) and how the last request went. */
function networkLine(): string {
  const proxy = System.proxy();
  const set = proxy === "" ? "none" : ownComputer(proxy) ? proxy : "set (its address is not shown)";
  const went = System.updateRoute();
  return `network: proxy ${set}; last request ${went === "" ? "none" : went}`;
}

/** The app's settings as a report says them, in the words of the system's languages: which are fixed, and one that tells of a device (the one the tray follows) said to be set or not, never which. */
function settingsLine(): string {
  const config = settings();
  const { pinnedDevice, ...rest } = config;
  return JSON.stringify({ ...rest, pinnedDevice: pinnedDevice === null ? "none" : "set (its address is not shown)" });
}

/**
 * Everything a report says of the app and of the computer it runs on,
 * before what Windows says of the devices: the versions, the system, the
 * settings and what the app has of the system. Nothing in it is a name, a
 * folder or an address of the person's; see `Bluetooth.diagnose` for the
 * devices half.
 */
export function about(): string {
  const version = appInfo().version ?? "unknown";
  let running = "the app as installed";
  let runtime = "unknown";
  try {
    const shell = shellInfo();
    runtime = shell.nshVersion;
    const pack = runningPackage();
    running = pack === null ? `the app as installed (build ${shell.build})` : `package build ${pack.build} of the code, on the app's build ${shell.build}`;
  } catch {
    // Where nothing can be asked of the runtime (a development run), the version alone is said.
  }
  const number = System.windowsBuild();
  const build = number === 0 ? "" : ` (build ${number})`;
  const system = localeSettings();
  const fixed = settings().hours;
  return [
    `EarBuddy ${version} · ${running} · built with nsh ${runtime}`,
    `Windows ${platform.version}${build} · ${platform.os} · locale ${locale()} · time zone ${system.timeZone} · hours ${fixed === "system" ? system.hourCycle : fixed} · interface ${tongue()}`,
    `settings: ${settingsLine()}`,
    `notifications: ${notifyPermission()}`,
    networkLine(),
    `made ${momentText(Math.floor(Date.now() / 1000))}`,
  ].join("\n");
}

/** What this machine's Windows says of the app and of every paired device, in full. */
export async function report(): Promise<string> {
  return `${about()}\n\n${await Bluetooth.diagnose()}`;
}

/** Puts the report on the clipboard; whether Windows says it took it. */
export async function copyReport(): Promise<boolean> {
  try {
    return (await Clipboard.writeText(await report())) !== "failed";
  } catch (error) {
    console.warn("report:", error);
    return false;
  }
}
