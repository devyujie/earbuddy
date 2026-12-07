import { Text, View, colorScheme, effect, signal, token, untracked } from "nsh";
import { Button } from "nsh/base";
import { Cell, Plot } from "nsh/base/plot";
import { motion } from "../state/appearance";
import { s } from "../lib/i18n";
import { settings } from "../state/settings";
import { dayOf, durationText, heatMonth, heatView, usage, type HeatView } from "../state/usage";
import { dayName, fullest, levelOf, monthMarks, monthName, monthTitle, monthWeeks, monthsBack, palette, weekdayName, yearWeeks, type Week } from "./heatmap";
import { Icon, ROLE, Segmented, type Segment } from "./kit";

/**
 * The usage record as a heatmap at the foot of the home page, the way Naive
 * UI's heatmap draws one: days in columns of a week, Monday at the top, five
 * colors from a day without use to the fullest. The squares are one `Plot`
 * of `nsh/base` (its `Cell` mark), drawn natively however many there are,
 * which finds the day under the pointer itself; the names around the grid
 * are the app's. The year view is the last weeks to today; the month view
 * is one month at a time, with its days numbered. The person moves between
 * the two in a segmented control of the app's own, and the settings say
 * what labels and colors it has.
 */

/** The weeks the year view shows at the least and the most. */
const LEAST_WEEKS = 9;
const MOST_WEEKS = 53;
/** A square of the year view at its smallest and its largest. */
const LEAST_CELL = 8;
const MOST_CELL = 13;
/** The room between two squares, and the column the year view names the weekday in. */
const GAP = 3;
const WEEK_LABEL = 28;
/** A square of the month view: as large as the width allows, within this. */
const MONTH_CELL = 46;
const MONTH_GAP = 6;
/** How far back the month view goes, in months. */
const MOST_MONTHS = 24;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The views, as the segmented control takes them. */
const views = (): readonly Segment<HeatView>[] => [
  { value: "month", label: s("viewMonth") },
  { value: "year", label: s("viewYear") },
];

/** One square of the grid: the band it is in along each axis, the day, and what the day says. */
interface Square {
  column: string;
  row: string;
  /** Where the day stands on the scale, `0` to `4`. */
  tone: string;
  at: number;
  seconds: number | undefined;
}

/** The scale's five places, for the plot's colors. */
const TONES = ["0", "1", "2", "3", "4"] as const;
/** `0` to `count - 1`, as the bands of an axis are named. */
const bands = (count: number): string[] => Array.from({ length: count }, (_, at) => String(at));

/**
 * The squares of a grid of weeks: a week a column and a weekday a row
 * (Monday the first), or the other way round when `turned` (a month's
 * calendar). A day still ahead is left out: it is not a reading.
 */
function squares(weeks: readonly Week[], turned: boolean, fullest: number): Square[] {
  const out: Square[] = [];
  weeks.forEach((week, along) =>
    week.forEach((day, across) => {
      if (day === null || day.future) return;
      out.push({ column: String(turned ? across : along), row: String(turned ? along : across), tone: String(levelOf(day.seconds, fullest)), at: day.at, seconds: day.seconds });
    }),
  );
  return out;
}

export function UsageHeat() {
  const config = settings;
  const view = heatView;
  const width = signal(0);
  // The squares go out and come in again with each change of view.
  const fresh = signal(false);
  let seen = false;
  effect(() => {
    view();
    heatMonth();
    untracked(() => {
      if (!seen) {
        seen = true;
        return;
      }
      fresh.set(true);
      requestAnimationFrame(() => requestAnimationFrame(() => fresh.set(false)));
    });
  });
  const month = () => monthsBack(heatMonth());
  const today = usage()[dayOf(new Date())];
  // Nothing is laid out yet: a grid sized for a width of 0 would be drawn and then drawn again.
  const laid = () => width() > 0;
  return (
    <View testID="usage-heat" class="mt-14 flex-col" onLayout={(event) => width.set(Math.floor(event.bounds.size.width))}>
      <View class="flex-row items-center justify-between gap-6">
        <Text class={ROLE.heading}>{s("usageTitle")}</Text>
        <Segmented<HeatView> label={s("usageTitle")} options={views()} value={() => view()} onChange={(next) => heatView.set(next)} />
      </View>
      <View class="mt-4" style={{ opacity: fresh() ? 0 : 1, transitionProperty: "opacity", transitionDuration: motion() ? 180 : 0 }}>
        <If when={laid() && view() === "year"}>{() => <Year width={width()} />}</If>
        <If when={laid() && view() === "month"}>{() => <Month width={width()} year={month().year} at={month().month} />}</If>
      </View>
      <View class="mt-4 flex-row items-center justify-between gap-6">
        <Text class={ROLE.meta}>{s("usageToday", { time: durationText(today ?? 0) })}</Text>
        <If when={config().heatmapScale}>
          <View class="flex-row items-center gap-1" testID="usage-scale">
            <Text class={ROLE.meta}>{s("usageLess")}</Text>
            {palette(config().heatmapTheme, colorScheme() === "dark").map((shade) => (
              <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: shade }} />
            ))}
            <Text class={ROLE.meta}>{s("usageMore")}</Text>
          </View>
        </If>
      </View>
      <If when={fullest(usage()) === 0}>
        <Text class="mt-2 text-[13px] leading-[18px] text-muted-foreground">{s("usageEmpty")}</Text>
      </If>
    </View>
  );
}

/** How the squares of a grid are placed. */
interface Shape {
  /** The bands along each axis. */
  columns: string[];
  rows: string[];
  /** A square, in points. */
  cell: number;
  tall: number;
  /** The room between two squares along each axis, as a share of a square (the band scales' padding). */
  across: number;
  down: number;
  /** The grid's size, in points. */
  width: number;
  height: number;
}

/**
 * A view's squares as one plot: each in the bands of its column and its
 * row, colored by where its day stands on the scale. The pointer (or the
 * keys) marks one, and what it says is shown beside the pointer.
 */
function Squares(props: { squares: Square[]; shape: Shape; testID: string }) {
  const hover = signal<number | null>(null);
  const shown = (): Square | undefined => {
    const at = hover();
    return at === null ? undefined : props.squares[at];
  };
  const colors = palette(settings().heatmapTheme, colorScheme() === "dark");
  return (
    <Plot
      data={props.squares}
      xScale={{ type: "band", domain: props.shape.columns, paddingInner: props.shape.across }}
      yScale={{ type: "band", domain: props.shape.rows, paddingInner: props.shape.down }}
      colorScale={{ type: "ordinal", domain: [...TONES], range: [...colors], unknown: colors[0] }}
      motion={{ enter: { duration: 120 }, exit: { duration: 180 } }}
      tooltipPlacement="pointer"
      tooltipOffset={8}
      tooltipContent={
        <If when={shown() !== undefined}>
          {() => {
            const day = shown()!;
            return (
              <View class="flex-row items-center gap-1.5 rounded-md border border-border bg-popover px-2 py-1" style={{ boxShadow: "0 1px 3px #00000024" }}>
                <Text class="text-[13px] leading-[18px]">{dayName(day.at)}</Text>
                <Text class="text-[13px] leading-[18px] text-muted-foreground">{durationText(day.seconds ?? 0)}</Text>
              </View>
            );
          }}
        </If>
      }
      onHoverChange={(event) => hover.set(event.index)}
      accessibilityLabel={s("usageTitle")}
      testID={props.testID}
      focusVisibleStyle={{ boxShadow: "inset 0 0 0 2px #00000040" }}
      style={{ width: props.shape.width, height: props.shape.height }}
    >
      <Cell x="column" y="row" color="tone" cornerRadii={2} hoverCellClass="rounded-[3px]" hoverCellStyle={{ boxShadow: "inset 0 0 0 1.5px #00000099" }} />
    </Plot>
  );
}

/** The year view: the weeks as columns, the months named over the ones they begin in, the weekdays named at every other row. */
function Year(props: { width: number }) {
  const config = settings;
  const named = config().heatmapWeeks;
  const record = usage();
  const whole = fullest(record);
  const room = props.width - (named ? WEEK_LABEL + GAP : 0);
  const count = Math.max(LEAST_WEEKS, Math.min(MOST_WEEKS, Math.floor((room + GAP) / (MOST_CELL + GAP))));
  const cell = Math.max(LEAST_CELL, Math.min(MOST_CELL, Math.floor((room - GAP * (count - 1)) / count)));
  // What the squares leave of the width goes between them, so the grid is as wide as the page: three at the least.
  const between = Math.max(GAP, (room - count * cell) / (count - 1));
  const days = yearWeeks(record, new Date(), count);
  const marks = config().heatmapMonths ? monthMarks(days) : [];
  const first = days[0]?.find((day) => day !== null)?.at ?? Date.now();
  const shape: Shape = {
    columns: bands(count),
    rows: bands(7),
    cell,
    tall: cell,
    across: between / cell,
    down: between / cell,
    width: count * cell + between * (count - 1),
    height: 7 * cell + between * 6,
  };
  return (
    <View class="flex-row" style={{ columnGap: GAP }} testID="usage-year">
      <If when={named}>
        <View class="flex-col" style={{ width: WEEK_LABEL, rowGap: between, marginTop: marks.length > 0 ? 16 + GAP : 0 }}>
          {Array.from({ length: 7 }, (_, row) => (
            <Text class="whitespace-nowrap text-xs text-muted-foreground" style={{ height: cell, lineHeight: cell }}>
              {row % 2 === 1 ? weekdayName(first + row * DAY_MS) : ""}
            </Text>
          ))}
        </View>
      </If>
      <View class="flex-col" style={{ rowGap: GAP }}>
        <If when={marks.length > 0}>
          <View class="relative" style={{ height: 16, width: shape.width }}>
            {marks.map((mark) => (
              <Text class="absolute whitespace-nowrap text-xs leading-4 text-muted-foreground" style={{ left: mark.week * (cell + between), top: 0 }}>
                {monthName(mark.at)}
              </Text>
            ))}
          </View>
        </If>
        <Squares squares={squares(days, false, whole)} shape={shape} testID="usage-year-grid" />
      </View>
    </View>
  );
}

/** One month: its days in rows of seven from Monday, each numbered in its square; a step to the month before and after. */
function Month(props: { width: number; year: number; at: number }) {
  const config = settings;
  const record = usage();
  const whole = fullest(record);
  const days = monthWeeks(record, props.year, props.at, new Date());
  const cell = Math.max(26, Math.min(MONTH_CELL, Math.floor((props.width - MONTH_GAP * 6) / 7)));
  const tall = Math.round(cell * 0.8);
  const monday = new Date(props.year, props.at, 1 - ((new Date(props.year, props.at, 1).getDay() + 6) % 7)).getTime();
  const shape: Shape = {
    columns: bands(7),
    rows: bands(days.length),
    cell,
    tall,
    across: MONTH_GAP / cell,
    down: MONTH_GAP / tall,
    width: 7 * cell + MONTH_GAP * 6,
    height: days.length * tall + MONTH_GAP * (days.length - 1),
  };
  const shown = squares(days, true, whole);
  // The days still ahead: no square, but their numbers, where their squares will be.
  const future = days.flatMap((week, along) =>
    week.flatMap((day, across) => (day?.future ? [{ at: day.at, left: across * (cell + MONTH_GAP), top: along * (tall + MONTH_GAP) }] : [])),
  );
  return (
    <View class="flex-col" testID="usage-month">
      <View class="flex-row items-center gap-1">
        <Step where={-1} />
        <If when={config().heatmapMonths}>
          <Text class="min-w-[150px] text-center text-sm font-medium leading-5">{monthTitle(props.year, props.at)}</Text>
        </If>
        <Step where={1} />
      </View>
      <View class="mt-3 flex-col" style={{ rowGap: MONTH_GAP }}>
        <If when={config().heatmapWeeks}>
          <View class="flex-row" style={{ columnGap: MONTH_GAP }}>
            {Array.from({ length: 7 }, (_, day) => (
              <Text class="text-center text-xs leading-4 text-muted-foreground" style={{ width: cell }}>
                {weekdayName(monday + day * DAY_MS)}
              </Text>
            ))}
          </View>
        </If>
        <View style={{ width: shape.width, height: shape.height }}>
          <Squares squares={shown} shape={shape} testID="usage-month-grid" />
          {future.map((day) => (
            <Text class="absolute m-1.5 text-xs leading-4 text-muted-foreground" style={{ left: day.left, top: day.top }}>
              {new Date(day.at).getDate()}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

/** A step to the month before (`-1`) or after (1). */
function Step(props: { where: -1 | 1 }) {
  return (
    <Button
      onPress={() => heatMonth.update((months) => Math.min(MOST_MONTHS, Math.max(0, months - props.where)))}
      disabled={props.where === 1 && heatMonth() === 0}
      accessibilityLabel={props.where === -1 ? s("monthEarlier") : s("monthLater")}
      class="h-7 w-7 items-center justify-center rounded-md active:opacity-70"
      style={{ cursor: "pointer", rotate: props.where === -1 ? "90deg" : "-90deg" }}
    >
      <Icon name="chevron" color={token("muted-foreground")} />
    </Button>
  );
}
