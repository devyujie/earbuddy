import { computed, effect, signal, Notifications, type Accessor, type NotificationPermission } from "nsh";
import { Bluetooth, Output, type Desktop, type Device, type Loudness, type Snapshot } from "earbuddy-native";
import type { TrayState } from "../lib/trayIcons";
import { s } from "../lib/i18n";
import { chosen, type Settings } from "./settings";

type Role = "left" | "right" | "unnamed";

/** The lowest of a device's charges; `null` when none is reported. */
export function lowestOf(device: Device): number | null {
  const levels = device.batteries.map((battery) => battery.level);
  return levels.length === 0 ? null : Math.min(...levels);
}

/** What a battery is called: the app's word for its part, else the device's own name. */
export function roleLabel(role: Role, name: string | null | undefined): string {
  if (role === "left") return s("left");
  if (role === "right") return s("right");
  return name ?? s("battery");
}

/** One battery as text: "左耳 80%". */
export function batteryLabel(name: string | null | undefined, role: Role, level: number): string {
  return `${roleLabel(role, name)} ${level}%`;
}

/** A device's charge as text: "左耳 80% · 右耳 75%". */
export function batteryText(device: Device): string {
  if (device.connected !== true) return s("disconnected");
  const list = device.batteries;
  if (!device.reportsBattery || list.length === 0) return s("noBattery");
  return list.map((battery) => batteryLabel(battery.name, battery.role, battery.level)).join(" · ");
}

/** What the tray follows, in words for the line beside a device's name: the average where there are two to average (the home page draws one ring then), else every charge of it. */
export function chargeText(device: Device): string {
  if (device.connected !== true || device.batteries.length < 2) return batteryText(device);
  return s("chargeAverage", { level: levelOf(device) ?? 0 });
}

/** The charge that stands for a device: the average of its batteries, rounded; `null` when it reports none. */
export function levelOf(device: Device): number | null {
  const all = device.batteries.map((battery) => battery.level);
  if (all.length === 0) return null;
  return Math.round(all.reduce((sum, level) => sum + level, 0) / all.length);
}

/** How a charge stands: enough, low, under the line, or not read. */
export type LevelState = "ok" | "warn" | "bad" | "none";

/**
 * The two lines a charge is read against: red at `bad` and under, amber up
 * to `warn`. With the warning off they are 15 and 30: colored still, and
 * nothing is sent.
 */
export function lines(threshold: number): { bad: number; warn: number } {
  return threshold > 0 ? { bad: threshold, warn: threshold + 10 } : { bad: 15, warn: 30 };
}

/** How a charge stands against the lines. */
export function stateOf(level: number | null, threshold: number): LevelState {
  if (level === null) return "none";
  const { bad, warn } = lines(threshold);
  return level <= bad ? "bad" : level <= warn ? "warn" : "ok";
}

/**
 * A device's connection in a color and a word; the word says what the color
 * only suggests. `short` picks the words that fit the sidebar's width.
 */
export function linkOf(device: Device | null, threshold: number, short = false): { tone: LevelState; text: string } {
  if (device === null) return { tone: "none", text: s("noLink") };
  if (device.connected !== true) return { tone: "none", text: s("disconnected") };
  const batteries = device.batteries;
  if (batteries.length === 0) return { tone: "warn", text: short ? s("waitingShort") : s("waitingCharge") };
  const states = batteries.map((battery) => stateOf(battery.level, threshold));
  if (states.includes("bad")) return { tone: "bad", text: short ? s("belowLine") : s("linkBad") };
  if (states.includes("warn")) return { tone: "warn", text: short ? s("lowShort") : s("linkWarn") };
  return { tone: "ok", text: s("connected") };
}

/** What the tray shows, decided from the devices and the settings. */
export interface TrayStatus {
  state: TrayState;
  level: number | null;
  device: Device | null;
  /** What the pointer resting on the icon reads after the app's name; empty while nothing is read. */
  tooltip: string;
}

/** Shown before the first reading arrives: no device missing, and nothing claimed. */
const WAITING: TrayStatus = { state: "waiting", level: null, device: null, tooltip: "" };

/** `read` is false until Rust has read the devices once. */
function trayStatusFor(devices: Device[], pinnedDevice: string | null, read = true): TrayStatus {
  if (!read) return WAITING;
  const pinned = pinnedDevice ? devices.find((device) => device.id === pinnedDevice) : undefined;
  const connected = devices.filter((device) => device.connected === true);
  // The device the user chose, else what is connected and says its charge, else what is connected, else the first there is.
  const device = pinned ?? connected.find((item) => item.batteries.length > 0) ?? connected[0] ?? devices[0] ?? null;
  if (!device) return { state: "none", level: null, device: null, tooltip: s("noDevices") };
  if (device.connected !== true) return { state: "away", level: null, device, tooltip: `${device.name} · ${s("disconnected")}` };
  const level = levelOf(device);
  // What is said beside the name is the device's charges as it reports them, in both cases.
  const tooltip = `${device.name} · ${batteryText(device)}`;
  if (level === null) return { state: "unknown", level: null, device, tooltip };
  return { state: "level", level, device, tooltip };
}

/** `read` is false until Rust has read the devices once. */
export function trayStatus(devices: Device[], config: Settings, read = true): TrayStatus {
  return trayStatusFor(devices, config.pinnedDevice, read);
}

/** Green in the two taskbars, for a device that is connected: the interface's own color for a charge that is enough. */
const GREEN = { light: "#1e9e3e", dark: "#30d158" } as const;

/** The icon's color on the taskbar: the taskbar's own text; red when the charge warns, green when the device is connected and says no charge. */
export function trayColor(status: TrayStatus, config: Settings, light: boolean): string {
  if (status.state === "level" && status.level !== null && config.lowThreshold > 0 && status.level <= config.lowThreshold) return light ? "#d92b2b" : "#ff6b6b";
  if (status.state === "unknown") return light ? GREEN.light : GREEN.dark;
  return light ? "#1b1d22" : "#f4f5f7";
}

/** Everything the app shows, derived from the readings: empty until Rust's first reading arrives. */
export interface Monitor {
  /** What Windows reports; it reads again when the devices change. */
  snapshot: Accessor<Snapshot>;
  /** The devices the user wants shown, audio first. */
  devices: Accessor<Device[]>;
  /** What the tray shows. */
  tray: Accessor<TrayStatus>;
  /** Whether the taskbar is light, as Windows has it now. */
  taskbarLight: Accessor<boolean>;
}

/** Shown before the first reading: no devices, and nothing the matter. */
const NOTHING_YET: Snapshot = { devices: [], bluetoothAvailable: true, scannedAt: null, scanMs: null };

/**
 * What was read last, the one reading everything shows. It is a signal of
 * the app's own: Rust's periodic readings are copied into it as they change,
 * and a reading of the app's own (the sidebar's refresh mark) into it as it
 * returns.
 */
const latest = signal<Snapshot>(NOTHING_YET);

/** Whether the taskbar is light, once Rust said; dark before. */
let light: Accessor<boolean> | null = null;

/** Whether Rust answered its first reading: until then nothing claims there are no devices. */
const answered = signal(false);

const snapshot: Accessor<Snapshot> = latest;

// Memoized so unrelated settings changes (heatmap theme, interval, appearance, etc.)
// never cascade into the home page, sidebar card, or output follower.
const devices: Accessor<Device[]> = computed(() => snapshot().devices.filter((device) => device.isAudio));

let keptTray: TrayStatus = WAITING;
const tray: Accessor<TrayStatus> = computed(() => {
  const next = trayStatusFor(devices(), chosen.pinnedDevice(), answered());
  if (keptTray.state === next.state && keptTray.level === next.level && keptTray.device === next.device && keptTray.tooltip === next.tooltip) {
    return keptTray;
  }
  keptTray = next;
  return next;
});

/** The app's monitor, started by the app root. */
export const monitor: Monitor = {
  snapshot,
  devices,
  tray,
  taskbarLight: () => light?.() ?? false,
};

let started = false;

/**
 * A reading of the runtime's as an accessor, whichever way the runtime hands
 * it over: as its accessor (followed as it changes), or as what such an
 * accessor holds, which then stands as it is (a stand-in's, where no
 * accessor can cross: a headless test's).
 */
const held = <T>(given: unknown): Accessor<T> => (typeof given === "function" ? (given as Accessor<T>) : () => given as T);

/**
 * Starts reading the devices and keeps the readings coming. Call it once,
 * while the app renders; the accessors of `monitor` fill in when Rust has
 * read the devices the first time.
 */
export function startMonitor(): void {
  // Rust reads at the interval the user chose, and again when they change it.
  effect(() => Bluetooth.setInterval(chosen.intervalSeconds()));
  if (started) return;
  started = true;
  void (async () => {
    try {
      const devicesRead = held<Snapshot>(await Bluetooth.devices());
      const desktop = held<Desktop>(await Bluetooth.desktop());
      put = held<Loudness>(await Output.shown());
      light = () => desktop().taskbarLight;
      // Every reading of Rust's that finds the devices different is shared there: it is the app's reading from then on.
      effect(() => latest.set(devicesRead()));
      answered.set(true);
    } catch (error) {
      console.error("monitor:", error);
    }
  })();
}

/**
 * Reads the devices again now, as the sidebar's refresh mark and the tray's
 * menu ask: what it read stands from then, as each periodic reading's does.
 * A failure is said in the log.
 */
export async function refreshDevices(): Promise<void> {
  try {
    const taken = await Bluetooth.refresh();
    // A reading that found the same devices says nothing new (as Rust's periodic ones share only one that found them different).
    const shown = latest();
    if (taken.bluetoothAvailable !== shown.bluetoothAvailable || JSON.stringify(taken.devices) !== JSON.stringify(shown.devices)) latest.set(taken);
  } catch (error) {
    console.warn("refresh:", error);
  }
}

/** The loudness of the earbuds' sound as last read: nothing at all, until Rust read it. */
const NOTHING_PLAYED: Loudness = { bands: [], gainDb: 0, muted: false, level: 0 };
let put: Accessor<Loudness> = () => NOTHING_PLAYED;

/** What the followed earbuds put out, moment by moment, for the home page's meter (`SoundMeter`): empty while no device is followed. */
export const output: Accessor<Loudness> = () => put();

/**
 * Has Rust read what the outputs of the device with this address play, until
 * some other is asked for, or `""`, which asks for none and shows nothing.
 * A failure is said in the log, and costs nothing: the meter then says only
 * what it said before.
 */
export async function followOutput(address: string): Promise<void> {
  try {
    await Output.follow(address);
  } catch (error) {
    console.warn("output:", error);
  }
}

/** Whether Windows lets the app show notifications, as far as it has said. */
export const notifyPermission = signal<NotificationPermission>("default");

/** Asks Windows whether it lets the app notify, without prompting. */
export async function checkNotifyPermission(): Promise<void> {
  try {
    notifyPermission.set(await Notifications.permission());
  } catch {
    notifyPermission.set("unavailable");
  }
}

/** Asks the user to let the app notify (from a press, which the system wants). */
export async function requestNotifyPermission(): Promise<void> {
  try {
    notifyPermission.set(await Notifications.requestPermission());
  } catch {
    notifyPermission.set("unavailable");
  }
}

/** Posts a Windows notification when a device's charge has fallen to the
 * threshold or under, once until it charges past it or goes away. */
export function watchLowBattery(): void {
  const warned = new Set<string>();
  effect(() => {
    // The two settings of it alone: no other setting has the devices looked over again.
    const threshold = chosen.lowThreshold();
    if (!chosen.lowNotify() || threshold <= 0) return;
    for (const device of monitor.devices()) {
      const lowest = lowestOf(device);
      const low = device.connected === true && lowest !== null && lowest <= threshold;
      if (!low) {
        warned.delete(device.id);
        continue;
      }
      if (warned.has(device.id)) continue;
      warned.add(device.id);
      void postLowBattery(device);
    }
  });
}

async function postLowBattery(device: Device): Promise<void> {
  if (notifyPermission() !== "granted") return;
  try {
    await Notifications.show({ id: `low-${device.id}`, title: `${s("appName")} · ${s("lowBattery")}`, body: batteryText(device) });
  } catch (error) {
    console.warn("notification:", error);
  }
}

