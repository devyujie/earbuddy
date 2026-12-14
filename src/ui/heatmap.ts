import type { HeatmapTheme } from "../state/settings";
import { MONTHS, t, tongue, WEEKDAYS } from "../lib/i18n";
import { dayOf, type Usage } from "../state/usage";

/**
 * The usage heatmap's own arithmetic and colors, apart from the drawing:
 * the look is Naive UI's heatmap component's (a grid of days, Monday first,
 * five colors from a day without use to the fullest), and its built-in
 * themes are here by name.
 */

/** A heatmap's colors: a day without use, then four of more and more use. */
export type Palette = readonly [string, string, string, string, string];

/** A day's color, as a level of use: none, then one to four. */
export type Level = 0 | 1 | 2 | 3 | 4;

/** The color of a day without use: a grey off the paper. */
const IDLE = { light: "#ebedf0", dark: "#2d3139" } as const;

/** The themes a heatmap can be drawn in: as the component it follows comes, then its built-in ones. */
export const THEMES: readonly HeatmapTheme[] = ["default", "blue", "orange", "purple", "red"];

/** Naive UI's active colors: as its heatmap comes (GitHub's), and its built-in themes by name, from the lighter to the darker. */
const ACTIVE: Record<HeatmapTheme, readonly [string, string, string, string]> = {
  default: ["#9be9a8", "#40c463", "#30a14e", "#216e39"],
  blue: ["#c0e7ff", "#73b3ff", "#0969da", "#0550ae"],
  orange: ["#fed7aa", "#fb923c", "#ea580c", "#c2410c"],
  purple: ["#e9d5ff", "#c084fc", "#9333ea", "#7c3aed"],
  red: ["#fecaca", "#f87171", "#dc2626", "#b91c1c"],
};

/**
 * The five colors of a heatmap in a theme and an appearance. In the dark,
 * the more use, the brighter, as the light goes darker.
 */
export function palette(theme: HeatmapTheme, dark: boolean): Palette {
  const [a, b, c, d] = ACTIVE[theme];
  return dark ? [IDLE.dark, d, c, b, a] : [IDLE.light, a, b, c, d];
}

/** The use that fills the scale at the least: a fuller day stretches it. */
export const FULL_SECONDS = 4 * 3600;

/** How full a day is, from none to the whole scale: the scale is as the fullest day, or four hours, is long. */
export function levelOf(seconds: number | undefined, fullest: number): Level {
  if (seconds === undefined || seconds <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((seconds / Math.max(fullest, FULL_SECONDS)) * 4))) as Level;
}

/** The fullest day of a record, in seconds; none is 0. */
export function fullest(record: Usage): number {
  let max = 0;
  for (const key in record) {
    const value = record[key];
    if (value > max) max = value;
  }
  return max;
}

/** How wide the grid can be: the weeks it shows at the least and the most. */
const LEAST_WEEKS = 9;
const MOST_WEEKS = 53;
/** A square at its smallest and its largest, in points. */
const LEAST_CELL = 8;
const MOST_CELL = 13;
/** The least room between two squares, in points. */
export const LEAST_GAP = 3;
/** The column the weekday is named in, in points. */
export const WEEK_LABEL = 28;
const WEEK_ROOM = WEEK_LABEL + LEAST_GAP;

/** How the year's grid is laid out in the width it has. */
export interface GridShape {
  /** The weeks it shows. */
  weeks: number;
  /** A square, in points. */
  cell: number;
  /** The room between two squares, in points: the squares at their largest leave the rest of the width to it, so that the grid is as wide as the page. */
  between: number;
  /** `between` the way a band scale takes a gap: a share of a square's step, the square and the room after it, so from 0 up to under 1. A share of the square alone would pass 1 on a wide window, and a band scale would then make every square narrower than nothing, which draws none (the grid was blank in a maximized window until 2026-12-10). */
  inner: number;
  /** The squares with the room between them, across and down, in points. */
  width: number;
  height: number;
}

/**
 * The year's grid for `room` points: as many weeks as fit, nine at the least
 * and fifty-three at the most, with squares from eight to thirteen points;
 * what they leave goes between them. `named` says whether the weekday column
 * stands before the grid.
 */
export function shape(room: number, named: boolean): GridShape {
  const free = Math.max(0, room - (named ? WEEK_ROOM : 0));
  const weeks = Math.max(LEAST_WEEKS, Math.min(MOST_WEEKS, Math.floor((free + LEAST_GAP) / (MOST_CELL + LEAST_GAP))));
  const cell = Math.max(LEAST_CELL, Math.min(MOST_CELL, Math.floor((free - LEAST_GAP * (weeks - 1)) / weeks)));
  const between = Math.max(LEAST_GAP, (free - weeks * cell) / (weeks - 1));
  const step = cell + between;
  return {
    weeks,
    cell,
    between,
    inner: between / step,
    width: weeks * cell + between * (weeks - 1),
    height: 7 * cell + between * 6,
  };
}

/** A day of a heatmap: when it begins, the use recorded of it (`undefined` without a record), and whether it is still ahead. */
export interface Day {
  at: number;
  seconds: number | undefined;
  future: boolean;
}

/** A week: seven days from Monday, those out of the grid left out. */
export type Week = readonly (Day | null)[];

/** The Monday of the week `date` is in. */
function monday(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
}

/** The year view's weeks, `count` of them from Monday: ending with the week of `now`, whose days still ahead are left out. */
export function yearWeeks(record: Usage, now: Date, count: number): Week[] {
  const start = monday(now);
  const cutoff = now.getTime();
  // Walk one mutable Date forward across the grid instead of constructing ~371 Date objects per layout.
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7 * (count - 1));
  const weeks: Week[] = new Array(count);
  for (let w = 0; w < count; w++) {
    const days: (Day | null)[] = new Array(7);
    for (let d = 0; d < 7; d++) {
      const at = cursor.getTime();
      days[d] = at > cutoff ? null : { at, seconds: record[dayOf(cursor)], future: false };
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks[w] = days;
  }
  return weeks;
}

/** Where the months are named over the year view: the week a month begins in, for the months with as many as three weeks of the grid. */
export function monthMarks(weeks: Week[]): { week: number; at: number }[] {
  const months = new Map<string, { week: number; count: number }>();
  weeks.forEach((week, at) => {
    const first = week.find((day) => day !== null);
    if (!first) return;
    const date = new Date(first.at);
    const name = `${date.getFullYear()}-${date.getMonth()}`;
    const month = months.get(name) ?? { week: at, count: 0 };
    month.count += 1;
    months.set(name, month);
  });
  return [...months.values()]
    .filter((month) => month.count >= 3)
    .map((month) => ({ week: month.week, at: weeks[month.week].find((day) => day !== null)!.at }));
}

/** A day of the week, as the heatmap names it: short, from Monday. */
export function weekdayName(at: number): string {
  const day = (new Date(at).getDay() + 6) % 7;
  return WEEKDAYS[tongue()][day];
}

/** A month, as the heatmap names it over its weeks. */
export function monthName(at: number): string {
  const month = new Date(at).getMonth();
  return t(`${month + 1}月`, MONTHS[month], `${month + 1}月`, `${month + 1}월`);
}

/** A day, as a tooltip names it: "12月3日", "Dec 3". */
export function dayName(at: number): string {
  const date = new Date(at);
  const text = monthName(at);
  return t(`${text}${date.getDate()}日`, `${text} ${date.getDate()}`, `${text}${date.getDate()}日`, `${text} ${date.getDate()}일`);
}
