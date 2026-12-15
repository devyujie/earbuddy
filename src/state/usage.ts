import { Storage, effect, signal, untracked } from "nsh";
import type { Snapshot } from "earbuddy-native";
import { s } from "../lib/i18n";
import { monitor } from "./monitor";

/**
 * How long the earbuds were connected each day: the usage record the home
 * page draws as a heatmap. While any earbud is connected the time goes to
 * the day it is spent in; connections one after another add up. The record
 * is kept in the app's storage with the settings, so it outlives a
 * reinstall as they do.
 *
 * What is counted when:
 *
 * - An earbud connecting or going is a reading that finds the devices
 *   different: the count is settled at once, up to the moment of that
 *   reading, and saved.
 * - While one stays connected, the count goes on by a step at the end of
 *   each minute of use (the page says minutes), and nothing more often: a
 *   reading that finds the devices the same wakes nothing.
 * - With none connected nothing is counted; the count still wakes at
 *   midnight, where the day the page speaks of ("today") changes.
 *
 * The app counts only while it runs. What went on before it was opened is
 * not counted: Windows says of a connection that is still on when it began,
 * and of one that came and went in between nothing, so the record keeps
 * what the app saw itself.
 */

/** Seconds of use by day that the app counted, a day named `YYYY-MM-DD` by the clock of the system. */
export type Usage = Record<string, number>;

const KEY = "earbuddy.usage.v1";

/** Milliseconds of use between two steps of the count: how often today's use can grow on the page, which says it in minutes. */
const STEP_MS = 60 * 1000;

/** A silence longer than this between two steps is not use (the computer slept): none of it is counted. */
const GAP_MS = 5 * 60 * 1000;

/** Every this many steps the record is saved while earbuds stay connected; it is saved at once when they connect or go. */
const STEPS_PER_SAVE = 5;

/** How many days back the record keeps, as it is read. */
export const KEPT_DAYS = 3 * 366;

/** What the app counted, by day; empty until it is read. */
export const usage = signal<Usage>({});

/** The day it is, as the record names it: what the page calls today. It changes at midnight by the clock of the system, whether or not an earbud is connected. */
export const today = signal(dayOf(new Date()));

/** A date's day as the record names it (`YYYY-MM-DD`), formatted without temporary `padStart` allocations. */
export function dayOf(date: Date): string {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return `${date.getFullYear()}-${m < 10 ? "0" : ""}${m}-${d < 10 ? "0" : ""}${d}`;
}

/** The day `days` before this one, as the record names it. */
export function dayBefore(days: number, now: Date = new Date()): string {
  return dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
}

/** A stretch of use in words: "1 小时 20 分", "1 小时", "35 分钟", or "不到 1 分钟". */
export function durationText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return s("durationUnder");
  if (minutes < 60) return s("durationMinutes", { n: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? s("durationHour", { h }) : s("durationHours", { h, m });
}

/**
 * `ms` of use from the moment `from`, into the days it is spent in: a
 * stretch over midnight goes part to each. The record is not changed; the
 * one with the use added is returned.
 */
export function spent(record: Usage, from: number, ms: number): Usage {
  const next = { ...record };
  let at = from;
  let left = ms;
  while (left > 0) {
    const date = new Date(at);
    const night = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
    const part = Math.max(1, Math.min(left, night - at));
    const day = dayOf(date);
    next[day] = (next[day] ?? 0) + part / 1000;
    at += part;
    left -= part;
  }
  return next;
}

/** Whether a day is named as a real day: `2026-02-30` and `2026-13-40` are not. */
function isDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const [year, month, date] = day.split("-").map(Number);
  return dayOf(new Date(year, month - 1, date)) === day;
}

/** The days of a saved record that read as use, the latest `KEPT_DAYS` of them. */
export function read(saved: unknown, now: Date = new Date()): Usage {
  const record: Usage = {};
  if (saved === null || typeof saved !== "object") return record;
  const oldest = dayBefore(KEPT_DAYS, now);
  for (const [day, seconds] of Object.entries(saved as Record<string, unknown>)) {
    if (isDay(day) && day >= oldest && typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0) record[day] = seconds;
  }
  return record;
}

/** Where the count stands: when its last step was, and the moment it is counted up to, from which the time of a connection still runs (`null` while none is connected). */
export interface Counting {
  previous: number;
  since: number | null;
}

/**
 * One step of the count: `now` is the moment of it, `on` whether an earbud
 * is connected, and `noticed` when the reading that last found the devices
 * different was made (the moment one connected or went). Says where the
 * count stands next, the record with what was spent since it stood, and
 * whether anything was.
 */
export function count(state: Counting, record: Usage, now: number, on: boolean, noticed: number): { state: Counting; record: Usage; added: boolean } {
  let next = record;
  let added = false;
  let since = state.since;
  // Connected since the count stood, with no silence between (the computer asleep otherwise): the time till now is use, or till the reading that saw them go.
  if (state.since !== null && now - state.since <= GAP_MS) {
    const until = on ? now : Math.min(now, Math.max(state.since, noticed));
    if (until > state.since) {
      next = spent(record, state.since, until - state.since);
      added = true;
      since = until;
    }
  }
  if (!on) since = null;
  // Connected, and nothing to go on from before: the count begins when they were last seen, since this step so that it begins nowhere earlier.
  else if (since === null) since = Math.min(now, Math.max(state.previous, noticed));
  // Connected across a silence: what went on in it is not known (the computer was asleep, or the app busy), and none of it is use.
  else if (now - since > GAP_MS) since = now;
  return { state: { previous: now, since }, record: next, added };
}

/** The earbuds a reading found connected, by their id, as it lists them. */
export function connectedOf(snapshot: Snapshot): string[] {
  return snapshot.devices.filter((device) => device.isAudio && device.connected === true).map((device) => device.id);
}

/** Whether two readings found the same earbuds connected: so a charge that changed between them is no change here. */
export function samePlugged(before: readonly string[], after: readonly string[]): boolean {
  return before.length === after.length && before.every((id, at) => id === after[at]);
}

/** One record as it was saved; empty where nothing reads. */
async function kept(key: string, name: string): Promise<Usage> {
  let saved: unknown = null;
  try {
    saved = JSON.parse((await Storage.getItem(key)) ?? "null");
  } catch (error) {
    console.warn(`usage: ${name} not read`, error);
  }
  return read(saved);
}

/**
 * Reads the record from the storage. What a reckoning of the time before
 * the app was opened once kept beside it is dropped: the record counts what
 * the app saw itself.
 */
export async function loadUsage(): Promise<void> {
  usage.set(await kept(KEY, "what it counted"));
  for (const gone of ["earbuddy.usage.guessed.v1", "earbuddy.usage.covered.v1"]) void Storage.removeItem(gone).catch(() => undefined);
}

/** Saves the record. */
export async function saveUsage(): Promise<void> {
  try {
    await Storage.setItem(KEY, JSON.stringify(usage()));
  } catch (error) {
    console.warn("usage: not saved", error);
  }
}

/** When the day after `now` begins, by the clock of the system. */
export function nextMidnight(now: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
}

/** When the count's next step is due after `now`: an earbud being connected since `since` (counted up to there), the end of the minute of use that ends next, where what the page says can change; with none connected, never. */
export function nextStep(now: number, since: number | null): number {
  return since === null ? Infinity : since + (Math.floor((now - since) / STEP_MS) + 1) * STEP_MS;
}

let started = false;

/**
 * Counts the use while the app runs. Call once, in the app root, once the
 * record is read: settled when an earbud connects or goes, a minute's step
 * at the end of each minute of use while one stays, and a wake at midnight
 * whatever is connected.
 */
export function startUsage(): void {
  if (started) return;
  started = true;
  let state: Counting = { previous: Date.now(), since: null };
  let steps = 0;
  // The earbuds connected as the count stood last; `null` before the first step.
  let plugged: string[] | null = null;
  const step = (settled: boolean) => {
    const snapshot = monitor.snapshot();
    const pluggedNow = connectedOf(snapshot);
    const on = pluggedNow.length > 0;
    // When the reading that found the devices different was made; none is yet, so now.
    const noticed = (snapshot.scannedAt ?? Date.now() / 1000) * 1000;
    const taken = count(state, usage(), Date.now(), on, noticed);
    state = taken.state;
    if (taken.added) usage.set(taken.record);
    // Saved when a reading found an earbud connected or gone since the step before (the count is settled then), whether or not the step
    // added anything: what the steps before it counted may not be on disk yet. A reading that found only a charge changed saves nothing:
    // it added no use, and what is saved is as it was. Saved too when none is connected, and every few steps while one stays.
    const changed = plugged !== null && !samePlugged(plugged, pluggedNow);
    plugged = pluggedNow;
    if ((settled && changed) || (taken.added && (!on || ++steps >= STEPS_PER_SAVE))) {
      steps = 0;
      void saveUsage();
    }
  };
  let timer: ReturnType<typeof setTimeout> | null = null;
  // The next wake: the minute of use that ends next while an earbud is connected, midnight either way.
  const arm = () => {
    if (timer !== null) clearTimeout(timer);
    const now = Date.now();
    timer = setTimeout(wake, Math.max(50, Math.min(nextStep(now, state.since), nextMidnight(now)) - now));
  };
  const wake = () => {
    timer = null;
    // Said first, so that what reads of the day draws the one it is whether or not a step follows.
    today.set(dayOf(new Date()));
    step(false);
    arm();
  };
  // Every reading that finds the devices different (the first, an earbud connected, one went, a charge changed) settles the count.
  effect(() => {
    const snapshot = monitor.snapshot();
    // Nothing is read yet: the first reading is waited for.
    if (snapshot.scannedAt === null) return;
    untracked(() => {
      step(true);
      arm();
    });
  });
}
