import { createAnimatedValue, Image, Overlay, Text, View, cleanup, computed, effect, signal, token, untracked, type Accessor, type AnimatedValue, type PanEvent, type ViewRef, type ViewStyle } from "nsh";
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
 * The image is the charge's own: a charge reported differently is another
 * image, and the track alone where none is (the ring as it stands before
 * the earbuds connect and after they go).
 *
 * While the earbuds are connected, the mark can be dragged any way and
 * springs home when let go, with the speed it was let go at (the drag runs
 * on the UI thread, as nsh's `pan` does). While it is away from home it is
 * shown over the whole window, outside the page that would clip it (an
 * `Overlay`): it is the drag's own values that place it, so it follows the
 * hand without a step of the app's.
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
    <View class="mt-12 flex-row items-start justify-center gap-16" style={{ opacity: props.away() ? 0.55 : 1 }}>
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
  // The frames of the sweep as the charge is now, as one image; with no charge to show, the track alone. Read in a computed: it is drawn again as the charge (or the colors) change, and not as anything else does.
  const sheet = () => ringSheet(SIDE, BAND, track(), arc(), (level() ?? 0) / 100, SWEEPS, ACROSS);
  let shown: string | undefined;
  const strip = computed(() => {
    const next = sheet();
    // What was there stays under the new image until it is drawn.
    const placeholder = shown;
    shown = next.src;
    return { ...next, placeholder };
  });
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
  // Whether the mark is out of its ring: from the start of a drag until it has come home.
  const out = signal(false);
  // The ring's centre where the overlay lays out (in the root view's coordinates), measured as the drag begins.
  const centre = signal<{ x: number; y: number } | null>(null);
  let ring: ViewRef | null = null;
  // Which drag is the one going on: a spring let go sets the mark down only if no drag began after it.
  let grab = 0;
  const home = (velocity?: PanEvent) => Promise.all([x.spring(0, { velocity: velocity?.velocity.x, ...BOUNCY }), y.spring(0, { velocity: velocity?.velocity.y, ...BOUNCY })]);
  const begin = () => {
    const mine = ++grab;
    out.set(true);
    void ring?.measure().then((at) => {
      if (mine === grab && at !== null) centre.set({ x: at.pagePosition.x + SIDE / 2, y: at.pagePosition.y + SIDE / 2 });
    });
  };
  // Let go (or the drag taken away): home, with the speed it was let go at, and into the ring again once there.
  const release = (event: PanEvent) => {
    const mine = grab;
    void home(event).then(() => {
      if (mine === grab) out.set(false);
    });
  };
  // The earbuds go: home, wherever the mark was left.
  effect(() => {
    if (props.away()) {
      const mine = ++grab;
      out.set(true);
      void home().then(() => {
        if (mine === grab) out.set(false);
      });
    }
  });
  // The mark shows over the window from the moment its place is known; until then it is the ring's own, where the hand has it.
  const lifted = () => out() && centre() !== null;

  const markSrc = () => glyphSrc(props.ring().glyph, token("foreground"), MARK);
  // Which frame of the sweep is in view.
  const swept = () => Math.min(frame(), strip().frames) / SWEEPS;
  // The frame in view: the image moved so that the frame stands in the ring's square.
  const place = (): ViewStyle => {
    const image = strip();
    const at = Math.min(frame(), image.frames);
    return { translate: `${-(at % image.across) * SIDE}px ${-Math.floor(at / image.across) * SIDE}px` };
  };
  return (
    <View class="items-center" style={{ width: SIDE + 24 }}>
      <View ref={(node) => (ring = node)} style={{ width: SIDE, height: SIDE }}>
        <View style={{ width: SIDE, height: SIDE, overflow: "hidden" }}>
          <Image src={strip().src} placeholder={strip().placeholder} fadeDuration={0} style={{ position: "absolute", left: 0, top: 0, width: strip().across * SIDE, height: strip().rows * SIDE, ...place() }} />
        </View>
        <View
          class="absolute items-center justify-center"
          style={{ top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "box-none", opacity: level() === null ? 0.4 : Math.min(1, 0.3 + 0.7 * swept()), scale: level() === null || swept() >= 1 ? undefined : 0.8 + 0.2 * swept() }}
        >
          <View
            pan={props.away() ? undefined : { x, y }}
            onPanStart={begin}
            onPanEnd={release}
            hitSlop={REACH}
            testID={`ring-mark-${props.ring().glyph}`}
            accessibilityLabel={props.ring().label}
            style={{ width: MARK, height: MARK, cursor: props.away() ? undefined : "grab", opacity: lifted() ? 0 : 1, transform: [{ translateX: x }, { translateY: y }] }}
          >
            <Image src={markSrc()} style={{ width: MARK, height: MARK }} />
          </View>
        </View>
      </View>
      <Text class="mt-4 whitespace-nowrap text-[13px] leading-[18px] text-muted-foreground">{props.ring().label}</Text>
      {/* Nothing where no charge is read (the earbuds away), and the line's height kept, so that the page under it does not move as they come and go. */}
      <Text class="text-xl font-medium leading-7 tabular-nums" style={{ height: 28 }}>{level() === null ? "" : `${level()}%`}</Text>
      <If when={lifted()}>{() => <Lifted x={x} y={y} centre={centre} src={markSrc} />}</If>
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
function Lifted(props: { x: AnimatedValue; y: AnimatedValue; centre: Accessor<{ x: number; y: number } | null>; src: Accessor<string> }) {
  const at = () => props.centre() ?? { x: 0, y: 0 };
  return (
    <Overlay class="inset-0" style={{ pointerEvents: "none" }}>
      <View style={{ position: "absolute", left: at().x - MARK / 2, top: at().y - MARK / 2, width: MARK, height: MARK, translate: [props.x, props.y] }}>
        <Image src={props.src()} style={{ width: MARK, height: MARK }} />
      </View>
    </Overlay>
  );
}
