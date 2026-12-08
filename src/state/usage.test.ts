// `nsh test` runs this file in a headless runner: how the use of the earbuds
// is counted by the day, kept and read back, and drawn as a heatmap.
import { expect, test } from "nsh/test";
import { count, dayBefore, dayOf, durationText, nextMidnight, nextStep, read, reckoned, spent, type Counting } from "../state/usage";
import { fullest, levelOf, monthMarks, palette, weekdayName, yearWeeks } from "../ui/heatmap";

/** A local date, read back as the time it begins. */
const at = (year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number => new Date(year, month, day, hour, minute, second).getTime();

/** The day of the month of a day of the grid, `null` where the grid has none. */
const dates = (week: readonly ({ at: number } | null)[]): (number | null)[] => week.map((day) => (day === null ? null : new Date(day.at).getDate()));

test("a day is named by the clock where the person is", () => {
  expect(dayOf(new Date(2026, 11, 7, 0, 5))).toBe("2026-12-07");
  expect(dayOf(new Date(2026, 0, 3, 23, 59))).toBe("2026-01-03");
  expect(dayBefore(1, new Date(2026, 11, 7))).toBe("2026-12-06");
  // Over the short February of 2026.
  expect(dayBefore(31, new Date(2026, 2, 1))).toBe("2026-01-29");
  // The last of a leap year: 365 days back is the year's first day, 366 the last of the year before.
  expect(dayBefore(365, new Date(2024, 11, 31))).toBe("2024-01-01");
  expect(dayBefore(366, new Date(2024, 11, 31))).toBe("2023-12-31");
});

test("use goes to the day it is spent in, split where it crosses midnight", () => {
  expect(spent({}, at(2026, 11, 7, 23, 30), 60 * 60 * 1000)).toEqual({ "2026-12-07": 1800, "2026-12-08": 1800 });
  expect(spent({}, at(2026, 11, 7, 10), 60 * 60 * 1000)).toEqual({ "2026-12-07": 3600 });
  // Added to what the day has already.
  expect(spent({ "2026-12-07": 600 }, at(2026, 11, 7, 10), 60 * 1000)).toEqual({ "2026-12-07": 660 });
  expect(spent({}, at(2026, 11, 7, 10), 0)).toEqual({});
});

test("a stretch of use reads in words, in the language shown", () => {
  expect(durationText(20)).toBe("under a minute");
  expect(durationText(35 * 60)).toBe("35 min");
  expect(durationText(60 * 60)).toBe("1 h");
  expect(durationText((60 + 20) * 60)).toBe("1 h 20 min");
});

test("what was saved is read as far as it reads, the latest days alone", () => {
  const now = new Date(2026, 11, 7);
  expect(read("nonsense", now)).toEqual({});
  expect(read(null, now)).toEqual({});
  expect(read({ "2026-12-06": 120, "2026-12-07": 30, yesterday: 5, "2026-13-40": 9, "2026-02-30": 7, "2026-12-05": -3, "2026-12-04": "60", "2020-01-01": 999 }, now)).toEqual({ "2026-12-06": 120, "2026-12-07": 30 });
});

test("the count takes the time while an earbud is connected, and ends it when it goes", () => {
  const start: Counting = { previous: at(2026, 11, 7, 10, 0), since: null };
  // Seen connected at 10:00:40, and a step at 10:01: nothing is added yet; the count begins when they were seen.
  const first = count(start, {}, at(2026, 11, 7, 10, 1), true, at(2026, 11, 7, 10, 0, 40));
  expect(first.added).toBe(false);
  expect(first.state.since).toBe(at(2026, 11, 7, 10, 0, 40));
  // Still connected at 10:02: the 80 seconds since are use.
  const next = count(first.state, first.record, at(2026, 11, 7, 10, 2), true, first.state.previous);
  expect(next.record).toEqual({ "2026-12-07": 80 });
  expect(next.added).toBe(true);
  // Gone by 10:03, as the reading at 10:02:30 saw: the use ends there, and the count stands idle.
  const gone = count(next.state, next.record, at(2026, 11, 7, 10, 3), false, at(2026, 11, 7, 10, 2, 30));
  expect(gone.record).toEqual({ "2026-12-07": 110 });
  expect(gone.state.since).toBe(null);
  // Nothing is added while none is connected.
  expect(count(gone.state, gone.record, at(2026, 11, 7, 10, 4), false, gone.state.previous).added).toBe(false);
  // Still connected an hour after the step before (the computer slept): a silence of more than five minutes is not use, and the count begins again now.
  const slept = count({ previous: at(2026, 11, 7, 10, 2), since: at(2026, 11, 7, 10, 2) }, {}, at(2026, 11, 7, 12), true, at(2026, 11, 7, 10, 20));
  expect(slept.record).toEqual({});
  expect(slept.added).toBe(false);
  expect(slept.state.since).toBe(at(2026, 11, 7, 12));
  // Five minutes is still one stretch.
  expect(count({ previous: at(2026, 11, 7, 11, 55), since: at(2026, 11, 7, 11, 57) }, {}, at(2026, 11, 7, 12, 2), true, at(2026, 11, 7, 11, 57)).record).toEqual({ "2026-12-07": 300 });
});

test("the count wakes as each minute of use ends while an earbud is connected, and at midnight whatever is connected", () => {
  const since = at(2026, 11, 7, 10, 0, 40);
  // The minute that ends next, counted from when the earbuds were seen: 10:01:40 wherever the step is asked in between.
  expect(nextStep(at(2026, 11, 7, 10, 0, 40), since)).toBe(at(2026, 11, 7, 10, 1, 40));
  expect(nextStep(at(2026, 11, 7, 10, 1, 20), since)).toBe(at(2026, 11, 7, 10, 1, 40));
  // Just past one: the next. Ten minutes less ten seconds on from the count's start, the minute that ends at 10:10:40.
  expect(nextStep(at(2026, 11, 7, 10, 1, 40), since)).toBe(at(2026, 11, 7, 10, 2, 40));
  expect(nextStep(at(2026, 11, 7, 10, 10, 30), since)).toBe(at(2026, 11, 7, 10, 10, 40));
  // With none connected it never wakes for a step.
  expect(nextStep(at(2026, 11, 7, 10, 0, 40), null)).toBe(Infinity);
  // Midnight is a day's width on: over a year's end, and over February's end of a common year and of a leap year.
  expect(nextMidnight(at(2026, 11, 31, 23, 59, 59))).toBe(at(2027, 0, 1));
  expect(nextMidnight(at(2026, 1, 28, 12))).toBe(at(2026, 2, 1));
  expect(nextMidnight(at(2024, 1, 28, 12))).toBe(at(2024, 1, 29));
});

test("the use before the app was opened is worked out from when the connection began, and not over what the app already counted", () => {
  // Connected at nine, the app opened at two in the afternoon: five hours are worked out.
  expect(reckoned({}, at(2026, 11, 7, 9), null, at(2026, 11, 7, 14))).toEqual({ record: { "2026-12-07": 5 * 3600 }, covered: at(2026, 11, 7, 14) });
  // Restarted at three within the same connection: the hour since, and not the five hours again.
  expect(reckoned({ "2026-12-07": 5 * 3600 }, at(2026, 11, 7, 9), at(2026, 11, 7, 14), at(2026, 11, 7, 15))).toEqual({ record: { "2026-12-07": 6 * 3600 }, covered: at(2026, 11, 7, 15) });
  // The earbuds connect again at five: from then, whatever went on before.
  expect(reckoned({}, at(2026, 11, 7, 17), at(2026, 11, 7, 15), at(2026, 11, 7, 19))).toEqual({ record: { "2026-12-07": 2 * 3600 }, covered: at(2026, 11, 7, 19) });
  // Windows does not say when the connection began: nothing is worked out.
  expect(reckoned({}, null, null, at(2026, 11, 7, 14))).toBeNull();
  // Under a minute is nothing to say.
  expect(reckoned({}, at(2026, 11, 7, 13, 59, 30), null, at(2026, 11, 7, 14))).toBeNull();
  // Over midnight the time goes part to each day.
  expect(reckoned({}, at(2026, 11, 7, 20), null, at(2026, 11, 8, 2))).toEqual({ record: { "2026-12-07": 4 * 3600, "2026-12-08": 2 * 3600 }, covered: at(2026, 11, 8, 2) });
  // Two days of connection are no more than a night's: the last twelve hours.
  expect(reckoned({}, at(2026, 11, 6, 18), null, at(2026, 11, 8, 15))).toEqual({ record: { "2026-12-08": 12 * 3600 }, covered: at(2026, 11, 8, 15) });
  // A step of the count says up to when use is accounted: now while it runs, the moment it was seen gone, and nothing with none connected.
  expect(count({ previous: at(2026, 11, 7, 9), since: at(2026, 11, 7, 9) }, {}, at(2026, 11, 7, 9, 2), true, at(2026, 11, 7, 9)).till).toBe(at(2026, 11, 7, 9, 2));
  expect(count({ previous: at(2026, 11, 7, 9), since: at(2026, 11, 7, 9) }, {}, at(2026, 11, 7, 9, 5), false, at(2026, 11, 7, 9, 3)).till).toBe(at(2026, 11, 7, 9, 3));
  expect(count({ previous: at(2026, 11, 7, 9), since: null }, {}, at(2026, 11, 7, 9, 5), false, at(2026, 11, 7, 9, 3)).till).toBeNull();
});

test("how full a day is, against the fullest one", () => {
  expect(fullest({})).toBe(0);
  expect(fullest({ a: 60, b: 90 })).toBe(90);
  // The scale is four hours at the least, so that one short day is not the darkest there is.
  expect(levelOf(undefined, 0)).toBe(0);
  expect(levelOf(0, 0)).toBe(0);
  expect(levelOf(5 * 60, 5 * 60)).toBe(1);
  expect(levelOf(90 * 60, 90 * 60)).toBe(2);
  expect(levelOf(4 * 3600, 0)).toBe(4);
  // A fuller day stretches the scale.
  expect(levelOf(4 * 3600, 8 * 3600)).toBe(2);
  expect(levelOf(9 * 3600, 8 * 3600)).toBe(4);
});

test("each theme has its five colors, light and dark", () => {
  expect(palette("default", false)).toEqual(["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"]);
  // In the dark, the more use the brighter.
  expect(palette("default", true)).toEqual(["#2d3139", "#216e39", "#30a14e", "#40c463", "#9be9a8"]);
  expect(palette("red", false)[1]).toBe("#fecaca");
  expect(palette("purple", false)[4]).toBe("#7c3aed");
});

test("the year view is weeks from Monday up to today, and names the months over them", () => {
  // Sunday the 6th of December, 2026: its week is six days long so far, from Monday the 30th of November. Ten weeks begin the 28th of September.
  const now = new Date(2026, 11, 6, 12);
  const weeks = yearWeeks({ "2026-12-03": 600, "2026-11-30": 60, "2026-12-06": 30 }, now, 10);
  expect(weeks).toHaveLength(10);
  expect(dates(weeks[9])).toEqual([30, 1, 2, 3, 4, 5, 6]);
  expect([new Date(weeks[0][0]!.at).getMonth(), new Date(weeks[0][0]!.at).getDate()]).toEqual([8, 28]);
  expect(weeks[0][0]!.seconds).toBeUndefined();
  expect([weeks[9][0]!.seconds, weeks[9][3]!.seconds, weeks[9][6]!.seconds]).toEqual([60, 600, 30]);
  // A month is named where its weeks begin, the months with three weeks of the grid at least: October and November.
  expect(monthMarks(weeks).map((mark) => ({ at: mark.at, week: mark.week }))).toEqual([
    { at: at(2026, 9, 5), week: 1 },
    { at: at(2026, 10, 2), week: 5 },
  ]);
  expect(weekdayName(at(2026, 11, 8))).toBe("Tue");
});
