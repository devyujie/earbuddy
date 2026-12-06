import { signal, Storage } from "nsh";
import type { TrayMode } from "../lib/trayIcons";

/** Which of a device's charges the tray shows: the lowest of what it reports (the charging case's included), one part's, or the earbuds' average. */
export type LevelSource = "lowest" | "left" | "right" | "case" | "average";

/** The app's appearance: the system's, or one of its own. */
export type Appearance = "system" | "light" | "dark";

/** The language the app is shown in: Windows' own, or one chosen. */
export type Language = "system" | "zh" | "en";

/** What the window's close button does: the window goes and the app stays in the tray, or the app ends. */
export type CloseAction = "hide" | "quit";

export interface Settings {
  /** The language the interface is shown in. */
  language: Language;
  /** The appearance the app is shown in. */
  appearance: Appearance;
  /** How the tray's icon shows the charge. */
  trayMode: TrayMode;
  /** Which battery the tray shows. */
  source: LevelSource;
  /** The device the tray follows, by its address; `null` for whichever audio device is connected. */
  pinnedDevice: string | null;
  /** Seconds between two readings. */
  intervalSeconds: number;
  /** The charge at which one warns; `0` turns the warning off. */
  lowThreshold: number;
  /** Whether a low charge also posts a Windows notification. */
  lowNotify: boolean;
  /** Whether pages and controls move as they change (a cross-fade, a sliding thumb). */
  animate: boolean;
  /** Leave out the devices that are not audio (a mouse, a keyboard). */
  audioOnly: boolean;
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
  trayMode: "percent",
  source: "lowest",
  pinnedDevice: null,
  intervalSeconds: 5,
  lowThreshold: 20,
  lowNotify: true,
  animate: true,
  audioOnly: true,
  showOnStart: true,
  closeAction: "hide",
  checkUpdates: true,
};

/** The readings between which the settings page lets the user choose. */
export const INTERVALS = [2, 5, 10, 15, 30, 60, 120];
export const THRESHOLDS = [0, 10, 20, 30, 40, 50];

const KEY = "earbuddy.settings.v1";
const TRAY_MODES: readonly TrayMode[] = ["percent", "bar", "signal"];
const SOURCES: readonly LevelSource[] = ["lowest", "left", "right", "case", "average"];
const APPEARANCES: readonly Appearance[] = ["system", "light", "dark"];
const LANGUAGES: readonly Language[] = ["system", "zh", "en"];
const CLOSE_ACTIONS: readonly CloseAction[] = ["hide", "quit"];

/** The settings with what was saved over them, dropping what does not read (an older version's, a corrupt entry). */
export function withSaved(saved: unknown, base: Settings = DEFAULT_SETTINGS): Settings {
  const next = { ...base };
  if (saved === null || typeof saved !== "object") return next;
  const record = saved as Record<string, unknown>;
  if (LANGUAGES.includes(record.language as Language)) next.language = record.language as Language;
  if (TRAY_MODES.includes(record.trayMode as TrayMode)) next.trayMode = record.trayMode as TrayMode;
  if (APPEARANCES.includes(record.appearance as Appearance)) next.appearance = record.appearance as Appearance;
  if (SOURCES.includes(record.source as LevelSource)) next.source = record.source as LevelSource;
  if (CLOSE_ACTIONS.includes(record.closeAction as CloseAction)) next.closeAction = record.closeAction as CloseAction;
  if ("pinnedDevice" in record) next.pinnedDevice = typeof record.pinnedDevice === "string" ? record.pinnedDevice : null;
  if (typeof record.intervalSeconds === "number" && INTERVALS.includes(record.intervalSeconds)) next.intervalSeconds = record.intervalSeconds;
  if (typeof record.lowThreshold === "number" && THRESHOLDS.includes(record.lowThreshold)) next.lowThreshold = record.lowThreshold;
  for (const flag of ["lowNotify", "animate", "audioOnly", "showOnStart", "checkUpdates"] as const) {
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
