import { Storage, effect, signal, untracked } from "nsh";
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
 * The app counts only while it runs. Where it starts and finds earbuds
 * already connected, it works out what went on before it was opened, from
 * when Windows says the connection began, and keeps that apart from what it
 * counted itself: the page says both ("after the app was opened", "worked
 * out from before"), for the first is read off the clock and the second is
 * a reckoning, true only where the earbuds stayed connected and the
 * computer awake the whole time.
 */

/** Seconds of use by day that the app counted itself, a day named `YYYY-MM-DD` by the clock of the system. */
export type Usage = Record<string, number>;

const KEY = "earbuddy.usage.v1";
const GUESSED = "earbuddy.usage.guessed.v1";
const COVERED = "earbuddy.usage.covered.v1";

/** Milliseconds of use between two steps of the count: how often today's use can grow on the page, which says it in minutes. */
const STEP_MS = 60 * 1000;

/** A silence longer than this between two steps is not use (the computer slept): none of it is counted. */
const GAP_MS = 5 * 60 * 1000;

/** The use before the app was opened is worked out from a minute at least, and for no more than this at one start: where Windows says the connection began longer before, the earbuds may have gone and come in between. */
const RECKON_AT_LEAST_MS = 60 * 1000;
const RECKON_MOST_MS = 12 * 60 * 60 * 1000;

/** Every this many steps the record is saved while earbuds stay connected; it is saved at once when they connect or go. */
const STEPS_PER_SAVE = 5;

/** How many days back the record keeps, as it is read. */
export const KEPT_DAYS = 3 * 366;

/** What the app counted, by day; empty until it is read. */
export const usage = signal<Usage>({});

/** What was worked out from before the app was opened, by day; empty until it is read. */
export const guessed = signal<Usage>({});

/** The day it is, as the record names it: what the page calls today. It changes at midnight by the clock of the system, whether or not an earbud is connected. */
export const today = signal(dayOf(new Date()));

/** A date's day as the record names it. */
export function dayOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
 * count stands next, the record with what was spent since it stood, whether
 * anything was, and `till`: the moment the use of a connection is accounted
 * up to, now while it runs and the moment it was seen gone after it;
 * `null` where no connection runs and none just went.
 */
export function count(state: Counting, record: Usage, now: number, on: boolean, noticed: number): { state: Counting; record: Usage; added: boolean; till: number | null } {
  let next = record;
  let added = false;
  let since = state.since;
  let till: number | null = null;
  // Connected since the count stood, with no silence between (the computer asleep otherwise): the time till now is use, or till the reading that saw them go.
  if (state.since !== null && now - state.since <= GAP_MS) {
    const until = on ? now : Math.min(now, Math.max(state.since, noticed));
    if (until > state.since) {
      next = spent(record, state.since, until - state.since);
      added = true;
      since = until;
    }
    till = on || added ? until : null;
  }
  if (!on) since = null;
  // Connected, and nothing to go on from before: the count begins when they were last seen, since this step so that it begins nowhere earlier.
  else if (since === null) since = Math.min(now, Math.max(state.previous, noticed));
  // Connected across a silence: what went on in it is not known (the computer was asleep, or the app busy), and none of it is use.
  else if (now - since > GAP_MS) since = now;
  return { state: { previous: now, since }, record: next, added, till };
}

/**
 * The use before the app was opened, worked out once as it starts and
 * finds earbuds already connected: `since` is when Windows says that
 * connection began and `covered` the last moment the app ever accounted use
 * up to (none where it never did), so that the time it counted itself is
 * not reckoned again over a restart. The span is the connection's, from
 * then to `now`, and no more than a night's. Nothing comes of it under a
 * minute. The record is not changed; the one with the use added is
 * returned, with the moment it is accounted up to.
 */
export function reckoned(record: Usage, since: number | null, covered: number | null, now: number): { record: Usage; covered: number } | null {
  if (since === null) return null;
  const from = Math.max(since, covered ?? 0);
  if (now - from < RECKON_AT_LEAST_MS) return null;
  const span = Math.min(now - from, RECKON_MOST_MS);
  return { record: spent(record, now - span, span), covered: now };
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

/** The last moment the app ever accounted use up to, in milliseconds; `null` until it did. */
let covered: number | null = null;

/** Reads the records from the storage: what the app counted, what was worked out, and up to when use is accounted for. */
export async function loadUsage(): Promise<void> {
  usage.set(await kept(KEY, "what it counted"));
  guessed.set(await kept(GUESSED, "what was worked out"));
  try {
    const saved: unknown = JSON.parse((await Storage.getItem(COVERED)) ?? "null");
    if (typeof saved === "number" && Number.isFinite(saved)) covered = saved;
  } catch (error) {
    console.warn("usage: not read up to when", error);
  }
}

/** Saves both records, and up to when the app has accounted for use. */
export async function saveUsage(): Promise<void> {
  try {
    await Storage.setItem(KEY, JSON.stringify(usage()));
    await Storage.setItem(GUESSED, JSON.stringify(guessed()));
    await Storage.setItem(COVERED, JSON.stringify(covered));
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
 * records are read: settled when an earbud connects or goes, a minute's step
 * at the end of each minute of use while one stays, and a wake at midnight
 * whatever is connected. As the first reading arrives, what went on before
 * the app was opened is reckoned once.
 */
export function startUsage(): void {
  if (started) return;
  started = true;
  let state: Counting = { previous: Date.now(), since: null };
  let steps = 0;
  const step = (force: boolean) => {
    const snapshot = monitor.snapshot();
    const on = snapshot.devices.some((device) => device.isAudio && device.connected === true);
    // When the reading that found the devices different was made; none is yet, so now.
    const noticed = (snapshot.scannedAt ?? Date.now() / 1000) * 1000;
    const taken = count(state, usage(), Date.now(), on, noticed);
    state = taken.state;
    if (taken.till !== null) covered = taken.till;
    if (taken.added) usage.set(taken.record);
    // Saved when it is asked (an earbud connected or went), whether or not the step added anything: what the steps before it counted may not be on disk yet; saved too when none is connected, and every few steps while one stays.
    if (force || (taken.added && (!on || ++steps >= STEPS_PER_SAVE))) {
      steps = 0;
      void saveUsage();
    }
  };
  // The use before the app was opened: from when the connection of the earbuds found connected began, where Windows says of it.
  const reckon = () => {
    const since = monitor.devices().filter((device) => device.isAudio && device.connected === true && device.connectedSince != null);
    if (since.length === 0) return;
    const taken = reckoned(guessed(), Math.min(...since.map((device) => device.connectedSince ?? 0)) * 1000, covered, Date.now());
    if (taken === null) return;
    guessed.set(taken.record);
    covered = taken.covered;
    void saveUsage();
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
  // The first reading reckons what went on before the app was opened, then begins the count; every reading after it that finds the devices different (an earbud connected, one went, a charge changed) settles the count.
  let seen = false;
  effect(() => {
    const snapshot = monitor.snapshot();
    // Nothing is read yet: the first reading is waited for.
    if (snapshot.scannedAt === null) return;
    untracked(() => {
      if (seen) step(true);
      else {
        seen = true;
        reckon();
        step(true);
      }
      arm();
    });
  });
}
