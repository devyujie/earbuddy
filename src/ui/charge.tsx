import { Canvas, createAnimatedValue, Image, Overlay, Text, View, cleanup, effect, signal, token, untracked, Easing, type Accessor, type AnimatedValue, type PanEvent, type ViewRef } from "nsh";
import { motion } from "../state/appearance";
import { stateOf } from "../state/monitor";
import { glyphSrc, type GlyphName } from "./glyphs";

/**
 * A device's charge as a large ring, the way Windows' own battery flyout
 * draws one: a broad grey track, a colored arc as long as the charge, and
 * the earbuds' mark in the middle. Green is enough, amber is low, red is
 * under the line.
 *
 * Each time `play` counts (the page becoming the one shown again), every arc
 * sweeps round from nothing to its charge, and the mark comes up with it.
 * All of it rides one animated value, the sweep's: the arc is a canvas whose
 * end is that value, and the mark's transparency and size are read off it.
 * The runtime draws each frame of it itself, on the UI thread, and no step
 * of the app's runs while it goes, so it keeps up with the clock however
 * busy the app is. Where no charge is read the track alone stands, with the
 * mark dim: before the earbuds ever connect and after they go.
 *
 * While the earbuds are connected, the mark can be dragged any way and
 * springs home when let go, with the speed it was let go at. While it is
 * away from home it is shown over the whole window, outside the page that
 * would clip it (an `Overlay`): it is the drag's own values that place it.
 * When the page is left, the mark is put home at once, wherever it was and
 * however it was on its way: nothing of one page shows over another.
 */

/** How long a sweep takes, in milliseconds, how long a live battery change glides, and how long the mark takes to turn dim or clear as a reading comes or goes. */
const SWEEP_MS = 540;
const GLIDE_MS = 280;
const DIM_MS = 160;

/** The spring the mark comes home with: nsh's gallery has it for "bouncy", under its "spring" release. */
const BOUNCY = { stiffness: 180, damping: 11 } as const;
/** Crisp lift spring while the earbuds mark is pressed or dragged. */
const LIFT = { stiffness: 420, damping: 26 } as const;

/** The sweep's curve: out briskly and settling at the end, as it was when the sweep was frames of an image (a cubic that leaves: `easeOutCubic`). */
const SETTLE = Easing.bezier(0.215, 0.61, 0.355, 1);

/** What stands in the ring for the earbuds: the pair, both earbuds. */
const GLYPH: GlyphName = "buds";

/** A ring's outside and how broad its band is. The block of sound beside it (`SoundMeter`) is as tall as the ring's outside: the owner asked for the two to be of one height (2026-12-14). */
export const SIDE = 148;
const BAND = 15;
/** The square the earbuds' mark is drawn in, and how much further than that a drag starts. */
const MARK = 74;
const REACH = 16;

/**
 * A device's charge as one ring, with the pair of earbuds for its mark: the
 * average of what its batteries report. `level` is what the ring says now
 * and `null` where nothing is read (the earbuds away, or never heard from);
 * `label` is what the mark is called. `rest` says the page is not the one
 * shown, where a mark out of its ring is put home.
 */
export function ChargeRing(props: { level: Accessor<number | null>; label: Accessor<string>; threshold: Accessor<number>; away: Accessor<boolean>; play: Accessor<number>; rest: Accessor<boolean> }) {
  const level = props.level;
  const state = () => stateOf(level(), props.threshold());
  const none = () => level() === null;
  const track = () => token("ring-track");
  const arc = () => token(state() === "ok" ? "ok-fill" : state() === "warn" ? "warn-mark" : "bad-mark");

  // Where the sweep stands, 0 to 1: the whole charge when nothing is going on.
  const swept = createAnimatedValue(1);
  // The ring's charge share (0 to 1), interpolated smoothly on live battery updates without redrawing the canvas.
  const fill = createAnimatedValue((level() ?? 0) / 100);
  // Whether a reading is shown, 0 or 1; the mark is dim and of its whole size without one.
  const read = createAnimatedValue(level() === null ? 0 : 1);
  // Subtle tactile scale while the user holds or drags the earbuds mark.
  const lift = createAnimatedValue(1);
  // What the sweep makes of the mark, as two nodes made once and read for as long as the ring is: clear and whole at the end of it, a third transparent and four fifths of its size at its start.
  const clear = read.mul(swept.mul(0.7).add(-0.1)).add(0.4);
  const size = read.mul(swept.mul(-0.2).add(0.2)).mul(-1).add(1);
  // Pre-built end-angle expression for the canvas arc: tracks both page sweep and live battery updates natively on the UI thread.
  const arcEnd = swept.mul(fill).mul(Math.PI * 2).add(-Math.PI / 2);

  // The mark turns dim or clear, in a moment, as a reading comes or goes, and live level updates glide smoothly.
  let made = false;
  effect(() => {
    const current = level();
    const toRead = current === null ? 0 : 1;
    const toFill = (current ?? 0) / 100;
    untracked(() => {
      if (made && motion()) {
        void read.timing(toRead, { duration: DIM_MS });
        if (current !== null) void fill.timing(toFill, { duration: GLIDE_MS, easing: SETTLE });
        else fill.set(0);
      } else {
        read.set(toRead);
        fill.set(toFill);
      }
      made = true;
    });
  });
  // Each time the page is shown (the first time too) the rings tell their charge: nothing is read, or nothing moves, and the ring stands whole.
  effect(() => {
    props.play();
    untracked(() => {
      void swept.stop();
      if (motion() && !none()) {
        swept.set(0);
        void swept.timing(1, { duration: SWEEP_MS, easing: SETTLE });
      } else {
        swept.set(1);
      }
    });
  });

  // Where the mark is off home by, moved by a drag and back by a spring.
  const x = createAnimatedValue(0);
  const y = createAnimatedValue(0);
  // Whether the mark is out of its ring: from the start of a drag until it has come home.
  const out = signal(false);
  // Whether the pointer has the mark in its keeping: from a press on it until it is let go, dragged or not. The pointer is the hand over a mark that can be taken, and the four arrows of something being moved while it is held (2026-12-14, the owner: "鼠标移到 可拖拽的耳机上 变为拖拽小手。可拖拽才变哦。 抓住直到松手才变回来"). Windows has no cursors of a hand open and of one closed, and nsh shows its hand for `grab` and the four arrows for `grabbing`; the mark goes with the pointer all the while a drag lasts, so the pointer stays its own.
  const held = signal(false);
  // The ring's centre where the overlay lays out (in the root view's coordinates), measured as the drag begins.
  const centre = signal<{ x: number; y: number } | null>(null);
  let ring: ViewRef | null = null;
  // Release every native animated value and ref on unmount so no animations outlive the window.
  cleanup(() => {
    void swept.stop();
    void fill.stop();
    void read.stop();
    void lift.stop();
    void x.stop();
    void y.stop();
    ring = null;
  });
  // Which drag is the one going on: a spring let go sets the mark down only if nothing put it home after it.
  let grab = 0;
  const setLiftedScale = (target: number) => {
    if (motion()) void lift.spring(target, LIFT);
    else lift.set(target);
  };
  const home = (velocity?: PanEvent): Promise<unknown> => Promise.all([x.spring(0, { velocity: velocity?.velocity.x, ...BOUNCY }), y.spring(0, { velocity: velocity?.velocity.y, ...BOUNCY })]);
  const begin = () => {
    const mine = ++grab;
    held.set(true);
    out.set(true);
    setLiftedScale(1.07);
    void ring?.measure().then((at) => {
      if (mine === grab && at !== null) centre.set({ x: at.pagePosition.x + SIDE / 2, y: at.pagePosition.y + SIDE / 2 });
    });
  };
  // Taken by a press: the press ends where it was let go, where the pointer was moved off, or where the drag took it from the press (the drag then ends it itself: the mark is out of its ring).
  const take = () => {
    held.set(true);
    setLiftedScale(1.05);
  };
  const letGo = () => {
    if (!out()) {
      held.set(false);
      setLiftedScale(1);
    }
  };
  // Let go: home, with the speed it was let go at, and into the ring again once there.
  const release = (event: PanEvent) => {
    const mine = grab;
    held.set(false);
    setLiftedScale(1);
    void home(event).then(() => {
      if (mine === grab) out.set(false);
    });
  };
  // Put home at once, wherever the mark was and however it was on its way.
  const settle = () => {
    grab += 1;
    void x.stop();
    void y.stop();
    void lift.stop();
    x.set(0);
    y.set(0);
    lift.set(1);
    held.set(false);
    out.set(false);
  };
  // The page is left: the mark is put home, for no other page is to show it.
  effect(() => {
    if (props.rest()) settle();
  });
  // The earbuds go: home, wherever the mark was left.
  effect(() => {
    if (props.away()) settle();
  });
  // The mark shows over the window from the moment its place is known; until then it is the ring's own, where the hand has it.
  const lifted = () => out() && centre() !== null;

  const markSrc = () => glyphSrc(GLYPH, token("foreground"), MARK);
  const radius = (SIDE - BAND) / 2;
  return (
    <View class="items-center" style={{ width: SIDE + 24, opacity: props.away() ? 0.55 : 1 }}>
      <View ref={(node) => (ring = node)} style={{ width: SIDE, height: SIDE }}>
        <Canvas
          style={{ position: "absolute", left: 0, top: 0, width: SIDE, height: SIDE }}
          draw={(cx) => {
            cx.lineWidth = BAND;
            cx.lineCap = "round";
            cx.strokeStyle = track();
            cx.beginPath();
            cx.arc(SIDE / 2, SIDE / 2, radius, 0, Math.PI * 2);
            cx.stroke();
            // The arc from noon, clockwise, following both sweep and live battery updates natively without canvas redraws.
            if (!none()) {
              cx.strokeStyle = arc();
              cx.beginPath();
              cx.arc(SIDE / 2, SIDE / 2, radius, -Math.PI / 2, arcEnd);
              cx.stroke();
            }
          }}
        />
        {/* The mark as the sweep brings it up, or dim where nothing is read: both off the same two nodes, always. */}
        {/* While the earbuds are away the mark takes no drag: a view can be dragged while it has a pan handler, so the handlers come off with the `pan`, here where the expression reads them again. */}
        <View class="absolute items-center justify-center" style={{ top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "box-none", opacity: clear, scale: size }}>
          <View
            pan={props.away() ? undefined : { x, y }}
            onPanStart={props.away() ? undefined : begin}
            onPanEnd={props.away() ? undefined : release}
            onPressDown={props.away() ? undefined : take}
            onPressUp={props.away() ? undefined : letGo}
            hitSlop={REACH}
            testID={`ring-mark-${GLYPH}`}
            accessibilityLabel={props.label()}
            style={{ width: MARK, height: MARK, cursor: props.away() ? undefined : held() ? "grabbing" : "grab", opacity: lifted() ? 0 : 1, transform: [{ translateX: x }, { translateY: y }, { scale: lift }] }}
          >
            <Image src={markSrc()} style={{ width: MARK, height: MARK }} />
          </View>
        </View>
      </View>
      {/* Nothing where no charge is read (the earbuds away), and the line's height kept, so that the page under it does not move as they come and go. */}
      <Text class="text-xl font-medium leading-7 tabular-nums" style={{ height: 28 }}>
        {none() ? "" : `${level()}%`}
      </Text>
      {/* A drag out of the ring, once it is known where in the window the ring is: until then the mark is the ring's own, where the hand has it. */}
      <If when={lifted()}>{() => <Lifted x={x} y={y} lift={lift} centre={centre} src={markSrc} name={GLYPH} />}</If>
    </View>
  );
}

/**
 * The mark out of its ring, over everything in the window: the page it lies
 * in would clip it at its edge, under the sidebar and the title bar. An
 * `Overlay` is laid out over the whole root view whatever clips its parent,
 * and keeps nothing from the hand: the drag itself is still taken by the
 * mark in the ring, which shows nothing meanwhile. The mark shows where the
 * ring's centre is in the root view, moved by the drag's own values.
 */
function Lifted(props: { x: AnimatedValue; y: AnimatedValue; lift: AnimatedValue; centre: Accessor<{ x: number; y: number } | null>; src: Accessor<string>; name: GlyphName }) {
  const at = () => props.centre() ?? { x: 0, y: 0 };
  return (
    <Overlay class="inset-0" style={{ pointerEvents: "none" }}>
      <View testID={`ring-lifted-${props.name}`} style={{ position: "absolute", left: at().x - MARK / 2, top: at().y - MARK / 2, width: MARK, height: MARK, transform: [{ translateX: props.x }, { translateY: props.y }, { scale: props.lift }] }}>
        <Image src={props.src()} style={{ width: MARK, height: MARK }} />
      </View>
    </Overlay>
  );
}
