import { Text, View, computed, createAnimatedValue, cleanup, effect, lifecycle, signal, token, untracked, windowSize, Easing, type Accessor, type AnimatedValue } from "nsh";
import { s } from "../lib/i18n";
import { motion } from "../state/appearance";
import { followOutput, monitor, output } from "../state/monitor";
import { SIDE } from "./charge";
import { Icon } from "./kit";
import { CURVES } from "./material";

/**
 * What the earbuds play, at the right of their ring on the home page: what
 * the sound of the moment is made of, as fixed vertical columns, one for each
 * band of frequencies from the lowest at the left; the line over which the
 * earbuds are taken to be loud; above them how it stands, a mark with a word,
 * and the loudness of the moment in decibels. It stands on the paper as it
 * is, in no card (2026-12-12).
 *
 * The loudness is an estimate Rust makes of what Windows says is being
 * played and how high the volume is (`meter.rs`); the computer has no ear.
 * The bands are of the sound itself, as the system mixes it for the earbuds
 * (`spectrum.rs`: a stream Windows gives of what an endpoint that plays is
 * sent, the microphone untouched), and a bass drum and a cymbal move
 * different columns. Rust reads both while the window is open and the
 * earbuds are connected, whatever page the window shows (`readOutput`).
 *
 * How a column is placed (2026-12-14, on real sound: the owner's music as
 * the probe in `meter.rs` read it, and his word on the first way, "感觉现在
 * 波形跳的有点平稳了  没有看到类似音乐播放器那种跳动"). The loudest band's
 * column stands at the meter's reading, the number; every other as far down
 * as it is quieter than that band. So the columns are the shape of the
 * sound, and each band's changes are seen whole: a band moves by 3 to 5
 * decibels from one reading to the next, which is 2 or 3 points on the
 * reading's own scale and a twelfth of the plot here. The reading is with
 * the volume of now (`gainDb`, `muted`), so a turn of the knob and the mute
 * move the columns all together, and the loudest column crosses the line
 * just as the word says Loud. The warning colour is said of the sound as a
 * whole, as the word and the number are, and the row takes it together.
 * (Tried first: each band with the volume of now added, on the reading's
 * scale. At a low volume it stood under a quarter of the plot, and the high
 * bands, which are 30 decibels under the low ones, were not drawn at all.
 * Until 2026-12-14 a column was how loud the sound was at one of the last
 * two seconds' moments, so the differences between the columns were of when,
 * not of what; the owner found them all alike, "各个声调的都一样".)
 *
 * The columns do not jump to what was read. Each is drawn its whole height
 * and brought to its share of it by a spring the runtime plays frame by
 * frame (a transform: no layout of it again, and nothing of the app's own
 * per frame): up quickly, down more slowly, and out together where the sound
 * is muted. Rust reads 25 times a second, and each reading only says where
 * the columns are to go.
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

/**
 * How many columns there are, a band of frequencies each, as Rust cuts the
 * sound (`spectrum.rs`): from 50 Hz in the lowest to 16 kHz in the highest,
 * each band as many times as wide as the one before it.
 */
const COLUMNS = 24;

/** How the sound stands: nothing plays, it is fine, or it is over the line. */
type Standing = "quiet" | "ok" | "loud";

/**
 * How tall the block's head is (the title, the state under it), how far the
 * columns stand below it, and so how tall the columns are: the whole block is
 * as tall as the ring beside it (`SIDE`), its head at the ring's top and the
 * columns' feet at the ring's bottom (2026-12-14: the owner asked for the two
 * to be one height, "首页的耳机和波形图 高度对齐吧"; the block stood 156
 * points, its head 10 below the ring's top and its feet 18 past its bottom).
 * The ring's own line stands below it, and nothing stands below the columns.
 */
const HEAD = 40;
const BETWEEN = 12;
const PLOT = SIDE - HEAD - BETWEEN;
/** The room the line's number takes beside the columns: the number's line is set down from the top as far as the line is. */
const LABEL_ROOM = 16;
/** Where the line stands from the top of the plot. */
const LINE_AT = (PLOT * (FULLEST - LINE)) / (FULLEST - FLOOR);
/** How wide the sound is in the window as it opens, and in one as wide as it goes: it stands at the right of the page, the ring at the left (`Home`). In one as it opens 390 (2026-12-12: stretched with the page it crowded it; 440 was too wide and 360 a touch too narrow, the owner said); in a wider window it grows with it, to 640 where the page's content is at its widest (2026-12-14: in a maximized window 390 left the half of the page empty, the owner said, "全屏时候更宽点"). */
const WIDTH = 390;
const WIDEST = 640;
/** The window's width at which the sound is `WIDTH`. */
const OPENED_AT = 1040;
/** How wide the sound is for a window `opened` points wide. */
const breadthAt = (opened: number): number => Math.max(WIDTH, Math.min(WIDEST, WIDTH + (opened - OPENED_AT) * 0.5));

/** A column's share of the plot's height for the meter's reading: nothing under the floor, and the fullest the whole of it. Where the sound fades out, the last few decibels above the floor are nothing to see: a column that stood a few points high while the meter said Quiet looked wrong (2026-12-14), so under the floor and three more a column is not drawn. */
const BARELY = 3;
/** How the decibels above the floor spread over the plot's height: linear would keep real music low (as read on 2026-12-14 with the owner's: 41 to 63 decibels, which stood in the lower half, and he asked for more amplitude, "能幅度大一点吗"); to this power the middle of the scale stands higher, while nothing, the fullest, and the line's place are where they were. */
const RAISED = 0.6;
const share = (loudness: number): number => (loudness < FLOOR + BARELY ? 0 : Math.pow(Math.max(0, Math.min(1, (loudness - FLOOR) / (FULLEST - FLOOR))), RAISED));
/** How far below the loudest band a band's column goes from the loudest's height to nothing, in decibels (real music: its high bands stand 25 to 40 under its low ones, as read on 2026-12-14; at 45 the lowest of them are still a sliver), and how that way curves: to 1.15, that the bands near the top are told apart more than those near the foot. */
const SPAN = 45;
const STEEP = 1.15;
const below = (how: number): number => Math.pow(Math.max(0, Math.min(1, 1 + how / SPAN)), STEEP);

/** How a column takes a new height: springs with no overshoot, as the runtime plays them. Up, it keeps up with the sound; down, it lets itself go a little more slowly, as a beat goes by; and where nothing is played or the sound is muted, it goes out with the others and at once, not one by one. A new height comes 25 times a second, and each one takes over from the last, keeping the column's speed. (2026-12-14, by the owner's eye: at 420 and 170 it lagged a beat; at 1500 and 340 he found it hard, "太硬"; 650 and 240 is between.) */
const UP = { stiffness: 650, damping: 52 };
const DOWN = { stiffness: 240, damping: 36 };
const OUT = { stiffness: 800, damping: 58 };

/** One column of the meter: its band index, animated bar height, and animated peak-hold cap. */
interface Column {
  at: number;
  size: AnimatedValue;
  wanted: number;
  /** Peak-hold level (0..1) and frames remaining before it begins gliding down. */
  peak: number;
  hold: number;
  peakY: AnimatedValue;
  peakSeen: AnimatedValue;
  peakVisible: boolean;
}

/** How much a loudness has to differ by for a column to be sent on again: a fiftieth of the plot, which no eye follows. */
const STEP = 0.02;
/** How many 40 ms moments a peak cap rests at its crest before gliding down (~160 ms), and how fast it glides down per moment. */
const PEAK_HOLD_FRAMES = 4;
const PEAK_DECAY = 0.045;
/** Height of the quiet baseline tick and peak-hold cap, in points. */
const CAP_HEIGHT = 2;
/** Smoothing spring for peak-hold descent: calm, never bouncy. */
const PEAK_FALL = { stiffness: 200, damping: 32 };

/**
 * Has Rust read what the tray's earbuds play for as long as what calls it
 * lives, which is the window: whatever page the window shows (2026-12-14:
 * it was read on the home page alone, and coming back to the meter its
 * columns stood up again one by one, which the owner did not care for). The
 * window gone to the tray, or shown as none, and the earbuds gone, end it.
 * Call once, inside the window.
 */
export function readOutput(): void {
  effect(() => {
    const now = lifecycle() !== "background" ? monitor.tray().device : null;
    const followed = now !== null && now.id !== "" && now.connected === true ? now.id : "";
    untracked(() => void followOutput(followed));
  });
  // The window gone takes its reading with it. The effect above asks only as it runs again, and with the window closed nothing runs it: the reading went on in the tray (2026-12-12).
  cleanup(() => void followOutput(""));
}

/** The mark of each standing. */
const MARK = (standing: Standing): { icon: "check-circle" | "warning"; tone: "ok-mark" | "warn-mark" } =>
  standing === "loud" ? { icon: "warning", tone: "warn-mark" } : { icon: "check-circle", tone: "ok-mark" };

export function SoundMeter(props: { fading: Accessor<boolean>; active?: Accessor<boolean> }) {
  const active = () => (props.active ? props.active() : true);
  // Memoize discrete readouts so 25 Hz spectrum updates do not re-render text/icons when the integer dB or standing is unchanged.
  const roundedLevel = computed(() => Math.round(output().level));
  const standing = computed<Standing>(() => {
    const lv = output().level;
    return lv >= LINE ? "loud" : lv < FLOOR ? "quiet" : "ok";
  });
  // Each reading says where the columns are to go: the shape of the sound as far up as the reading.
  const columns: Column[] = Array.from({ length: COLUMNS }, (_, at) => ({
    at,
    size: createAnimatedValue(0),
    wanted: 0,
    peak: 0,
    hold: 0,
    peakY: createAnimatedValue(0),
    peakSeen: createAnimatedValue(0),
    peakVisible: false,
  }));
  // Whether the sound is over the line, said once of the whole of it: the columns take the warning colour together, as the word and the number do.
  const over = signal(false);
  let isOver = false;
  let wasInactive = false;
  // How wide the window is, derived directly without an extra signal + effect hop.
  const breadth = computed(() => breadthAt(windowSize().width));

  effect(() => {
    // Pause all 25 Hz bar/peak animation work while another page is shown; snap instantly into place on return.
    if (!active()) {
      wasInactive = true;
      untracked(() => {
        for (const column of columns) {
          void column.size.stop();
          void column.peakY.stop();
          void column.peakSeen.stop();
        }
      });
      return;
    }
    const now = output();
    const moving = untracked(() => motion());
    const snap = wasInactive || !moving;
    wasInactive = false;
    const lv = now.level;
    const bands = now.bands;
    const hasBands = bands.length === COLUMNS;
    let top = 0;
    if (hasBands) {
      for (let i = 0; i < COLUMNS; i++) {
        if (bands[i] > top) top = bands[i];
      }
    }
    // When FFT bands are present but completely silent (`top <= 0`), avoid `0 - 0 = 0` (`below(0) = 1`)
    // lifting all 24 columns together into a full-height yellow bar wall on teardown/profile-switch spikes.
    const silentSpectrum = hasBands && top <= 0;
    // Over the line with hysteresis (3 dB below LINE before clearing), tracked via a plain flag so flipping `over` does not re-run this effect.
    const loud = !now.muted && !silentSpectrum && lv >= (isOver ? LINE - 3 : LINE);
    if (loud !== isOver) {
      isOver = loud;
      over.set(loud);
    }
    const utmost = silentSpectrum ? 0 : share(lv);
    const maxCapTravel = PLOT - CAP_HEIGHT;
    for (const column of columns) {
      const loudness = !now.muted && utmost > 0 ? (hasBands ? utmost * below(bands[column.at] - top) : utmost) : 0;
      const to = loudness === 0 ? 0 : Math.round(loudness / STEP) * STEP;
      if (snap || Math.abs(to - column.wanted) >= STEP || (to === 0 && column.wanted !== 0)) {
        const up = to > column.wanted;
        column.wanted = to;
        if (snap) {
          column.size.set(to);
        } else {
          // Not waited for: the next reading takes over from this one where it has got to.
          void column.size.spring(to, to === 0 ? OUT : up ? UP : DOWN);
        }
      }
      // Subtle peak-hold cap: crests cleanly with each beat, pauses briefly, then glides down on the UI thread.
      if (!moving) {
        if (column.peakVisible) {
          column.peakVisible = false;
          column.peak = 0;
          column.hold = 0;
          column.peakSeen.set(0);
        }
        continue;
      }
      if (to >= column.peak && to > 0.04) {
        column.peak = to;
        column.hold = PEAK_HOLD_FRAMES;
        const targetY = -Math.min(maxCapTravel, to * PLOT);
        if (snap) column.peakY.set(targetY);
        else void column.peakY.spring(targetY, UP);
        if (!column.peakVisible) {
          column.peakVisible = true;
          column.peakSeen.set(0.75);
        }
      } else if (column.peak > 0) {
        if (column.hold > 0) {
          column.hold -= 1;
        } else {
          const nextPeak = to === 0 ? Math.max(0, column.peak - PEAK_DECAY * 1.6) : Math.max(to, column.peak - PEAK_DECAY);
          if (nextPeak <= 0.03) {
            column.peak = 0;
            if (column.peakVisible) {
              column.peakVisible = false;
              void column.peakSeen.timing(0, { duration: 140 });
            }
          } else {
            column.peak = nextPeak;
            const targetY = -Math.min(maxCapTravel, nextPeak * PLOT);
            if (snap) column.peakY.set(targetY);
            else void column.peakY.spring(targetY, PEAK_FALL);
          }
        }
      }
    }
  });
  cleanup(() => {
    for (const column of columns) {
      void column.size.stop();
      void column.peakY.stop();
      void column.peakSeen.stop();
    }
  });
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
    lastNumber = standing() === "quiet" ? `<${FLOOR}` : `${roundedLevel()}`;
    return lastNumber;
  };
  const sound = () => token(standing() === "quiet" ? "muted-foreground" : "foreground");
  const frozen = () => (props.fading() ? 0.65 : 1);

  // Coming in from nothing, six points up from below; going out to nothing.
  const seen = createAnimatedValue(untracked(() => (motion() ? 0 : 1)));
  const rise = seen.mul(-6).add(6);
  cleanup(() => void seen.stop());
  effect(() => {
    const out = props.fading();
    const moving = untracked(() => motion());
    const target = out ? 0 : 1;
    untracked(() => {
      if (!moving) seen.set(target);
      else void seen.timing(target, out ? { duration: SOUND_OUT_MS } : { duration: SOUND_IN_MS, easing: COMING });
    });
  });

  const barTone = () => token(over() ? "warn-mark" : "ok-mark");

  return (
    <View testID="sound" class="ml-14 min-w-0 flex-1" style={{ maxWidth: breadth(), opacity: seen, transform: [{ translateY: rise }] }}>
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
      {/* The columns, each its whole height and scaled to its share of it from its foot, over subtle baseline ticks so silence reads as a precision meter rather than empty space. */}
      <View class="flex-row" style={{ height: PLOT, marginTop: BETWEEN }}>
        <View class="min-w-0 flex-1 flex-row items-end" testID="sound-plot" style={{ height: PLOT, columnGap: 4 }}>
          <View testID="sound-rule" class="absolute left-0 right-0" style={{ top: LINE_AT, borderTopWidth: 1, borderTopColor: token("ink-3"), borderStyle: "dashed" }} />
          <Each of={columns} key={(column: Column) => column.at}>
            {(column) => (
              <View class="relative flex-1" style={{ height: PLOT }}>
                {/* Subtle baseline tick visible at rest. */}
                <View class="pointer-events-none absolute bottom-0 left-0 right-0" style={{ height: CAP_HEIGHT, borderRadius: 1, backgroundColor: token("ring-track") }} />
                {/* Live frequency bar driven purely on the UI thread via scaleY. */}
                <View
                  testID="sound-column"
                  class="absolute bottom-0 left-0 right-0"
                  style={{
                    height: PLOT,
                    borderTopLeftRadius: 2,
                    borderTopRightRadius: 2,
                    backgroundColor: barTone(),
                    transitionProperty: "background-color",
                    transitionDuration: motion() ? 180 : 0,
                    transitionTimingFunction: CURVES.out,
                    transform: [{ scaleY: column().size }],
                    transformOrigin: "bottom",
                  }}
                />
                {/* Crisp peak-hold cap that rests briefly at the crest and glides down. */}
                <View
                  class="pointer-events-none absolute bottom-0 left-0 right-0"
                  style={{
                    height: CAP_HEIGHT,
                    borderRadius: 1,
                    backgroundColor: barTone(),
                    opacity: column().peakSeen,
                    transform: [{ translateY: column().peakY }],
                  }}
                />
              </View>
            )}
          </Each>
        </View>
        <View class="ml-2 w-5 shrink-0" style={{ paddingTop: LINE_AT - LABEL_ROOM / 2 }}>
          <Text testID="sound-line" class="text-[11px] leading-4 tabular-nums text-muted-foreground">
            {LINE}
          </Text>
        </View>
      </View>
    </View>
  );
}
