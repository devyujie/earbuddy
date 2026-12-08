import { Text, View, colorScheme, computed, signal, type Accessor } from "nsh";
import { Cell, Plot, type ColorScale, type Scale } from "nsh/base/plot";
import { s } from "../lib/i18n";
import { settings } from "../state/settings";
import { dayOf, durationText, guessed, today, usage, type Usage } from "../state/usage";
import { dayName, fullest, levelOf, monthMarks, monthName, palette, weekdayName, yearWeeks } from "./heatmap";
import { ROLE } from "./kit";

/**
 * The usage record as a heatmap under the rings on the home page, the way
 * Naive UI's heatmap draws one: the last weeks, a column a week, Monday at
 * the top, five colors from a day without use to the fullest. The squares
 * are one `Plot` of `nsh/base` (its `Cell` mark), drawn natively however
 * many there are, which finds the day under the pointer itself; the names
 * around the grid are the app's, and the settings say which of them and
 * what colors it has.
 *
 * The grid follows the record as it grows. It is read in a computed, since
 * a component's body runs once, and the plot is given its squares again only
 * when one of them changes color or the grid is laid out otherwise: the
 * record grows by a step every minute of use, and a color far more rarely.
 * What a square says is read from the record as it is, so the tooltip
 * follows the pointer and the record alike.
 */

/** The weeks shown at the least and the most. */
const LEAST_WEEKS = 9;
const MOST_WEEKS = 53;
/** A square at its smallest and its largest. */
const LEAST_CELL = 8;
const MOST_CELL = 13;
/** The room between two squares, and the column the weekday is named in. */
const GAP = 3;
const WEEK_LABEL = 28;

const DAY_MS = 24 * 60 * 60 * 1000;

/** One square: the band it is in along each axis, where its day stands on the scale (`0` to `4`), when its day begins, and what it says: the day's use in seconds, and how much of that was worked out from before the app was opened (the rest the app counted itself). */
interface Square {
  column: string;
  row: string;
  tone: string;
  at: number;
  seconds: number;
  guessed: number;
}

/** A day's use as one number, by day: what the app counted and what was worked out from before it was opened. */
const both = computed((): Usage => {
  const kept = usage();
  const found = guessed();
  const all: Usage = {};
  for (const day of new Set([...Object.keys(kept), ...Object.keys(found)])) all[day] = (kept[day] ?? 0) + (found[day] ?? 0);
  return all;
});

/** What the plot is given; it changes only as what the plot draws does. */
interface Drawn {
  data: Square[];
  x: Scale;
  y: Scale;
  color: ColorScale;
}

/** The scale's five places, for the plot's colors. */
const TONES = ["0", "1", "2", "3", "4"] as const;

/** `0` to `count - 1`, as the bands of an axis are named. */
const bands = (count: number): string[] => Array.from({ length: count }, (_, at) => String(at));

export function UsageHeat() {
  // How wide the grid has to be; nothing until it is laid out.
  const width = signal(0);
  // The scale's colors, in the theme and the appearance of the moment.
  const colors = computed(() => [...palette(settings().heatmapTheme, colorScheme() === "dark")]);
  return (
    <View testID="usage-heat" class="mt-14 flex-col" onLayout={(event) => width.set(Math.floor(event.bounds.size.width))}>
      <View class="flex-row items-center gap-6">
        <Text class={ROLE.heading}>{s("usageTitle")}</Text>
      </View>
      <View class="mt-4">
        <If when={width() > 0}>{() => <Year at={width} />}</If>
      </View>
      <View class="mt-4 flex-row items-center justify-between gap-6">
        <Text class={ROLE.meta}>{s("usageToday", { time: durationText(both()[today()] ?? 0) })}</Text>
        <If when={settings().heatmapScale}>
          <View class="flex-row items-center gap-1" testID="usage-scale">
            <Text class={ROLE.meta}>{s("usageLess")}</Text>
            {/* Five squares, as many as the scale has: each reads its color, so they follow the theme and the appearance. */}
            {Array.from({ length: 5 }, (_, at) => (
              <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: colors()[at] }} />
            ))}
            <Text class={ROLE.meta}>{s("usageMore")}</Text>
          </View>
        </If>
      </View>
      <If when={fullest(both()) === 0}>
        <Text class="mt-2 text-[13px] leading-[18px] text-muted-foreground">{s("usageEmpty")}</Text>
      </If>
    </View>
  );
}

/** The year as it is drawn, in the width it has: the squares, how they are placed, and the names around them. */
interface Grid {
  /** The squares in the order the plot takes its rows: week by week, Monday down. */
  squares: Square[];
  /** How the squares are placed. */
  shape: { columns: string[]; rows: string[]; between: number; width: number; height: number };
  /** A square, in points, and the room between two. */
  cell: number;
  gap: number;
  /** Where the months are named over the weeks. */
  marks: { week: number; at: number }[];
  /** When the first weekday named begins. */
  first: number;
}

/** The year's grid for `room` points: as many weeks as fit, nine at the least and fifty-three at the most; the room the squares leave goes between them, so the grid is as wide as the page. */
function shaped(room: number): Grid {
  const named = settings().heatmapWeeks;
  const free = room - (named ? WEEK_LABEL + GAP : 0);
  const weeks = Math.max(LEAST_WEEKS, Math.min(MOST_WEEKS, Math.floor((free + GAP) / (MOST_CELL + GAP))));
  const cell = Math.max(LEAST_CELL, Math.min(MOST_CELL, Math.floor((free - GAP * (weeks - 1)) / weeks)));
  const between = Math.max(GAP, (free - weeks * cell) / (weeks - 1));
  // The weeks end with the one of today, whose days still ahead are left out; today is where the record counts.
  const [year, month, day] = today().split("-").map(Number);
  const record = both();
  const found = guessed();
  const days = yearWeeks(record, new Date(year, month - 1, day), weeks);
  const most = fullest(record);
  const squares: Square[] = [];
  days.forEach((week, column) =>
    week.forEach((day, row) => {
      // Of a square: its color's place on the scale, and what it says (the day's use in all, and how much of that was worked out from before the app was opened).
      if (day !== null) squares.push({ column: String(column), row: String(row), tone: String(levelOf(day.seconds, most)), at: day.at, seconds: day.seconds ?? 0, guessed: found[dayOf(new Date(day.at))] ?? 0 });
    }),
  );
  return {
    squares,
    shape: { columns: bands(weeks), rows: bands(7), between: between / cell, width: weeks * cell + between * (weeks - 1), height: 7 * cell + between * 6 },
    cell,
    gap: between,
    marks: settings().heatmapMonths ? monthMarks(days) : [],
    first: days[0]?.find((it) => it !== null)?.at ?? Date.now(),
  };
}

function Year(props: { at: Accessor<number> }) {
  // In a computed: the grid is drawn again as the record grows (a minute of use, an earbud going), as the day changes and as its settings do.
  const grid = computed(() => shaped(props.at()));
  // What the plot draws from, kept as it is until a square changes color, the colors do, or the grid is laid out otherwise: the squares' own numbers change far more often.
  let kept: { key: string; drawn: Drawn } | null = null;
  const drawn = computed((): Drawn => {
    const { squares, shape } = grid();
    const colors = [...palette(settings().heatmapTheme, colorScheme() === "dark")];
    const key = [squares.map((square) => square.tone).join(""), `${shape.columns.length}x${shape.width}x${shape.height}x${shape.between}`, colors.join()].join("|");
    if (kept !== null && kept.key === key) return kept.drawn;
    kept = {
      key,
      drawn: {
        data: squares,
        x: { type: "band", domain: shape.columns, paddingInner: shape.between },
        y: { type: "band", domain: shape.rows, paddingInner: shape.between },
        color: { type: "ordinal", domain: [...TONES], range: colors, unknown: colors[0] },
      },
    };
    return kept.drawn;
  });
  return (
    <View class="flex-row" style={{ columnGap: GAP }} testID="usage-year">
      <If when={settings().heatmapWeeks}>
        <View class="flex-col" style={{ width: WEEK_LABEL, rowGap: grid().gap, marginTop: grid().marks.length > 0 ? 16 + GAP : 0 }}>
          {/* Seven rows, one a weekday: each reads its size and its name, so they follow the grid. */}
          {Array.from({ length: 7 }, (_, row) => (
            <Text class="whitespace-nowrap text-xs text-muted-foreground" style={{ height: grid().cell, lineHeight: grid().cell }}>
              {row % 2 === 1 ? weekdayName(grid().first + row * DAY_MS) : ""}
            </Text>
          ))}
        </View>
      </If>
      <View class="flex-col" style={{ rowGap: GAP }}>
        <If when={grid().marks.length > 0}>
          <View class="relative" style={{ height: 16, width: grid().shape.width }}>
            <Each of={grid().marks} key={(mark) => mark.week}>
              {(mark) => (
                <Text class="absolute whitespace-nowrap text-xs leading-4 text-muted-foreground" style={{ left: mark().week * (grid().cell + grid().gap), top: 0 }}>
                  {monthName(mark().at)}
                </Text>
              )}
            </Each>
          </View>
        </If>
        <Squares grid={grid} drawn={drawn} />
      </View>
    </View>
  );
}

/** The squares as one plot: each in the bands of its week and its weekday, colored by where its day stands on the scale. The pointer marks one, and what it says is shown beside the pointer. */
function Squares(props: { grid: Accessor<Grid>; drawn: Accessor<Drawn> }) {
  // The square the pointer rests on, and the one it left last for as long as it is off the grid: the plot fades its tooltip out on the row it reported last.
  const said = signal<number | null>(null);
  return (
    <Plot
      data={props.drawn().data}
      xScale={props.drawn().x}
      yScale={props.drawn().y}
      colorScale={props.drawn().color}
      // The pointer's parts follow it on a spring, so the tooltip glides from one square to the next.
      motion={{ enter: { duration: 120 }, exit: { duration: 180 }, pointer: { stiffness: 420, damping: 40 } }}
      tooltipPlacement="pointer"
      tooltipOffset={8}
      tooltipContent={<Tip grid={props.grid} said={said} />}
      onHoverChange={(event) => said.set(event.index ?? said())}
      accessibilityLabel={s("usageTitle")}
      testID="usage-grid"
      focusVisibleStyle={{ boxShadow: "inset 0 0 0 2px #00000040" }}
      style={{ width: props.grid().shape.width, height: props.grid().shape.height }}
    >
      <Cell x="column" y="row" color="tone" cornerRadii={2} hoverCellClass="rounded-[3px]" hoverCellStyle={{ boxShadow: "inset 0 0 0 1.5px #00000099" }} />
    </Plot>
  );
}

/** What the square said tells: its day and how long the earbuds were connected then, and, where part of that was worked out from before the app was opened, how it splits; all read as each is when it is drawn. */
function Tip(props: { grid: Accessor<Grid>; said: Accessor<number | null> }) {
  const at = () => props.grid().squares[props.said() ?? -1]?.at;
  const day = (): string | undefined => {
    const found = at();
    return found === undefined ? undefined : dayOf(new Date(found));
  };
  const seconds = () => both()[day() ?? ""] ?? 0;
  // How much of the day's use was worked out from before the app was opened; the rest the app counted itself.
  const worked = () => guessed()[day() ?? ""] ?? 0;
  return (
    <View class="flex-col rounded-md border border-border bg-popover px-2 py-1" style={{ boxShadow: "0 1px 3px #00000024" }} testID="usage-tip">
      <View class="flex-row items-center gap-1.5">
        <Text class="text-[13px] leading-[18px]">{at() === undefined ? "" : dayName(at()!)}</Text>
        <Text class="text-[13px] leading-[18px] text-muted-foreground">{at() === undefined ? "" : durationText(seconds())}</Text>
      </View>
      <If when={worked() > 0}>
        <Text class="mt-0.5 text-xs leading-4 text-muted-foreground">{s("usageSplit", { kept: durationText(seconds() - worked()), guessed: durationText(worked()) })}</Text>
      </If>
    </View>
  );
}
