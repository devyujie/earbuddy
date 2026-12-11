import { Text, View, effect, lifecycle, token, untracked, type Accessor } from "nsh";
import { Bar, Grid, Plot } from "nsh/base/plot";
import { s } from "../lib/i18n";
import { page } from "../state/app";
import { followOutput, monitor, output } from "../state/monitor";
import { Icon, ROLE, cardStyle } from "./kit";

/**
 * The earbuds' sound on the home page, beside their ring: the loudness of
 * what they play, moment by moment, as vertical columns over the last two
 * seconds (the newest at the right), and the line over which they are taken
 * to be loud. Above it what it comes to: how it stands, a mark with a word,
 * and the loudness of the moment in decibels.
 *
 * The loudness is an estimate Rust makes of what Windows says is being
 * played and how high the volume is (`meter.rs`); the computer has no ear.
 * It is read only while it can be seen: the home page, in a window that is
 * on the screen. With no device connected, or before anything is read, no
 * column is drawn and the word says the earbuds are not connected.
 *
 * The columns are `nsh/base`'s plot: each moment is a row, drawn as a column
 * from the scale's floor to its loudness; one over the line takes the
 * warning colour and the others the colour of what is fine, and the line is
 * drawn through them with its number at the right end. The rows are set 25
 * times a second, and only the plot is asked to draw again for them.
 */

/** The line of the meter, in decibels: over it the earbuds are taken to be loud. The owner asked for "50%, or what is reasonable": with the estimate's scale (a sound at its fullest with the volume at the top is 100) this is about half the volume of a pair of earbuds that plays neither softly nor loud. */
const LINE = 80;
/** What the meter's scale runs from and to: nothing played stands under the floor, and the fullest is the top. */
const FLOOR = 20;
const FULLEST = 100;

/** How the sound stands: the earbuds are away, nothing plays, it is fine, or it is over the line. */
type Standing = "away" | "quiet" | "ok" | "loud";

/** One moment of sound as the plot reads a row: its loudness (`null` where none was read), and whether it is over the line. */
interface Moment {
  moment: number | null;
  over: boolean;
}

/** How tall the columns' plot is, in points, and the room its number takes beside it: the number's line is set down from the plot's top as far as the line is. */
const PLOT = 112;
const LABEL_ROOM = 16;

/** One row per column of the meter, the oldest first. */
const moments = (): Moment[] => output().moments.map((moment) => ({ moment, over: moment !== null && moment >= LINE }));

/** The columns' colours by how their moment stands, in the appearance shown. */
const colours = () => ({ type: "ordinal" as const, domain: ["ok", "loud"], range: [token("ok-mark"), token("warn-mark")] });

/** The mark of each standing. */
const MARK = (standing: Standing): { icon: "check-circle" | "warning" | "bluetooth"; tone: "ok-mark" | "warn-mark" | "muted-foreground" } =>
  standing === "away" ? { icon: "bluetooth", tone: "muted-foreground" } : standing === "loud" ? { icon: "warning", tone: "warn-mark" } : { icon: "check-circle", tone: "ok-mark" };

/**
 * `away` says the earbuds are not connected. Everything shown follows what
 * Rust last said of their sound (`output`).
 */
export function SoundMeter(props: { away: Accessor<boolean> }) {
  const level = () => output().level;
  const standing = (): Standing => (props.away() ? "away" : level() >= LINE ? "loud" : level() < FLOOR ? "quiet" : "ok");
  const word = (): string => {
    const now = standing();
    return now === "away" ? s("disconnected") : now === "quiet" ? s("soundQuiet") : now === "loud" ? s("soundLoud") : s("soundOk");
  };
  // Rust reads the outputs of the earbuds the tray follows only while this can be seen. On another page, or in the tray (the window away), nothing is read.
  effect(() => {
    const now = page() === "home" && lifecycle() !== "background" ? monitor.tray().device : null;
    const followed = now !== null && now.id !== "" && now.connected === true ? now.id : "";
    untracked(() => void followOutput(followed));
  });
  // What is said of the moment: nothing at all with the earbuds away, the floor's number under it, and the loudness rounded otherwise.
  const number = (): string => {
    const now = standing();
    return now === "away" ? "—" : now === "quiet" ? `<${FLOOR}` : `${Math.round(level())}`;
  };
  const muted = (): Record<string, string> => ({ color: token(standing() === "away" || standing() === "quiet" ? "muted-foreground" : "foreground") });

  return (
    <View testID="sound" class="flex-1 flex-col rounded-xl p-5" style={cardStyle()}>
      <Text class={ROLE.meta}>{s("sound")}</Text>
      <View class="mt-1 flex-row items-center justify-between" testID="sound-state">
        <View class="flex-row items-center gap-1.5">
          <Icon name={MARK(standing()).icon} color={token(MARK(standing()).tone)} size={15} />
          <Text testID="sound-word" class="text-[15px] font-semibold leading-6" style={muted()}>
            {word()}
          </Text>
        </View>
        <View class="flex-row items-center gap-1">
          <Text testID="sound-level" class="text-[24px] font-semibold leading-8 tabular-nums" style={muted()}>
            {number()}
          </Text>
          <Text class="text-sm leading-5 text-muted-foreground">{s("decibel")}</Text>
        </View>
      </View>
      {/* The columns, and the line's number at the line's end beside them. The number is the app's own text, not the plot's: it stands where it does whether anything was read or not, so the scale is said while the earbuds are away too. */}
      <View class="mt-3 flex-row" style={{ height: PLOT }}>
        <Plot data={moments()} xScale={{ type: "band", paddingInner: 0.4 }} yScale={{ type: "linear", domain: [FLOOR, FULLEST] }} colorScale={colours()} interactive={false} accessibilityLabel={s("sound")} class="min-w-0 flex-1" style={{ height: PLOT }}>
          <Bar value="moment" base={FLOOR} cornerRadii={{ topLeft: 2, topRight: 2 }} color={(row: Moment) => (row.over ? "loud" : "ok")} />
          <Grid y={[LINE]} style={{ stroke: token("bad-mark"), strokeDasharray: "4 4" }} />
        </Plot>
        <View class="ml-2 w-5 shrink-0" style={{ paddingTop: (PLOT * (FULLEST - LINE)) / (FULLEST - FLOOR) - LABEL_ROOM / 2 }}>
          <Text testID="sound-line" class="text-[12px] leading-4 tabular-nums text-bad-text">
            {LINE}
          </Text>
        </View>
      </View>
    </View>
  );
}
