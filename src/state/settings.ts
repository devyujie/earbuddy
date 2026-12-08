import { signal, Storage } from "nsh";
import type { TrayMode } from "../lib/trayIcons";

/**
 * How a device's charge is read: each earbud's own (the tray shows the
 * lower of them), or the earbuds' average. Only a device that reports two
 * tells the two apart: for one that reports a single charge they are the same.
 */
export type LevelSource = "each" | "average";

/** The colors of the usage heatmap: as it comes (the look of the component it follows), or one of that component's other themes. */
export type HeatmapTheme = "default" | "blue" | "orange" | "purple" | "red";

/** The app's appearance: the system's, or one of its own. */
export type Appearance = "system" | "light" | "dark";

/** The language the app is shown in: Windows' own, or one chosen. */
export type Language = "system" | "zh" | "en" | "ja" | "ko";

/** How the hours are counted in a time: as the system counts them, by twelves or by twenty-fours. */
export type Hours = "system" | "12" | "24";

/**
 * What color the tray's icon is drawn in: as the taskbar calls for (dark on
 * a light one, light on a dark one), read from Windows' own setting; or one
 * of the two, fixed, for a taskbar that does not look as Windows says (a
 * transparent one, one another program has redrawn).
 */
export type TrayInk = "taskbar" | "dark" | "light";

/** What the window's close button does: the window goes and the app stays in the tray, or the app ends. */
export type CloseAction = "hide" | "quit";

export interface Settings {
  /** The language the interface is shown in. */
  language: Language;
  /** The appearance the app is shown in. */
  appearance: Appearance;
  /** How the hours are counted in a time the app shows. */
  hours: Hours;
  /** How the tray's icon shows the charge. */
  trayMode: TrayMode;
  /** What color the tray's icon is drawn in. */
  trayInk: TrayInk;
  /** Which of a device's charges stands for it. */
  source: LevelSource;
  /** The device the tray follows, by its address; `null` for whichever device is connected. Only devices that are audio are shown at all (the app reads earbuds; a mouse or a keyboard has no charge to show). */
  pinnedDevice: string | null;
  /** Seconds between two readings. */
  intervalSeconds: number;
  /** The charge at which one warns; `0` turns the warning off. */
  lowThreshold: number;
  /** Whether a low charge also posts a Windows notification. */
  lowNotify: boolean;
  /** The colors of the usage heatmap. */
  heatmapTheme: HeatmapTheme;
  /** Whether the heatmap names the days of the week. */
  heatmapWeeks: boolean;
  /** Whether the heatmap names the months. */
  heatmapMonths: boolean;
  /** Whether the heatmap shows its scale, from less to more. */
  heatmapScale: boolean;
  /** How much frost the panes keep, in percent: as designed at `FROST_FULL`, and less of it below, with more of what is behind showing through. */
  frost: number;
  /** Whether the app opens its window when it starts. */
  showOnStart: boolean;
  /** What the window's close button does. */
  closeAction: CloseAction;
  /** Whether the app looks for a newer version when it starts. */
  checkUpdates: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  language: "system",
  appearance: "system",
  hours: "system",
  trayMode: "percent",
  trayInk: "taskbar",
  source: "each",
  pinnedDevice: null,
  intervalSeconds: 5,
  lowThreshold: 20,
  lowNotify: true,
  heatmapTheme: "default",
  heatmapWeeks: true,
  heatmapMonths: true,
  heatmapScale: true,
  frost: 100,
  showOnStart: true,
  closeAction: "hide",
  checkUpdates: true,
};

/** The readings between which the settings page lets the user choose. */
export const INTERVALS = [2, 5, 10, 15, 30, 60, 120];
export const THRESHOLDS = [0, 10, 20, 30, 40, 50];
/** What the panes of the window keep of their frost, from this to all of it. */
export const FROST_LEAST = 30;
export const FROST_FULL = 100;

const KEY = "earbuddy.settings.v1";
const TRAY_MODES: readonly TrayMode[] = ["percent", "bar", "signal"];
const TRAY_INKS: readonly TrayInk[] = ["taskbar", "dark", "light"];
const HEATMAP_THEMES: readonly HeatmapTheme[] = ["default", "blue", "orange", "purple", "red"];
const APPEARANCES: readonly Appearance[] = ["system", "light", "dark"];
const LANGUAGES: readonly Language[] = ["system", "zh", "en", "ja", "ko"];
const HOURS: readonly Hours[] = ["system", "12", "24"];
const CLOSE_ACTIONS: readonly CloseAction[] = ["hide", "quit"];

/**
 * The settings with what was saved over them, dropping what does not read
 * (an older version's, a corrupt entry).
 */
export function withSaved(saved: unknown, base: Settings = DEFAULT_SETTINGS): Settings {
  const next = { ...base };
  if (saved === null || typeof saved !== "object") return next;
  const record = saved as Record<string, unknown>;
  if (LANGUAGES.includes(record.language as Language)) next.language = record.language as Language;
  if (TRAY_MODES.includes(record.trayMode as TrayMode)) next.trayMode = record.trayMode as TrayMode;
  if (TRAY_INKS.includes(record.trayInk as TrayInk)) next.trayInk = record.trayInk as TrayInk;
  if (HOURS.includes(record.hours as Hours)) next.hours = record.hours as Hours;
  if (APPEARANCES.includes(record.appearance as Appearance)) next.appearance = record.appearance as Appearance;
  // An earlier version had the lowest, one side's and the charging case's: each is an earbud's own now, and the average stays what it was.
  if (record.source === "average") next.source = "average";
  else if (typeof record.source === "string") next.source = "each";
  if (HEATMAP_THEMES.includes(record.heatmapTheme as HeatmapTheme)) next.heatmapTheme = record.heatmapTheme as HeatmapTheme;
  if (typeof record.frost === "number" && record.frost >= FROST_LEAST && record.frost <= FROST_FULL) next.frost = record.frost;
  if (CLOSE_ACTIONS.includes(record.closeAction as CloseAction)) next.closeAction = record.closeAction as CloseAction;
  if ("pinnedDevice" in record) next.pinnedDevice = typeof record.pinnedDevice === "string" ? record.pinnedDevice : null;
  if (typeof record.intervalSeconds === "number" && INTERVALS.includes(record.intervalSeconds)) next.intervalSeconds = record.intervalSeconds;
  if (typeof record.lowThreshold === "number" && THRESHOLDS.includes(record.lowThreshold)) next.lowThreshold = record.lowThreshold;
  for (const flag of ["lowNotify", "heatmapWeeks", "heatmapMonths", "heatmapScale", "showOnStart", "checkUpdates"] as const) {
    if (typeof record[flag] === "boolean") next[flag] = record[flag];
  }
  return next;
}

/** The settings; `setting("trayMode")` reads one and tracks it. */
export const settings = signal<Settings>(DEFAULT_SETTINGS);

/** Reads one setting, tracking it. */
export function setting<K extends keyof Settings>(key: K): Settings[K] {
  return settings()[key];
}

/** Starts from what was saved, where something was. */
export async function loadSettings(): Promise<void> {
  let saved: unknown = null;
  try {
    saved = JSON.parse((await Storage.getItem(KEY)) ?? "null");
  } catch (error) {
    console.warn("settings: not read", error);
  }
  settings.set(withSaved(saved));
}

/** Changes settings and saves them. */
export async function update(patch: Partial<Settings>): Promise<void> {
  settings.update((current) => withSaved(patch, current));
  try {
    await Storage.setItem(KEY, JSON.stringify(settings()));
  } catch (error) {
    console.warn("settings: not saved", error);
  }
}

/** Back to the defaults, and saved. */
export function resetSettings(): Promise<void> {
  return update({ ...DEFAULT_SETTINGS });
}
