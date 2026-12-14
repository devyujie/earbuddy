import { Text, View, cleanup, colorScheme, computed, signal, type Accessor } from "nsh";
import { Cell, Plot, type ColorScale, type Scale } from "nsh/base/plot";
import { s, tongue, WEEKDAYS } from "../lib/i18n";
import { chosen } from "../state/settings";
import { dayOf, durationText, today, usage } from "../state/usage";
import { dayName, fullest, LEAST_GAP, levelOf, monthMarks, monthName, palette, shape, WEEK_LABEL, yearWeeks } from "./heatmap";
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
 *
 * The record stands at the foot of the page when the page is taller than
 * its content: its room above takes what is left. Where the content is
 * taller than the window it follows the rings as it always did, with a
 * room of its own above.
 */

/** The room between the weekday column and the grid, and under the month names. */
const GAP = LEAST_GAP;
/** The record's room above, under the rings: the least it has when it stands at the foot of the page. */
const ROOM_ABOVE = 56;

/** Static indices for `<Each>` so reactive color/weekday updates never rebuild host sibling trees. */
const SCALE_SLOTS: readonly number[] = [0, 1, 2, 3, 4];
const WEEK_ROWS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

/** One square: the band it is in along each axis, where its day stands on the scale (`0` to `4`), when its day begins, and what it says: the day's use in seconds. */
interface Square {
  column: string;
  row: string;
  tone: string;
  at: number;
  seconds: number;
}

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
  // Coalesce rapid resize layout events to at most one grid rebuild per animation frame.
  let pendingWidth: number | null = null;
  let resizeFrame: number | null = null;
  cleanup(() => {
    if (resizeFrame !== null) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = null;
    }
  });
  const onWidth = (next: number) => {
    if (next <= 0) return;
    if (width() === 0) {
      // First layout applies synchronously so initial render paints immediately without a blank frame.
      width.set(next);
      return;
    }
    if (next === width()) return;
    pendingWidth = next;
    if (resizeFrame !== null) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      if (pendingWidth !== null && pendingWidth !== width()) width.set(pendingWidth);
      pendingWidth = null;
    });
  };
  // Shared computed for the fullest day so empty-state check and grid layout scan `usage()` once.
  const peak = computed(() => fullest(usage()));
  // The scale's colors, in the theme and the appearance of the moment (each read on its own: no other setting has them read again).
  const colors = computed(() => [...palette(chosen.heatmapTheme(), colorScheme() === "dark")]);
  return (
    // Its room above is a margin that takes what the page leaves (the record stands at its foot), from the least room there is.
    <View testID="usage-heat" class="mt-auto flex-col" style={{ paddingTop: ROOM_ABOVE }} onLayout={(event) => onWidth(Math.floor(event.bounds.size.width))}>
      <View class="flex-row items-center gap-6">
        <Text class={ROLE.heading}>{s("usageTitle")}</Text>
      </View>
      <View class="mt-4">
        <If when={width() > 0}>{() => <Year at={width} peak={peak} />}</If>
      </View>
      <View class="mt-4 flex-row items-center justify-between gap-6">
        <Text class={ROLE.meta}>{s("usageToday", { time: durationText(usage()[today()] ?? 0) })}</Text>
        <If when={chosen.heatmapScale()}>
          <View class="flex-row items-center gap-1" testID="usage-scale">
            <Text class={ROLE.meta}>{s("usageLess")}</Text>
            {/* Five squares kept by `<Each>`: theme/appearance changes only update backgroundColor in place. */}
            <Each of={SCALE_SLOTS} key={(slot: number) => slot}>
              {(slot) => <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: colors()[slot()] }} />}
            </Each>
            <Text class={ROLE.meta}>{s("usageMore")}</Text>
          </View>
        </If>
      </View>
      <If when={peak() === 0}>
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
}

/** The year's grid for `room` points: as many weeks as fit, nine at the least and fifty-three at the most; the room the squares leave goes between them, so the grid is as wide as the page. */
function shaped(room: number, most: number): Grid {
  // Its own three settings, each read alone: the grid is not drawn again for a setting that is none of theirs.
  const named = chosen.heatmapWeeks();
  const months = chosen.heatmapMonths();
  const laid = shape(room, named);
  const { weeks, cell, between, inner, width, height } = laid;
  // The weeks end with the one of today, whose days still ahead are left out; today is where the record counts.
  const [year, month, day] = today().split("-").map(Number);
  const record = usage();
  const days = yearWeeks(record, new Date(year, month - 1, day), weeks);
  const squares: Square[] = [];
  days.forEach((week, column) =>
    week.forEach((day, row) => {
      // Of a square: its color's place on the scale, and what it says (the day's use in seconds).
      if (day !== null) squares.push({ column: String(column), row: String(row), tone: String(levelOf(day.seconds, most)), at: day.at, seconds: day.seconds ?? 0 });
    }),
  );
  return {
    squares,
    shape: { columns: bands(weeks), rows: bands(7), between: inner, width, height },
    cell,
    gap: between,
    marks: months ? monthMarks(days) : [],
  };
}

function Year(props: { at: Accessor<number>; peak: Accessor<number> }) {
  // In a computed: the grid is drawn again as the record grows (a minute of use, an earbud going), as the day changes and as its settings do.
  const grid = computed(() => shaped(props.at(), props.peak()));
  // What the plot draws from, kept as it is until a square changes color, the colors do, or the grid is laid out otherwise: the squares' own numbers change far more often.
  let kept: { key: string; drawn: Drawn } | null = null;
  const drawn = computed((): Drawn => {
    const { squares, shape } = grid();
    const colors = [...palette(chosen.heatmapTheme(), colorScheme() === "dark")];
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
      <If when={chosen.heatmapWeeks()}>
        <View class="flex-col" style={{ width: WEEK_LABEL, rowGap: grid().gap, marginTop: grid().marks.length > 0 ? 16 + GAP : 0 }}>
          {/* Seven rows kept by `<Each>`: row index maps directly to Monday..Sunday without allocating Dates. */}
          <Each of={WEEK_ROWS} key={(row: number) => row}>
            {(row) => (
              <Text class="whitespace-nowrap text-xs text-muted-foreground" style={{ height: grid().cell, lineHeight: grid().cell }}>
                {row() % 2 === 1 ? WEEKDAYS[tongue()][row()] : ""}
              </Text>
            )}
          </Each>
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

/** What the square said tells: its day and how long the earbuds were connected then, read as each is when it is drawn. */
function Tip(props: { grid: Accessor<Grid>; said: Accessor<number | null> }) {
  const at = () => props.grid().squares[props.said() ?? -1]?.at;
  const day = (): string | undefined => {
    const found = at();
    return found === undefined ? undefined : dayOf(new Date(found));
  };
  const seconds = () => usage()[day() ?? ""] ?? 0;
  return (
    <View class="flex-col rounded-md border border-border bg-popover px-2 py-1" style={{ boxShadow: "0 1px 3px #00000024" }} testID="usage-tip">
      <View class="flex-row items-center gap-1.5">
        <Text class="text-[13px] leading-[18px]">{at() === undefined ? "" : dayName(at()!)}</Text>
        <Text class="text-[13px] leading-[18px] text-muted-foreground">{at() === undefined ? "" : durationText(seconds())}</Text>
      </View>
    </View>
  );
}
