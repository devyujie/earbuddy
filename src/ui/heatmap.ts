import type { HeatmapTheme } from "../state/settings";
import { t } from "../lib/i18n";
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
  return Math.max(0, ...Object.values(record));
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
  const today = start.getDate() - 7 * (count - 1);
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(start.getFullYear(), start.getMonth(), today + week * 7 + day);
      return date.getTime() > now.getTime() ? null : { at: date.getTime(), seconds: record[dayOf(date)], future: false };
    }),
  );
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

/** The month view's weeks: the days of the month, from Monday, those of the months beside it left out. */
export function monthWeeks(record: Usage, year: number, month: number, now: Date): Week[] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = week * 7 + day - lead + 1;
      if (date < 1 || date > days) return null;
      return { at: new Date(year, month, date).getTime(), seconds: record[dayOf(new Date(year, month, date))], future: new Date(year, month, date).getTime() > now.getTime() };
    }),
  );
}

/** A day of the week, as the heatmap names it: short, from Monday. */
export function weekdayName(at: number): string {
  const day = (new Date(at).getDay() + 6) % 7;
  return t("一二三四五六日"[day], ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][day]);
}

/** A month, as the heatmap names it over its weeks. */
export function monthName(at: number): string {
  const date = new Date(at);
  return t(`${date.getMonth() + 1}月`, ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getMonth()]);
}

/** A day, as a tooltip names it: "12月3日", "Dec 3". */
export function dayName(at: number): string {
  const date = new Date(at);
  return t(`${date.getMonth() + 1}月${date.getDate()}日`, `${monthName(at)} ${date.getDate()}`);
}

/** A month, as it is named in full when it is the whole view. */
export function monthTitle(year: number, month: number): string {
  return t(`${year} 年 ${month + 1} 月`, `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month]} ${year}`);
}

/** The year and month `months` back from this one. */
export function monthsBack(months: number, now: Date = new Date()): { year: number; month: number } {
  const date = new Date(now.getFullYear(), now.getMonth() - months, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}
