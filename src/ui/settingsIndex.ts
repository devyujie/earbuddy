import { appInfo, signal, type ViewRef } from "nsh";
import type { CommandItem } from "nsh/base";
import { UPDATES } from "../lib/features";
import { s } from "../lib/i18n";
import { page } from "../state/app";
import { GLASS } from "./material";

/**
 * The search over the settings page: every setting by its name, the words
 * of its choices and the section it is in, and where its row is, so that the
 * one chosen is gone to. The finding itself is `nsh/base`'s `Command`
 * (`src/ui/SettingsSearch.tsx`); what is here is what it looks through.
 */

/** Whether the search is open. */
export const searching = signal(false);

/** The setting found last, for its row to light up for a moment. */
const sought = signal<string | null>(null);

/** Where each setting's row is on the page. */
const rows = new Map<string, ViewRef>();

/** How long a row found by the search stays lit, in milliseconds. */
const LIT_MS = 1800;

let fade: ReturnType<typeof setTimeout> | null = null;

/** The ref of a setting's row, which keeps it to go to it later. */
export function rowOf(key: string): (node: ViewRef | null) => void {
  return (node) => {
    if (node !== null) rows.set(key, node);
  };
}

/** Whether a row is the setting found last, to light up. */
export const isSought = (key: string | undefined): boolean => key !== undefined && sought() === key;

/** Every setting on the page, as the search lists it. The words follow the language, so the list is made each time. */
export function settings(): CommandItem[] {
  const entry = (id: string, label: string, group: string, keywords: string[] = []): CommandItem => ({ id, label, group, keywords: [group, ...keywords] });
  const tray = s("trayIconSection");
  const read = s("readSection");
  const warning = s("lowWarning");
  const look = s("lookSection");
  const heat = s("heatmapSection");
  const startup = s("startup");
  const updates = s("updateSection");
  const diagnostics = s("diagnosticsSection");
  return [
    entry("preview", s("trayPreviewTitle"), tray),
    entry("style", s("style"), tray, [s("percent"), s("bar"), s("signal")]),
    entry("trayInk", s("trayInk"), tray, [s("inkTaskbar"), s("inkDark"), s("inkLight")]),
    entry("charge", s("whichBattery"), tray, [s("eachEar"), s("average")]),
    entry("device", s("followDevice"), tray, [s("automaticDevice")]),
    entry("every", s("readEvery"), read, [s("refreshInterval")]),
    entry("line", s("warningLine"), warning, [s("battery")]),
    entry("notify", s("windowsNotify"), warning),
    entry("language", s("language"), look, [s("chinese"), s("english"), s("japanese"), s("korean"), s("followSystem")]),
    entry("timeFormat", s("timeFormat"), look, [s("hours12"), s("hours24"), s("hoursSystem")]),
    entry("appearance", s("appearance"), look, [s("light"), s("dark"), s("followSystem")]),
    entry("heatColor", s("heatmapColor"), heat, [s("themeDefault"), s("themeBlue"), s("themeOrange"), s("themePurple"), s("themeRed")]),
    entry("heatWeeks", s("heatmapWeeks"), heat),
    entry("heatMonths", s("heatmapMonths"), heat),
    entry("heatScale", s("heatmapScale"), heat),
    entry("close", s("closeButton"), s("windowSection"), [s("closeHide"), s("quit")]),
    // Only where the panes are frosted glass is there a transparency to set.
    ...(GLASS ? [entry("frost", s("frost"), s("paneSection"))] : []),
    entry("login", s("openAtLogin"), startup),
    entry("start", s("showAtStart"), startup),
    entry("reset", s("resetTitle"), startup),
    ...(UPDATES ? [entry("updateCheck", s("checkUpdates"), updates), entry("updateNow", s("updateVersion", { version: appInfo().version ?? "" }), updates, [s("checkNow")]), entry("updateRoute", s("network"), updates, [s("updateSection"), s("wayProxy"), s("wayDirect")])] : []),
    entry("permissions", s("permissionsSection"), s("permissionsSection"), [s("permNotify"), s("permStartup")]),
    entry("diagnose", s("diagnosticsSection"), diagnostics, [s("address"), s("diagnose")]),
  ];
}

/**
 * The setting found is gone to: the search closes, the page is the settings
 * page, its row is brought into the middle of what is shown, and the row
 * lights up for a moment to say which one it is.
 */
export function locate(key: string): void {
  searching.set(false);
  sought.set(null);
  page.set("settings");
  // Once the page has changed and the dialog is gone.
  requestAnimationFrame(() => {
    rows.get(key)?.reveal({ vertical: "center", animated: true });
    sought.set(key);
    if (fade !== null) clearTimeout(fade);
    fade = setTimeout(() => sought.set(null), LIT_MS);
  });
}
