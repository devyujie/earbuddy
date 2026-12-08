// `nsh test` runs this file in a headless runner: how a moment is written,
// by the clock of the system it is read in (its zone and its count of hours)
// and in the language the app is shown in.
import { expect, test } from "nsh/test";
import { momentText, type Clock } from "./moment";

/** A moment in UTC, in milliseconds: the moment it stands from (`now`) is taken so. */
const at = (year: number, month: number, day: number, hour = 0, minute = 0): number => Date.UTC(year, month - 1, day, hour, minute);
/** A moment in UTC, as Unix seconds: how a moment read of a device is taken. */
const seen = (year: number, month: number, day: number, hour = 0, minute = 0): number => at(year, month, day, hour, minute) / 1000;

/** Clocks as the system reports them: China, New York (its winter offset), London (UTC in winter) and Korea, London and Korea by twenty-four hours and New York by twelve. */
const SHANGHAI: Clock = { tongue: "zh", zone: "+08:00", hours: "h23" };
const NEW_YORK: Clock = { tongue: "en", zone: "-05:00", hours: "h12" };
const LONDON: Clock = { tongue: "en", zone: "UTC", hours: "h23" };
const TOKYO: Clock = { tongue: "ja", zone: "+09:00", hours: "h23" };
const SEOUL: Clock = { tongue: "ko", zone: "+09:00", hours: "h23" };

test("a moment of today is its time where the person is, with the word for today", () => {
  // 08:48 UTC is the afternoon in China and the small hours in New York.
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), SHANGHAI)).toBe("今天 16:48");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 14), NEW_YORK)).toBe("Today, 3:48 AM");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), TOKYO)).toBe("今日 17:48");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), SEOUL)).toBe("오늘 17:48");
});

test("a moment of yesterday is said so, by the day it is there", () => {
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 8, 12), SHANGHAI)).toBe("昨天 16:48");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 8, 14), NEW_YORK)).toBe("Yesterday, 3:48 AM");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 8, 12), TOKYO)).toBe("昨日 17:48");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 8, 12), SEOUL)).toBe("어제 17:48");
  // 16:05 UTC on the 7th is just past midnight on the 8th in China, and late morning on the 7th in New York: another day in one and the same day in the other.
  expect(momentText(seen(2026, 12, 7, 16, 5), at(2026, 12, 9, 2), SHANGHAI)).toBe("昨天 00:05");
  expect(momentText(seen(2026, 12, 7, 16, 5), at(2026, 12, 7, 17), NEW_YORK)).toBe("Today, 11:05 AM");
});

test("an earlier moment is its date and time, with the year where it is of another one", () => {
  expect(momentText(seen(2026, 12, 5, 13, 14), at(2026, 12, 8, 12), SHANGHAI)).toBe("12月5日 21:14");
  expect(momentText(seen(2025, 12, 5, 13, 14), at(2026, 12, 8, 12), SHANGHAI)).toBe("2025年12月5日 21:14");
  expect(momentText(seen(2026, 12, 5, 18, 14), at(2026, 12, 8, 18), NEW_YORK)).toBe("Dec 5, 1:14 PM");
  expect(momentText(seen(2025, 12, 5, 18, 14), at(2026, 12, 8, 18), NEW_YORK)).toBe("Dec 5, 2025, 1:14 PM");
  expect(momentText(seen(2026, 12, 5, 13, 14), at(2026, 12, 8, 12), TOKYO)).toBe("12月5日 22:14");
  expect(momentText(seen(2026, 12, 5, 13, 14), at(2026, 12, 8, 12), SEOUL)).toBe("12월 5일 22:14");
  expect(momentText(seen(2025, 12, 5, 13, 14), at(2026, 12, 8, 12), SEOUL)).toBe("2025년 12월 5일 22:14");
  // The day before New Year's Day, read the day after: a year back.
  expect(momentText(seen(2025, 12, 31, 15, 30), at(2026, 1, 2, 2), LONDON)).toBe("Dec 31, 2025, 15:30");
  // A date of the year before that is still the day before.
  expect(momentText(seen(2025, 12, 31, 15, 30), at(2026, 1, 1, 2), LONDON)).toBe("Yesterday, 15:30");
});

test("the hours are counted as the clock counts them", () => {
  // By twelve: the half of the day, before the time in Chinese and Japanese and after it in English and Korean, each as it is written there; no zero in front of the hour.
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), { ...SHANGHAI, hours: "h12" })).toBe("今天 下午4:48");
  expect(momentText(seen(2026, 12, 7, 1, 5), at(2026, 12, 7, 12), { ...SHANGHAI, hours: "h12" })).toBe("今天 上午9:05");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 14), NEW_YORK)).toBe("Today, 3:48 AM");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), { ...TOKYO, hours: "h12" })).toBe("今日 午後5:48");
  expect(momentText(seen(2026, 12, 7, 0, 5), at(2026, 12, 7, 12), { ...TOKYO, hours: "h12" })).toBe("今日 午前9:05");
  expect(momentText(seen(2026, 12, 7, 8, 48), at(2026, 12, 7, 12), { ...SEOUL, hours: "h12" })).toBe("오늘 오후 5:48");
  expect(momentText(seen(2026, 12, 7, 0, 5), at(2026, 12, 7, 12), { ...SEOUL, hours: "h12" })).toBe("오늘 오전 9:05");
  // By twenty-four: a zero in front of the small hours, and no word of the half of the day.
  expect(momentText(seen(2026, 12, 7, 5, 5), at(2026, 12, 7, 14), { ...NEW_YORK, hours: "h23" })).toBe("Today, 00:05");
});

test("no moment is the word for never, in the language of the clock; one ahead of now is today's", () => {
  expect(momentText(null, 0, SHANGHAI)).toBe("从未");
  expect(momentText(null, 0, NEW_YORK)).toBe("Never");
  expect(momentText(null, 0, TOKYO)).toBe("なし");
  expect(momentText(null, 0, SEOUL)).toBe("없음");
  // The clock of a device ahead of this computer's is an error of a clock, not a day to come.
  expect(momentText(seen(2026, 12, 7, 13), at(2026, 12, 7, 12), NEW_YORK)).toBe("Today, 8:00 AM");
  expect(momentText(seen(2026, 12, 7, 13), at(2026, 12, 6, 12), SHANGHAI)).toBe("今天 21:00");
});
