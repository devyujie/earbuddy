import { Storage, effect, signal, untracked } from "nsh";
import { s } from "../lib/i18n";
import { monitor } from "./monitor";

/**
 * How long the earbuds were connected each day: the usage record the home
 * page draws as a heatmap. While any earbud is connected the time goes to
 * the day it is spent in; connections one after another add up. The record
 * is kept in the app's storage with the settings, so it outlives a
 * reinstall as they do.
 */

/** Seconds of use by day, a day named `YYYY-MM-DD` by the clock where the person is. */
export type Usage = Record<string, number>;

const KEY = "earbuddy.usage.v1";

/** Milliseconds between two steps of the count: how often today's use grows on the page. */
const STEP_MS = 60 * 1000;

/** A silence longer than this between two steps is not use (the computer slept): none of it is counted. */
const GAP_MS = 5 * 60 * 1000;

/** Every this many steps the record is saved while earbuds stay connected; it is saved at once when they connect or go. */
const STEPS_PER_SAVE = 5;

/** How many days back the record keeps, as it is read. */
export const KEPT_DAYS = 3 * 366;

/** The record; empty until it is read. */
export const usage = signal<Usage>({});

/** How the heatmap reads the record: one month at a time, or the year of weeks. */
export type HeatView = "month" | "year";

/** The view the heatmap is in. */
export const heatView = signal<HeatView>("year");

/** The month the month view shows, in months back from this one (0 is this month). */
export const heatMonth = signal(0);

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

/** Reads the record from the storage. */
export async function loadUsage(): Promise<void> {
  let saved: unknown = null;
  try {
    saved = JSON.parse((await Storage.getItem(KEY)) ?? "null");
  } catch (error) {
    console.warn("usage: not read", error);
  }
  usage.set(read(saved));
}

/** Saves the record as it is. */
export async function saveUsage(): Promise<void> {
  try {
    await Storage.setItem(KEY, JSON.stringify(usage()));
  } catch (error) {
    console.warn("usage: not saved", error);
  }
}

let started = false;

/**
 * Counts the use while the app runs. Call once, in the app root, once the
 * record is read: a step every minute, and one at once whenever an earbud
 * connects or goes.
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
    if (!taken.added) return;
    usage.set(taken.record);
    // Saved when it is asked (an earbud connected or went) or when none is connected; and every few steps while one stays.
    if (force || !on || ++steps >= STEPS_PER_SAVE) {
      steps = 0;
      void saveUsage();
    }
  };
  let seen = false;
  effect(() => {
    monitor.snapshot();
    untracked(() => {
      if (seen) step(true);
      seen = true;
    });
  });
  setInterval(() => step(false), STEP_MS);
}
