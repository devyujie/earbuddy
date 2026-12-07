import { Clipboard } from "nsh";
import { Bluetooth, type Device } from "earbuddy-native";
import { s, t } from "../lib/i18n";

/** How Windows said that a device is connected, in words. */
export function connectionTold(device: Device): string {
  switch (device.connectedBy) {
    case "sound":
      return t("它的声音设备正在使用", "its sound endpoint is present");
    case "container":
      return t("Windows 把它记为已连接", "Windows marks it connected");
    case "present":
      return t("它的设备在电脑旁（低功耗蓝牙）", "it is present, by Bluetooth LE");
    case "driver":
      return t("它的驱动没有报告它断开", "its driver does not report it away");
    default:
      return t("没有看到它连接的迹象", "nothing says it is connected");
  }
}

/** Where Windows keeps a device's charge, in words; `none` when there is none kept. */
export function chargeKeptIn(device: Device): string {
  switch (device.batterySource) {
    case "device":
      return t("设备自己的属性里", "the device's own properties");
    case "handsFree":
      return t("免提通话记录里", "its hands-free record");
    case "other":
      return t("它的其他记录里", "one of its other records");
    default:
      return t("还没有记录", "not recorded yet");
  }
}

/** What a service node of a device is for, in words (as `Device.services` names them). */
export function serviceName(kind: string): string {
  switch (kind) {
    case "audio":
      return t("音频", "Audio");
    case "avrcp":
      return t("遥控", "Remote control");
    case "hands-free":
      return t("免提通话", "Hands-free");
    case "serial":
      return t("串口", "Serial");
    default:
      return t("其他", "Other");
  }
}

/**
 * What a reading says of one device, in a sentence or two: for the person
 * whose device shows no charge, or who wonders what became of it.
 */
export function explain(device: Device): string {
  if (device.connected === true && device.batteries.length > 0) return t("Windows 把它的电量记在", "Windows keeps its charge in") + chargeKeptIn(device) + t("。", ".");
  if (device.connected === true) {
    const notYet = t("已连接，但 Windows 还没有记下它的电量。", "Connected, but Windows has not noted a charge yet.");
    return `${notYet} ${s("notNotedYet")} (${t("连接依据：", "told by: ")}${connectionTold(device)})`;
  }
  if (device.connected === false) {
    return t("未连接。连上后，若耳机向 Windows 上报电量，会显示在这里。", "Not connected. Once it is, its charge shows here if it reports one to Windows.");
  }
  return t("Windows 没有说明它现在是否连接。", "Windows does not say whether it is connected now.");
}

/** What this machine's Windows says of every paired device, read in full. */
export function report(): Promise<string> {
  return Bluetooth.diagnose();
}

/** Puts the report on the clipboard; whether Windows says it took it. */
export async function copyReport(): Promise<boolean> {
  try {
    return (await Clipboard.writeText(await Bluetooth.diagnose())) !== "failed";
  } catch (error) {
    console.warn("report:", error);
    return false;
  }
}
