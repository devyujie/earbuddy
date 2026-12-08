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
  source: "average",
  pinnedDevice: null,
  intervalSeconds: 5,
  lowThreshold: 20,
  lowNotify: true,
  heatmapTheme: "default",
  heatmapWeeks: true,
  heatmapMonths: true,
  heatmapScale: true,
  showOnStart: false,
  closeAction: "hide",
  checkUpdates: true,
};

/** The readings between which the settings page lets the user choose. */
export const INTERVALS = [2, 5, 10, 15, 30, 60];
export const THRESHOLDS = [0, 10, 20, 30, 40, 50];

const KEY = "earbuddy.settings.v1";
const TRAY_MODES: readonly TrayMode[] = ["percent", "bar", "signal"];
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
  if (HOURS.includes(record.hours as Hours)) next.hours = record.hours as Hours;
  if (APPEARANCES.includes(record.appearance as Appearance)) next.appearance = record.appearance as Appearance;
  // An earlier version had the lowest, one side's and the charging case's: each is an earbud's own now, and the average stays what it was.
  if (record.source === "average") next.source = "average";
  else if (typeof record.source === "string") next.source = "each";
  if (HEATMAP_THEMES.includes(record.heatmapTheme as HeatmapTheme)) next.heatmapTheme = record.heatmapTheme as HeatmapTheme;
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

/** Whether nothing was saved as the settings were read: the app's first run on this computer, where what Windows keeps rather than the app is put to the defaults too (starting at sign-in). Once is enough: the settings are written at once, so that no later start, update or hot update reads as a first one. */
export const firstRun = signal(false);

/** Starts from what was saved, where something was. What was saved is written back as it reads now: a setting added since takes its default into the record, a setting removed leaves it, and what does not read is dropped. */
export async function loadSettings(): Promise<void> {
  let saved: unknown = null;
  // What was saved but does not read is no first run: a computer that had the app before keeps its own.
  let unreadable = false;
  try {
    saved = JSON.parse((await Storage.getItem(KEY)) ?? "null");
  } catch (error) {
    unreadable = true;
    console.warn("settings: not read", error);
  }
  firstRun.set(saved === null && !unreadable);
  settings.set(withSaved(saved));
  // Not waited for: the window does not wait on it, and nothing reads the record again before it is written.
  if (JSON.stringify(saved) !== JSON.stringify(settings())) void keep();
}

/** Writes the settings as they are. */
async function keep(): Promise<void> {
  try {
    await Storage.setItem(KEY, JSON.stringify(settings()));
  } catch (error) {
    console.warn("settings: not saved", error);
  }
}

/** Changes settings and saves them. */
export async function update(patch: Partial<Settings>): Promise<void> {
  settings.update((current) => withSaved(patch, current));
  await keep();
}

/** Back to the defaults, and saved. */
export function resetSettings(): Promise<void> {
  return update({ ...DEFAULT_SETTINGS });
}
