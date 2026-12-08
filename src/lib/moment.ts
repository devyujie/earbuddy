import { locale, localeSettings } from "nsh";
import { MONTHS, strings, tongue, type Tongue } from "./i18n";
import { settings } from "../state/settings";

/**
 * A moment in words, as a calendar app writes one: today or yesterday and
 * the time, then the date, by the clock of the system. Which clock is nsh's
 * word for it (`localeSettings`), read each time a moment is written: the
 * system's time zone, and its 12- or 24-hour count where the setting leaves
 * that to the system, so that what the app shows is the time the person
 * sees on their own clock, wherever they are and in whichever zone the
 * moment was read. The words are in the language the app is shown in.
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

/** How the hours are counted, as `Intl` names its hour cycles. */
type Count = "h11" | "h12" | "h23" | "h24";

/** By what moments are written: the language, the zone and the count of the hours. */
export interface Clock {
  tongue: Tongue;
  /** The zone, as `Intl` takes one. */
  zone: string;
  hours: Count;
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

/** The clock of the system with the app's language, and the count of the hours as the setting has it: the system's, or fixed. */
export function clock(): Clock {
  const system = localeSettings();
  const fixed = settings().hours;
  return {
    tongue: tongue(),
    zone: system.timeZone,
    hours: fixed === "12" ? "h12" : fixed === "24" ? "h23" : system.hourCycle,
  };
}

/** The readers, one per clock: making one is the costly part of a format. */
const readers = new Map<string, (at: number) => Read>();

/** What a moment is in `by`'s zone. Where nsh's `Intl` does not know the zone (it should not happen: it knows the device's), the clock the engine itself keeps is read, which is the system's as the app started. */
function reader(by: Clock): (at: number) => Read {
  const key = [by.tongue, by.zone, by.hours].join("|");
  let found = readers.get(key);
  if (found === undefined) {
    const shape: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: by.hours };
    let format: Intl.DateTimeFormat;
    try {
      format = new Intl.DateTimeFormat(TAGS[by.tongue], { ...shape, timeZone: by.zone });
    } catch {
      format = new Intl.DateTimeFormat(TAGS[by.tongue], shape);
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

/** A language as `Intl` names it. */
const TAGS: Record<Tongue, string> = { zh: "zh-CN", en: "en", ja: "ja-JP", ko: "ko-KR" };

/** The time of a moment, as its clock counts the hours and in the language of `by`. */
function timeText(moment: Read, hours: Count, by: Clock): string {
  // By twenties: zero at the first hour of the day, and no word of the half of it.
  if (hours === "h23" || hours === "h24" || moment.period === null) return `${String(moment.hour).padStart(2, "0")}:${moment.minute}`;
  // Before the time, in the three languages that write it so (with a space in Korean); after it in English.
  const half = moment.period.toUpperCase() === "AM" ? strings.am[by.tongue] : strings.pm[by.tongue];
  return by.tongue === "en" ? `${moment.hour}:${moment.minute} ${half}` : by.tongue === "ko" ? `${half} ${moment.hour}:${moment.minute}` : `${half}${moment.hour}:${moment.minute}`;
}

/** The date of a moment, with the year where it is of another one than `today`'s. */
function dateText(moment: Read, today: Read, by: Clock): string {
  const year = moment.year === today.year ? "" : moment.year;
  switch (by.tongue) {
    case "zh":
    case "ja":
      return `${year === "" ? "" : `${year}年`}${moment.month}月${moment.day}日`;
    case "ko":
      return year === "" ? `${moment.month}월 ${moment.day}일` : `${year}년 ${moment.month}월 ${moment.day}일`;
    default:
      return year === "" ? `${MONTHS[moment.month - 1]} ${moment.day}` : `${MONTHS[moment.month - 1]} ${moment.day}, ${moment.year}`;
  }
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
  if (seconds == null) return strings.never[by.tongue];
  const read = reader(by);
  const at = seconds * 1000;
  const moment = read(at);
  const time = timeText(moment, by.hours, by);
  const today = read(now);
  // A moment ahead of now is a clock's error, not a day to come: it is said as of today.
  const day =
    at > now || sameDay(moment, today) ? strings.today[by.tongue] : sameDay(moment, read(now - DAY_MS)) ? strings.yesterday[by.tongue] : dateText(moment, today, by);
  // A space between a date and its time, except a comma in English.
  return `${day}${by.tongue === "en" ? ", " : " "}${time}`;
}
