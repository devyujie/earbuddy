import { Text, View, createAnimatedValue, cleanup, effect, lifecycle, token, untracked, Easing, type Accessor } from "nsh";
import { Bar, Grid, Plot } from "nsh/base/plot";
import { s } from "../lib/i18n";
import { motion } from "../state/appearance";
import { page } from "../state/app";
import { followOutput, monitor, output } from "../state/monitor";
import { Icon } from "./kit";

/**
 * What the earbuds play, at the right of their ring on the home page: the
 * loudness of the last two seconds as fixed vertical columns that jump where
 * the sound takes them, the line over which they are taken to be loud, and
 * above it how it stands, a mark with a word, and the loudness of the moment
 * in decibels. It stands on the paper as it is, in no card (2026-12-12).
 *
 * The loudness is an estimate Rust makes of what Windows says is being
 * played and how high the volume is (`meter.rs`); the computer has no ear.
 * It is read from the moment this is made, and only while it can be seen:
 * the home page, in a window that is on the screen, the earbuds connected.
 * As the meter goes (the window closed, or the earbuds gone), the reading
 * is let go of with it.
 *
 * The columns are `nsh/base`'s plot: each shows a moment of the last two
 * seconds, drawn as a column from the scale's floor to its loudness; one
 * over the line takes the warning colour and the others the colour of what
 * is fine. Their places are fixed and only their heights change. (Until
 * 2026-12-12 they were the two seconds in order, moving on a step each time:
 * the owner had asked for bars that stand and jump, "固定条数，上下跳动",
 * not a line travelling left.) They are set 25 times a second, with every
 * reading, and only the plot is asked to draw again for them.
 *
 * It comes in from nothing as the earbuds connect, a little way up from
 * below, and goes out to nothing as they go; `fading` says it is going.
 */

/** The line of the meter, in decibels: over it the earbuds are taken to be loud. The owner asked for "50%, or what is reasonable": with the estimate's scale (a sound at its fullest with the volume at the top is 100) this is about half the volume of a pair of earbuds that plays neither softly nor loud. */
const LINE = 80;
/** What the meter's scale runs from and to: nothing played stands under the floor, and the fullest is the top. */
const FLOOR = 20;
const FULLEST = 100;

/** How long the sound takes coming in beside the ring, and going out before the ring comes back to the middle of the page (`Home` waits for the second). */
export const SOUND_IN_MS = 240;
export const SOUND_OUT_MS = 150;
/** The sound's way in: quick, then easing to a stop. */
const COMING = Easing.bezier(0.22, 1, 0.36, 1);

/** How the sound stands: nothing plays, it is fine, or it is over the line. */
type Standing = "quiet" | "ok" | "loud";

/** One moment of sound as the plot reads a row: its loudness (`null` where none was read), and whether it is over the line. */
interface Moment {
  moment: number | null;
  over: boolean;
}

/** How tall the columns' plot is, in points, and the room its number takes beside it: the number's line is set down from the plot's top as far as the line is. A little shorter than the ring, so the whole block stands about as tall as the ring does. */
const PLOT = 104;
const LABEL_ROOM = 16;
/** How wide the sound is at the most. It stands at the right of the page, the ring at the left (`Home`), and keeps its width and its columns' density wherever the window is wider (2026-12-12: stretched with the page it crowded it; 440 was too wide and 360 a touch too narrow, the owner said). */
const WIDTH = 390;

/**
 * Which moment of the last two seconds each column shows, the columns from
 * the left: how many readings back (Rust reads every 40 ms and keeps 48).
 * The columns keep these places; the moments are shuffled among them, and no
 * two of them are next to each other in time, so that each column jumps with
 * the sound and none hands its height on to the next, as a line moving left
 * would. There is one loudness a moment (the computer has no ear for
 * pitches), so the differences between the columns are of when, not of what.
 */
const PAST = [13, 41, 3, 27, 47, 9, 33, 0, 21, 37, 15, 5, 29, 45, 19, 7, 43, 25, 11, 35, 17, 31, 23, 39];

/** One row per column of the meter: the loudness of the moment it shows (`null` where none was read for it yet, or where there are fewer readings than it is back) and whether it is over the line. */
const moments = (): Moment[] => {
  const heard = output().moments;
  const newest = heard.length - 1;
  return PAST.map((back) => {
    const moment = newest - back >= 0 ? heard[newest - back] : null;
    return { moment, over: moment !== null && moment >= LINE };
  });
};

/** The columns' colours by how their moment stands, in the appearance shown. */
const colours = () => ({ type: "ordinal" as const, domain: ["ok", "loud"], range: [token("ok-mark"), token("warn-mark")] });

/** The mark of each standing. */
const MARK = (standing: Standing): { icon: "check-circle" | "warning"; tone: "ok-mark" | "warn-mark" } =>
  standing === "loud" ? { icon: "warning", tone: "warn-mark" } : { icon: "check-circle", tone: "ok-mark" };

export function SoundMeter(props: { fading: Accessor<boolean> }) {
  const level = () => output().level;
  const standing = (): Standing => (level() >= LINE ? "loud" : level() < FLOOR ? "quiet" : "ok");
  // Rust reads the outputs of the earbuds the tray follows from the moment this is made, and only while it can be seen: on another page, with the window away (in the tray), or the earbuds gone, nothing is read.
  effect(() => {
    const now = page() === "home" && lifecycle() !== "background" ? monitor.tray().device : null;
    const followed = now !== null && now.id !== "" && now.connected === true ? now.id : "";
    untracked(() => void followOutput(followed));
  });
  // The meter gone takes its reading with it. The effect above asks only as it runs again, and with the window closed (the app in the tray alone) nothing runs it: the reading went on there, every moment, for as long as the earbuds stayed connected (2026-12-12).
  cleanup(() => void followOutput(""));
  // While it goes out, the word of the moment before stays: the earbuds are away already, and to say so here for a blink would only flicker.
  let lastWord = "";
  let lastNumber = "";
  const word = (): string => {
    if (props.fading()) return lastWord;
    const now = standing();
    lastWord = now === "quiet" ? s("soundQuiet") : now === "loud" ? s("soundLoud") : s("soundOk");
    return lastWord;
  };
  // What is said of the moment: the floor's number under it, and the loudness rounded otherwise.
  const number = (): string => {
    if (props.fading()) return lastNumber;
    lastNumber = standing() === "quiet" ? `<${FLOOR}` : `${Math.round(level())}`;
    return lastNumber;
  };
  const sound = () => token(standing() === "quiet" ? "muted-foreground" : "foreground");
  const frozen = () => (props.fading() ? 0.65 : 1);

  // Coming in from nothing, six points up from below; going out to nothing.
  const seen = createAnimatedValue(0);
  const rise = seen.mul(-6).add(6);
  cleanup(() => void seen.stop());
  effect(() => {
    const out = props.fading();
    const moving = untracked(() => motion());
    untracked(() => void seen.timing(out || !moving ? 0 : 1, out ? { duration: SOUND_OUT_MS } : { duration: SOUND_IN_MS, easing: COMING }));
  });

  return (
    <View testID="sound" class="ml-14 min-w-0 flex-1" style={{ maxWidth: WIDTH, opacity: seen, transform: [{ translateY: rise }] }}>
      <View class="flex-row items-end justify-between" testID="sound-state">
        <View class="flex-col">
          <Text class="text-xs leading-4 text-muted-foreground">{s("sound")}</Text>
          <View class="mt-1.5 flex-row items-center gap-1.5">
            <Icon name={MARK(standing()).icon} color={token(MARK(standing()).tone)} size={14} />
            <Text testID="sound-word" class="text-[13px] font-medium leading-[18px]" style={{ opacity: frozen(), color: sound() }}>
              {word()}
            </Text>
          </View>
        </View>
        <View class="flex-row items-baseline gap-1">
          <Text testID="sound-level" class="text-[26px] leading-8 tabular-nums tracking-[-0.02em]" style={{ opacity: frozen(), color: sound() }}>
            {number()}
          </Text>
          <Text class="text-xs leading-4 text-muted-foreground" style={{ opacity: frozen() }}>
            {s("decibel")}
          </Text>
        </View>
      </View>
      {/* The columns as wide as the room between them (the owner found them too close together, 2026-12-12), and the line's number at the line's end beside them; the line is grey, a rule of the scale and not a warning. On a light paper it is the darker of the two greys the theme keeps for such lines, that it may be seen. */}
      <View class="mt-3 flex-row" style={{ height: PLOT }}>
        <Plot data={moments()} xScale={{ type: "band", paddingInner: 0.5 }} yScale={{ type: "linear", domain: [FLOOR, FULLEST] }} colorScale={colours()} interactive={false} accessibilityLabel={s("sound")} class="min-w-0 flex-1" style={{ height: PLOT }}>
          <Bar value="moment" base={FLOOR} cornerRadii={{ topLeft: 2, topRight: 2 }} color={(row: Moment) => (row.over ? "loud" : "ok")} />
          <Grid y={[LINE]} style={{ stroke: token("ink-3"), strokeDasharray: "3 4" }} />
        </Plot>
        <View class="ml-2 w-5 shrink-0" style={{ paddingTop: (PLOT * (FULLEST - LINE)) / (FULLEST - FLOOR) - LABEL_ROOM / 2 }}>
          <Text testID="sound-line" class="text-[11px] leading-4 tabular-nums text-muted-foreground">
            {LINE}
          </Text>
        </View>
      </View>
    </View>
  );
}
