import { locale, localeSettings } from "nsh";
import { MONTHS, strings, zh } from "./i18n";

/**
 * A moment in words, as Windows writes one: today or yesterday and the
 * time, then the date, by the clock of the system. Which clock is nsh's
 * word for it (`localeSettings`), read each time a moment is written: the
 * system's time zone and its 12- or 24-hour count, so that what the app
 * shows follows a change of either, and is the time the person sees on
 * their own clock, wherever they are and in whichever zone the moment was
 * read. The words are in the language the app is shown in.
 *
 * The zone matters twice over. Windows notes a device's last connection by
 * the clock of this computer, and the Rust module reads it as the moment it
 * was; from there every moment is one instant, and this is the only place
 * that turns an instant into a time.
 *
 * The fields of a moment in a zone come from nsh's `Intl` (`formatToParts`
 * in the device's zone, which is the system's); the words are put together
 * here, because that `Intl` names the months in English whatever the
 * language, and writes no "上午" or "下午".
 */

/** How the system counts the hours, as `Intl` names its hour cycles. */
type Hours = "h11" | "h12" | "h23" | "h24";

/** By what moments are written: the language, the zone and the count of the hours. */
export interface Clock {
  /** What the words are in: Chinese where it starts with "zh", English otherwise. */
  locale: string;
  /** The zone, as `Intl` takes one. */
  zone: string;
  hours: Hours;
}

/** A moment's fields, as read in a zone: its date, and its hour as the clock counts them (0 to 23, 1 to 12, or 1 to 24). */
interface Read {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: string;
  /** "AM" or "PM" where the clock counts by twelves, else nothing. */
  period: string | null;
}

/** A day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** The clock of the system with the app's language: Chinese as the app shows it, else the system's own English where it is English. */
export function clock(): Clock {
  const settings = localeSettings();
  const system = locale();
  return { locale: zh() ? "zh-CN" : system.startsWith("en") ? system : "en", zone: settings.timeZone, hours: settings.hourCycle };
}

/** The readers, one per clock: making one is the costly part of a format. */
const readers = new Map<string, (at: number) => Read>();

/** What a moment is in `by`'s zone. Where nsh's `Intl` does not know the zone (it should not happen: it knows the device's), the clock the engine itself keeps is read, which is the system's as the app started. */
function reader(by: Clock): (at: number) => Read {
  const key = [by.locale, by.zone, by.hours].join("|");
  let found = readers.get(key);
  if (found === undefined) {
    const shape: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: by.hours };
    let format: Intl.DateTimeFormat;
    try {
      format = new Intl.DateTimeFormat(by.locale, { ...shape, timeZone: by.zone });
    } catch {
      format = new Intl.DateTimeFormat(by.locale, shape);
    }
    found = (at: number): Read => {
      const parts: Record<string, string> = {};
      for (const part of format.formatToParts(at)) parts[part.type] = part.value;
      return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: parts.minute, period: parts.dayPeriod ?? null };
    };
    readers.set(key, found);
  }
  return found;
}

/** The time of a moment, as its clock counts the hours and in the language of `chinese`. */
function timeText(moment: Read, hours: Hours, chinese: boolean): string {
  // By twenties: zero at the first hour of the day, and no word of the half of it.
  if (hours === "h23" || hours === "h24" || moment.period === null) return `${String(moment.hour).padStart(2, "0")}:${moment.minute}`;
  const side = chinese ? "zh" : "en";
  const half = moment.period.toUpperCase() === "AM" ? strings.am[side] : strings.pm[side];
  // Before the time in Chinese, after it with a space in English.
  return chinese ? `${half}${moment.hour}:${moment.minute}` : `${moment.hour}:${moment.minute} ${half}`;
}

/** Whether two moments are of the same day. */
const sameDay = (one: Read, other: Read): boolean => one.year === other.year && one.month === other.month && one.day === other.day;

/**
 * The moment `seconds` (Unix seconds) in words, as it stands from `now`:
 * its time where it is today or yesterday, with that word; else its date
 * and time, with the year where the moment is of another year. The word
 * for never without one.
 */
export function momentText(seconds: number | null | undefined, now: number = Date.now(), by: Clock = clock()): string {
  const chinese = by.locale.startsWith("zh");
  const side = chinese ? "zh" : "en";
  if (seconds == null) return strings.never[side];
  const read = reader(by);
  const moment = read(seconds * 1000);
  const time = timeText(moment, by.hours, chinese);
  // Chinese sets a space between a date and its time; English a comma.
  const said = (date: string): string => (chinese ? `${date} ${time}` : `${date}, ${time}`);
  const today = read(now);
  // A moment ahead of now is a clock's error, not a day to come: it is said as of today.
  if (seconds * 1000 > now || sameDay(moment, today)) return said(strings.today[side]);
  if (sameDay(moment, read(now - DAY_MS))) return said(strings.yesterday[side]);
  // A date of this year is said without the year.
  const named = MONTHS[moment.month - 1];
  const date = chinese
    ? moment.year === today.year
      ? `${moment.month}月${moment.day}日`
      : `${moment.year}年${moment.month}月${moment.day}日`
    : moment.year === today.year
      ? `${named} ${moment.day}`
      : `${named} ${moment.day}, ${moment.year}`;
  return said(date);
}
