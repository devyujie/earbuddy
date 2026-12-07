import { createAnimatedValue, Image, Text, View, cleanup, effect, signal, token, untracked, type Accessor, type PanEvent, type ViewStyle } from "nsh";
import { motion } from "../state/appearance";
import { stateOf } from "../state/monitor";
import { glyphSrc, ringSheet, type GlyphName } from "./glyphs";

/**
 * A device's charge as rings, the way Windows' own battery flyout draws
 * them: a broad grey track, a colored arc as long as the charge, and the
 * earbuds' mark in the middle. Green is enough, amber is low, red is under
 * the line.
 *
 * Each time `play` counts (the page becoming the one shown again), every arc
 * sweeps round from nothing to its charge, and the mark comes up with it.
 * The sweep is drawn ahead as the frames of one image, and the steps only
 * move that image: nothing is loaded while it runs, so nothing goes blank.
 *
 * While the earbuds are connected, the mark can be dragged any way and
 * springs home when let go, with the speed it was let go at (the drag runs
 * on the UI thread, as nsh's `pan` does).
 */

/** One battery of a device, as a ring shows it. */
export interface ChargeRing {
  label: string;
  level: number | null;
  glyph: GlyphName;
}

/** A ring's outside and how broad its band is. */
const SIDE = 148;
const BAND = 15;
/** The square the earbuds' mark is drawn in, and how much further than that a drag starts. */
const MARK = 74;
const REACH = 16;

/** How long a sweep takes, in milliseconds, and the frames it is made of. */
const SWEEP_MS = 720;
const SWEEPS = 24;
/** The frames of a sweep stand five across in their image (twenty-five of them in all). */
const ACROSS = 5;

/** The spring the mark comes home with: nsh's gallery has it for "bouncy", under its "spring" release. */
const BOUNCY = { stiffness: 180, damping: 11 } as const;

/** Out briskly, and settling at the end: where a sweep stands at the `t` of its time (0 to 1). */
const settle = (t: number): number => 1 - (1 - t) ** 3;

/** The rings of a device, one per earbud, side by side in the middle of the page. */
export function ChargeRings(props: { rings: Accessor<ChargeRing[]>; threshold: Accessor<number>; away: Accessor<boolean>; play: Accessor<number> }) {
  return (
    <View class="mt-12 flex-row items-start justify-center gap-16" style={props.away() ? { opacity: 0.55 } : undefined}>
      <Each of={props.rings()} key={(ring) => ring.label}>
        {(ring) => <Ring ring={ring} threshold={props.threshold} away={props.away} play={props.play} />}
      </Each>
    </View>
  );
}

function Ring(props: { ring: Accessor<ChargeRing>; threshold: Accessor<number>; away: Accessor<boolean>; play: Accessor<number> }) {
  const level = () => props.ring().level;
  const state = () => stateOf(level(), props.threshold());
  const arc = () => token(state() === "ok" ? "ok-fill" : state() === "warn" ? "warn-mark" : "bad-mark");
  const track = () => token("ring-track");
  // The frames of the sweep as the charge is now, as one image; with no charge to show, the track alone.
  const sheet = () => ringSheet(SIDE, BAND, track(), arc(), (level() ?? 0) / 100, SWEEPS, ACROSS);
  // Which frame stands: the whole charge, until the page is shown again.
  const frame = signal(SWEEPS);
  let stepping: ReturnType<typeof setInterval> | null = null;
  const stop = () => {
    if (stepping !== null) clearInterval(stepping);
    stepping = null;
  };
  cleanup(stop);
  effect(() => {
    props.play();
    untracked(() => {
      stop();
      // Where nothing moves, the ring stands whole.
      if (!motion()) {
        frame.set(SWEEPS);
        return;
      }
      frame.set(0);
      // The image is loading now: the sweep begins two frames on, with the first of its frames drawn.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const started = Date.now();
          stepping = setInterval(() => {
            const along = Math.min(1, (Date.now() - started) / SWEEP_MS);
            frame.set(Math.round(settle(along) * SWEEPS));
            if (along >= 1) stop();
          }, SWEEP_MS / SWEEPS);
        }),
      );
    });
  });

  // Where the mark is off home by, moved by a drag and back by a spring.
  const x = createAnimatedValue(0);
  const y = createAnimatedValue(0);
  const home = (velocity?: PanEvent) => {
    void x.spring(0, { velocity: velocity?.velocity.x, ...BOUNCY });
    void y.spring(0, { velocity: velocity?.velocity.y, ...BOUNCY });
  };
  // Let go (or the drag taken away): home, with the speed it was let go at.
  const release = (event: PanEvent) => home(event);
  // The earbuds go: home, wherever the mark was left.
  effect(() => {
    if (props.away()) home();
  });

  const markSrc = () => glyphSrc(props.ring().glyph, token("foreground"), MARK);
  const swept = () => Math.min(frame(), strip.frames) / SWEEPS;
  const strip = sheet();
  // The frame in view: the image moved so that the frame stands in the ring's square.
  const place = (): ViewStyle => {
    const at = Math.min(frame(), strip.frames);
    return { translate: `${-(at % strip.across) * SIDE}px ${-Math.floor(at / strip.across) * SIDE}px` };
  };
  return (
    <View class="items-center" style={{ width: SIDE + 24 }}>
      <View style={{ width: SIDE, height: SIDE }}>
        <View style={{ width: SIDE, height: SIDE, overflow: "hidden" }}>
          <Image src={strip.src} style={{ position: "absolute", left: 0, top: 0, width: strip.across * SIDE, height: strip.rows * SIDE, ...place() }} />
        </View>
        <View
          class="absolute items-center justify-center"
          style={{ top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "box-none", opacity: level() === null ? 0.4 : Math.min(1, 0.3 + 0.7 * swept()), scale: level() === null || swept() >= 1 ? undefined : 0.8 + 0.2 * swept() }}
        >
          <View
            pan={props.away() ? undefined : { x, y }}
            onPanEnd={release}
            hitSlop={REACH}
            testID={`ring-mark-${props.ring().glyph}`}
            accessibilityLabel={props.ring().label}
            style={{ width: MARK, height: MARK, cursor: props.away() ? undefined : "grab", transform: [{ translateX: x }, { translateY: y }] }}
          >
            <Image src={markSrc()} style={{ width: MARK, height: MARK }} />
          </View>
        </View>
      </View>
      <Text class="mt-4 whitespace-nowrap text-[13px] leading-[18px] text-muted-foreground">{props.ring().label}</Text>
      <Text class="text-xl font-medium leading-7 tabular-nums">{level() === null ? "–" : `${level()}%`}</Text>
    </View>
  );
}
