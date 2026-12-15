import {
  Image,
  Scroll,
  Text,
  View,
  Easing,
  cleanup,
  createAnimatedValue,
  effect,
  signal,
  token,
  untracked,
  type Accessor,
  type Bounds,
  type JSX,
  type ScrollRef,
  type ViewRef,
  type ViewStyle,
} from "nsh";
import { Button as Pressable, Dialog, Progress, Select, Switch as BaseSwitch, Tab, Tabs, type SelectItem } from "nsh/base";
import { s } from "../lib/i18n";
import { traySvg, type TrayMode } from "../lib/trayIcons";
import { motion } from "../state/appearance";
import type { LevelState } from "../state/monitor";
import { isSought, rowOf } from "./settingsIndex";
import { CONTROL_RADIUS, FIELD_CLASS, PILL_CLASS, fieldStyle, filledStyle } from "./glass";
import { iconSrc, type IconName } from "./icons";

export type { IconName };
import { CURVES, GLASS } from "./material";


/**
 * The app's parts, on the behavior `nsh/base` owns: each wraps one of its
 * headless components (presses, keyboard, the state screen readers hear) and
 * leaves only the look here.
 *
 * The look is two systems side by side. The content pane is a sheet of paper
 * on Vercel's rules: monochrome, a 4 pixel scale, text before surfaces. The
 * frame and the controls in it have the material's look: a thin tint, a line of light
 * at the edge, half a pixel of outline and a small drop. Green, amber and red
 * are for states alone, and each comes with its word.
 */

/** Where text has its size: one role for each place a kind of text has. */
export const ROLE = {
  /** The page's title. */
  title: "text-[20px] font-medium leading-[26px] tracking-[-0.02em]",
  /** A part of a page's title, over rows of their own titles: larger than those, to stand apart from them. */
  section: "text-[18px] font-medium leading-6 tracking-[-0.02em]",
  /** A section's title in a dialog or aside. */
  heading: "text-base font-medium leading-6 tracking-[-0.02em]",
  /** The title of the rows on a card (`Group`), over the card: the card says which rows are its, so it need not stand as far apart from theirs as a section's does. */
  group: "text-base font-semibold leading-6 tracking-[-0.02em]",
  /** The one sentence under a title that says what the page shows. */
  lede: "text-[16px] leading-6 text-muted-foreground",
  body: "text-sm leading-5",
  /** A helper line, a label, a table's head. */
  meta: "text-[13px] leading-[18px] text-muted-foreground",
  /** An identifier, an address, a timestamp. */
  mono: "font-mono text-[13px] leading-[18px]",
} as const;

// ============ Icons ============

/** One of Lucide's icons, in one color. */
export function Icon(props: { name: IconName; color: string; size?: number }) {
  const side = () => props.size ?? 16;
  return <Image src={iconSrc(props.name, props.color, props.size ?? 16)} style={{ width: side(), height: side() }} />;
}

// ============ Text ============

/**
 * A label whose weight changes with `strong` and whose width does not: the
 * heavier copy is there first, unseen, and the shown one lies over it.
 */
export function Label(props: { text: string; strong: boolean; class?: string }) {
  const cls = () => props.class ?? "";
  return (
    <View class="relative">
      <Text class={`${cls()} invisible font-medium`}>{props.text}</Text>
      <Text class={`${cls()} ${props.strong ? "font-medium" : ""}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {props.text}
      </Text>
    </View>
  );
}

/** The colors of a state: the dot and the word beside it. */
const DOT: Record<LevelState, "ok-mark" | "warn-mark" | "bad-mark" | "none-mark"> = {
  ok: "ok-mark",
  warn: "warn-mark",
  bad: "bad-mark",
  none: "none-mark",
};
const WORD: Record<LevelState, "ok-text" | "warn-text" | "bad-text" | "none-text"> = {
  ok: "ok-text",
  warn: "warn-text",
  bad: "bad-text",
  none: "none-text",
};

/** The color a bar of a state is filled with. */
export const FILL = DOT;

/** A state as a dot and its word: the dot carries the color, the word the meaning. */
export function Status(props: { tone: Accessor<LevelState>; text: Accessor<string> }) {
  return () => (
    <View class="flex-row items-center gap-1.5">
      <View class="h-2 w-2 shrink-0" style={{ borderRadius: 999, backgroundColor: token(DOT[props.tone()]) }} />
      <Text class="whitespace-nowrap text-[13px] font-medium leading-[18px]" style={{ color: token(WORD[props.tone()]) }}>
        {props.text()}
      </Text>
    </View>
  );
}

// ============ Controls ============

/** A button with a verb on it. `filled` is the page's one main action; `quiet` stands back from the action beside it, an outline alone, as a dialog's Cancel does from its confirm; `tall` is a larger one (the about page's, under its picture). */
export function Button(props: { label?: string; onPress: () => void; small?: boolean; tall?: boolean; filled?: boolean; quiet?: boolean; busy?: boolean; icon?: IconName; testID?: string }) {
  const ink = () => (props.filled ? token("fill-ink") : token("foreground"));
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.busy}
      busy={props.busy}
      testID={props.testID}
      class={`${props.tall ? "h-10 px-5" : props.small ? "h-7 px-3" : "h-8 px-3.5"} flex-row items-center justify-center gap-1.5 active:scale-[0.97] active:opacity-85 ${props.quiet || props.filled ? PILL_CLASS : FIELD_CLASS}`}
      style={{
        ...(props.quiet ? { boxShadow: `inset 0 0 0 1px ${token("border")}` } : props.filled ? filledStyle() : fieldStyle()),
        transitionProperty: "transform, opacity, background-color",
        transitionDuration: motion() ? 140 : 0,
        transitionTimingFunction: CURVES.out,
      }}
    >
      <If when={props.icon}>{() => <Icon name={props.icon as IconName} color={ink()} size={14} />}</If>
      <Text class="whitespace-nowrap text-[13px] font-medium leading-[18px]" style={{ color: ink() }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

/** One choice whose segment sits over a sliding thumb. */
export interface Segment<T> {
  value: T;
  label: string;
  /** The tray's icon, drawn before the label (the style segments). */
  tray?: TrayMode;
}

/**
 * One of a few choices, as segments of one control whose thumb slides under
 * the chosen one. The list is `nsh/base`'s `Tabs`: its presses, its keyboard
 * and its indicator are the runtime's, so the thumb's travel is drawn by it
 * and nothing is measured or animated from here.
 *
 * The segments are rows kept by their value (`<Each>`): the page makes the
 * list of choices again as the settings change, since their words follow
 * the language, and a choice that stays is not made again then, only read:
 * its word and whether it is the one chosen.
 */
export function Segmented<T extends string | number>(props: {
  label: string;
  options: readonly Segment<T>[];
  value: Accessor<T>;
  onChange: (value: T) => void;
}) {
  return (
    <Tabs
      accessibilityLabel={props.label}
      class={`relative flex-row items-center p-0.5 ${GLASS ? "rounded-full" : "rounded-md"}`}
      style={
        GLASS
          ? { borderRadius: CONTROL_RADIUS, backgroundColor: token("segment-track") }
          : { borderRadius: 6, backgroundColor: token("background"), boxShadow: `inset 0 0 0 1px ${token("input")}` }
      }
      indicatorClass={`absolute inset-y-0.5 ${GLASS ? "rounded-full" : "rounded-md"}`}
      indicatorStyle={
        GLASS
          ? { borderRadius: 999, backgroundColor: token("segment-thumb"), boxShadow: "0 1px 3px #00000024, 0 3px 8px #0000000f" }
          : { borderRadius: 6, backgroundColor: token("bg-2"), boxShadow: `inset 0 0 0 1px ${token("border")}` }
      }
    >
      <Each of={props.options} key={(option) => option.value}>
        {(option) => (
          <Tab selected={option().value === props.value()} onPress={() => props.onChange(option().value)} class="h-7 flex-row items-center justify-center gap-1.5 rounded-full px-2.5">
            <If when={option().tray}>{() => <TrayGlyph mode={option().tray as TrayMode} />}</If>
            <Text class="whitespace-nowrap text-[13px] leading-[18px] text-foreground">{option().label}</Text>
          </Tab>
        )}
      </Each>
    </Tabs>
  );
}

/** The tray's icon as a segment shows it: the style, drawn small. */
function TrayGlyph(props: { mode: TrayMode }) {
  const src = () => traySvg({ mode: props.mode, level: 62, state: "level", color: token("foreground") });
  return <Image src={src()} style={{ width: 14, height: 14 }} />;
}

/** A setting's switch, 40 by 24: a white knob on a track that turns green on. */
export function Switch(props: { on: Accessor<boolean>; onChange: (on: boolean) => void; label: string; disabled?: Accessor<boolean> }) {
  return (
    <BaseSwitch
      checked={props.on()}
      disabled={props.disabled ? props.disabled() : false}
      onChange={(event) => props.onChange(event.checked)}
      accessibilityLabel={props.label}
      class="h-6 w-10 shrink-0"
      trackClass="mt-[3px] h-[18px] w-10 shrink-0 items-start rounded-full"
      trackStyle={{
        borderRadius: 999,
        backgroundColor: props.on() ? token("ok-fill") : token("switch-off"),
        boxShadow: GLASS && !props.on() ? `inset 0 0 0 1px ${token("rim")}` : undefined,
        transitionProperty: "background-color",
        transitionDuration: motion() ? 250 : 0,
        transitionTimingFunction: CURVES.out,
      }}
      thumbClass="h-[18px] w-[18px] rounded-full"
      thumbStyle={{
        borderRadius: 999,
        backgroundColor: "#ffffff",
        boxShadow: "0 3px 8px #0000002e, 0 0 0 0.5px #0000000d",
        translate: props.on() ? "22px 0px" : "0px 0px",
        transitionProperty: "translate",
        transitionDuration: motion() ? 420 : 0,
        transitionTimingFunction: CURVES.slide,
      }}
    />
  );
}

/**
 * One choice from a list: a field with the choice on it and a chevron; the
 * list is `nsh/base`'s, in the app's colors.
 */
export function DropDown(props: { label: string; items: SelectItem[]; value: Accessor<string>; onChange: (value: string) => void; wide?: boolean }) {
  const title = () => props.items.find((item) => item.value === props.value())?.title ?? "";
  const width = () => (props.wide ? "min-w-[240px]" : "min-w-[200px]");
  const trigger = (
    <View class={`h-8 flex-row items-center pl-3.5 pr-3 ${FIELD_CLASS} ${width()}`} style={fieldStyle()}>
      <Text class="min-w-0 flex-1 truncate text-[13px] font-medium leading-[18px]">{title()}</Text>
      <Icon name="chevron" color={token("muted-foreground")} />
    </View>
  );
  const popup = "rounded-lg border border-border bg-popover p-1";
  const item = "h-8 flex-row items-center rounded-md px-2.5 focus:bg-accent selected:bg-accent";
  // The choices stand a pixel apart above and below, two between one and the next.
  const itemStyle = () => ({ color: token("foreground"), fontSize: 13, lineHeight: 18, marginTop: 1, marginBottom: 1 });
  return <Select items={props.items} value={props.value()} onChange={(event) => props.onChange(event.value ?? "")} accessibilityLabel={props.label} placement="bottom" offset={6} trigger={trigger} popupClass={popup} itemClass={item} itemStyle={itemStyle()} />;
}

// ============ Dialogs ============

/**
 * The scrim behind every dialog: a clean, theme-adaptive dark veil without
 * per-frame full-window blur. Full-window `backdropFilter: blur()` over the
 * frosted window stalled the opening frame and snapped to full blur at once
 * during fade, making the veil look pasted on; a plain scrim composites at
 * full refresh rate and lets the page read naturally underneath.
 */
export function dialogBackdropStyle(): ViewStyle {
  return { backgroundColor: token("scrim") };
}

/** Crisp elevated surface for dialogs: subtle top rim, hairline edge, and layered ambient shadow. */
export function dialogSurfaceStyle(extra: ViewStyle = {}): ViewStyle {
  return {
    borderRadius: 14,
    backgroundColor: token("popover"),
    boxShadow: `inset 0 0.5px 0 ${token("rim")}, 0 0 0 0.5px ${token("edge-strong")}, 0 24px 60px #00000038, 0 4px 14px #00000018`,
    ...extra,
  };
}

/** Live-view dialog fade timings: pixel-stable opacity only, avoiding nsh Windows' ModalOut ID2D1CommandList snapshot. */
const DIALOG_IN_MS = 140;
const DIALOG_OUT_MS = 95;
const DIALOG_UNMOUNT_MS = 110;
const DIALOG_IN_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const DIALOG_OUT_EASE = Easing.bezier(0.4, 0, 1, 1);

/**
 * Coordinates lazy mounting and live-view opacity fade-in/fade-out for dialogs.
 *
 * Uses `<Dialog open={mounted()} animation="none">` instead of `animation="fade"`:
 * on Windows, `nsh` 0.9's `ModalOut` records closing modals into an offscreen
 * `ID2D1CommandList` (`record()`) and replays it via `DrawImage`, which makes
 * CJK text visibly shrink/shift at the moment of closing. Fading the live view's
 * `opacity` directly (with zero `scale` or `translateY` transforms) keeps text
 * 100% pixel-stable during both opening and closing.
 */
export function useDialogPresence(shown: Accessor<boolean>) {
  const mounted = signal(untracked(() => shown()));
  const progress = createAnimatedValue(untracked(() => (shown() || !motion() ? 1 : 0)));
  let release: ReturnType<typeof setTimeout> | undefined;

  cleanup(() => {
    if (release !== undefined) clearTimeout(release);
    void progress.stop();
  });

  effect(() => {
    const open = shown();
    untracked(() => {
      if (release !== undefined) {
        clearTimeout(release);
        release = undefined;
      }
      const moving = motion();
      if (open) {
        const wasMounted = mounted();
        mounted.set(true);
        if (!moving) {
          progress.set(1);
        } else {
          void progress.stop();
          if (!wasMounted) progress.set(0);
          void progress.timing(1, { duration: DIALOG_IN_MS, easing: DIALOG_IN_EASE });
        }
      } else if (!moving) {
        progress.set(0);
        mounted.set(false);
      } else if (mounted()) {
        void progress.stop();
        void progress.timing(0, { duration: DIALOG_OUT_MS, easing: DIALOG_OUT_EASE });
        release = setTimeout(() => {
          release = undefined;
          if (!shown()) mounted.set(false);
        }, DIALOG_UNMOUNT_MS);
      }
    });
  });

  return {
    mounted,
    backdropStyle: (): ViewStyle => ({
      ...dialogBackdropStyle(),
      opacity: progress,
      pointerEvents: shown() ? "auto" : "none",
    }),
    cardStyle: (): ViewStyle => ({
      opacity: progress,
      pointerEvents: shown() ? "auto" : "none",
    }),
  };
}

/**
 * A dialog with one card in the middle of the window, over a clean dimmed
 * scrim: `nsh/base`'s `Dialog` handles Escape, backdrop press and focus, while
 * `useDialogPresence` fades the live backdrop and card smoothly with zero
 * scale transform and zero offscreen close snapshot.
 */
export function Card(props: { id: string; shown: Accessor<boolean>; hide: () => void; title: Accessor<string>; label: string; width?: number; children?: JSX.Element }) {
  const { mounted, backdropStyle, cardStyle } = useDialogPresence(props.shown);
  return (
    <Dialog
      open={mounted()}
      animation="none"
      accessibilityLabel={props.label}
      onOpenChange={(event) => {
        if (!event.open) props.hide();
      }}
      // The layer fills the window: the card centres itself in it, over the dimmed page behind.
      backdropStyle={backdropStyle()}
      class="m-auto flex-col p-5"
      style={dialogSurfaceStyle({ width: props.width ?? 520, ...cardStyle() })}
      testID={`${props.id}-dialog`}
    >
      <If when={mounted()}>
        {() => (
          <View class="flex-col">
            <View class="flex-row items-center justify-between">
              <Text class={`${ROLE.heading} min-w-0 truncate`}>{props.title()}</Text>
              <Pressable onPress={props.hide} testID={`${props.id}-close`} accessibilityLabel={s("close")} class="h-7 w-7 shrink-0 items-center justify-center rounded-full active:scale-95 active:opacity-70">
                <Icon name="close" color={token("muted-foreground")} size={15} />
              </Pressable>
            </View>
            {props.children}
          </View>
        )}
      </If>
    </Dialog>
  );
}

// ============ How far ============

/** The fill's glide to a new share of a bar, on the curve nsh's kit moves with (`nsh-gallery-ui`'s `progressGlide`). */
const GLIDE = "w-full transition duration-180 ease-[cubic-bezier(0.2,0,0,1)]";

/**
 * How far something is, as a thin bar: `nsh/base`'s `Progress` in the app's
 * colors. With the share known the fill glides to it; with it unknown (a
 * download whose size is not said yet), a third of the track crosses it and
 * back, looped natively so that no step of the app's goes for each crossing,
 * and rests in the middle where nothing moves.
 */
export function Bar(props: { value?: number; unknown?: boolean; label: string; testID?: string }) {
  const sweep = createAnimatedValue(0);
  const travel = createAnimatedValue(0);
  // How far the sweep has got across the track: the two nodes are made once, here, and not each time the bar's styles are read.
  const swept = sweep.mul(travel);
  // Two thirds of the track: how far the third that sweeps crosses.
  const cross = (bounds: Bounds) => travel.set((bounds.size.width * 2) / 3);
  effect(() => {
    void sweep.stop();
    if (!motion()) sweep.set(0.5);
    else void sweep.keyframes([0, 1], { duration: 800, easing: Easing.bezier(0.42, 0, 0.58, 1), iterations: "infinite", direction: "alternate" });
  });
  cleanup(() => void sweep.stop());
  return (
    <Progress
      value={props.unknown ? undefined : Math.max(0, Math.min(100, props.value ?? 0))}
      indeterminate={props.unknown}
      accessibilityLabel={props.label}
      testID={props.testID}
      onLayout={(event) => cross(event.bounds)}
      trackStyle={{
        height: 4,
        borderRadius: 2,
        overflow: "hidden",
        backgroundColor: token("ring-track"),
      }}
      // Read where they show, so that the fill follows the value as it comes, and the colors as the appearance changes.
      indicatorClass={props.unknown ? "w-1/3" : motion() ? GLIDE : "w-full"}
      indicatorStyle={
        props.unknown
          ? { height: 4, borderRadius: 2, backgroundColor: token("foreground"), transform: [{ translateX: swept }] }
          : { height: 4, borderRadius: 2, backgroundColor: token("foreground"), translate: `${Math.max(0, Math.min(100, props.value ?? 0)) - 100}% 0` }
      }
    />
  );
}

// ============ Layout ============

/** Where a page's title line stands in its first row: the room above it, and its own height. */
const TITLE_ROOM = 24;
const TITLE_LINE = 26;

/**
 * A page whose first line stays: its title at the top of the paper, and what
 * else the page has under it, scrolling on its own when the window is short.
 * Each time `shown` turns true, the page being come to, its content stands
 * at the top again, at once. The settings page used to keep its place
 * between two visits (until 2026-12-10); it does no longer, and does as
 * every page does. `state` is a word of the title's own kind, on its line at
 * the right; `top` is what is taller than a line there.
 *
 * `grow` makes the content a windowful tall at the least, where a page's
 * content is to stand in the middle of the room around it (the about
 * page's): what it holds may then grow into it. Without it the content is
 * as tall as what it holds.
 *
 * The scroll is not animated: the page is out of sight until the one before
 * it has gone, and it comes in from its top, not seen moving there.
 */
export function Page(props: { title: Accessor<string>; shown: Accessor<boolean>; state?: JSX.Element; top?: JSX.Element; grow?: boolean; children?: JSX.Element }) {
  let scroll: ScrollRef | null = null;
  let seen = false;
  effect(() => {
    const shown = props.shown();
    untracked(() => {
      if (seen && shown) scroll?.scrollTo({ y: 0, animated: false });
    });
    seen = true;
  });
  return (
    <View class="min-h-0 flex-1 flex-col">
      {/* Room under the title, so that what scrolls under it is never read as the title's own lines. */}
      <View class="relative shrink-0 flex-row items-baseline justify-between gap-6 px-8 pb-4 pt-6">
        <Text class={ROLE.title}>{props.title()}</Text>
        <View class="shrink-0 flex-row items-center gap-3">{props.state}</View>
        {/* What is taller than a line, centred on the title's line and in no part of the row's layout. In the row it was set baseline to baseline with the title, by the words inside it, and the title stood four points lower than on a page without it. */}
        <View class="absolute flex-row items-center justify-end" style={{ right: 32, top: TITLE_ROOM, height: TITLE_LINE }}>
          {props.top}
        </View>
      </View>
      <Scroll ref={(node) => (scroll = node)} class="min-h-0 flex-1" contentClass={`flex-col px-8 pb-6${props.grow ? " grow" : ""}`}>
        {props.children}
      </Scroll>
    </View>
  );
}

/** The top of a page that scrolls whole, as the home page does: gone back to at once whenever `shown` turns true (the page is out of sight until then, as `Page`'s is). */
export function useTopmost(shown: Accessor<boolean>): (node: ScrollRef | null) => void {
  let scroll: ScrollRef | null = null;
  let seen = false;
  effect(() => {
    const here = shown();
    untracked(() => {
      if (seen && here) scroll?.scrollTo({ y: 0, animated: false });
    });
    seen = true;
  });
  return (node) => {
    scroll = node;
  };
}

/** The page's first line: its title, and the state of what it shows at the far end. */
export function PageHead(props: { title: Accessor<string>; state?: JSX.Element }) {
  return (
    <View class="flex-row items-baseline justify-between gap-6">
      <Text class={ROLE.title}>{props.title()}</Text>
      <View class="flex-row shrink-0 items-center">{props.state}</View>
    </View>
  );
}

/** A sentence under a title that says what the page shows, no wider than reads well. It is a column: a sentence in a row keeps its full length and runs off the page. */
export function Lede(props: { children?: JSX.Element }) {
  return <View class="mt-1.5 max-w-[672px] flex-col">{props.children}</View>;
}

/** A part of a page: its title, then twelve points, then what it holds. The first part of a page stands nearer, under the title's own room. */
export function Section(props: { title: string; first?: boolean; children?: JSX.Element }) {
  return (
    <View class={`${props.first ? "mt-3" : "mt-8"} flex-col`}>
      <Text class={ROLE.section}>{props.title}</Text>
      <View class="mt-3 flex-col">{props.children}</View>
    </View>
  );
}

/** A card's corner, and the room a row on it keeps from its edges: its words stand there, and the lines between the rows reach no further. */
export const CARD = { radius: 12, inset: 16 } as const;

/**
 * How wide a page's content is at the most, in points, standing in the middle of the paper. The usual window is
 * narrower than this, so there nothing changes; in a window as large as a maximized one the pages no longer run from
 * one side to the other (2026-12-12, the owner: “各个页面内容区的最大宽度 也不用全部撑满，不然不好看”).
 */
export const PAGE_WIDTH = 1120;

/**
 * The sheet a card is: rounded, a hairline all round, and a shade off the
 * paper (a little darker in the light, lighter in the dark). The hairline is
 * a border and not an outline in a shadow: the fill of a row the search
 * lights reaches the card's edge, and must not cover it.
 */
export function cardStyle(): ViewStyle {
  return { borderWidth: 1, borderColor: token("border"), borderRadius: CARD.radius, backgroundColor: token("group") };
}

/**
 * A part of a page whose rows stand on a card: the part's title, then what it
 * holds on a rounded sheet with a hairline round it. The sheet is what says
 * which rows are the title's; the rows are `Row`s, a line of their own from
 * one to the next. The sheet cuts off what a row draws beyond it, which is
 * only the fill of a row the search lights (it ends in the card's own
 * corners): a dialog or a list a row opens is drawn in the window's overlay,
 * over everything, and is not touched by it.
 * The first part of a page stands nearer, under the title's own room.
 */
export function Group(props: { title: string; first?: boolean; children?: JSX.Element }) {
  return (
    <View class={`${props.first ? "mt-3" : "mt-8"} flex-col`}>
      <Text class={ROLE.group}>{props.title}</Text>
      <View class="mt-2.5 flex-col overflow-hidden" style={cardStyle()}>
        {props.children}
      </View>
    </View>
  );
}

/**
 * A setting's row, on its group's card: what it is and what it does on the
 * left, its control on the right. A line over it from the row before, unless
 * `first`; it reaches neither edge of the card. A row the search knows
 * (`setting`) is kept where it is, and lights up for a moment when it is the
 * one found.
 */
export function Row(props: { title: string; hint?: string; children?: JSX.Element; stacked?: boolean; first?: boolean; setting?: string }) {
  const lit = () => isSought(props.setting);
  return (
    <View
      ref={props.setting === undefined ? undefined : rowOf(props.setting)}
      class={`relative ${props.stacked ? "flex-col gap-8" : "flex-row items-center gap-6"} min-h-[56px] py-2`}
      style={{ paddingLeft: CARD.inset, paddingRight: CARD.inset, backgroundColor: lit() ? token("lit") : undefined, transitionProperty: "background-color", transitionDuration: 450, transitionTimingFunction: CURVES.out }}
    >
      {/* The line from one row to the next, drawn on its own and not as the row's border: the row's fill covers the card to its edges when the search lights it, and would take the border with it. */}
      <If when={!props.first}>
        <View class="absolute top-0" style={{ left: CARD.inset, right: CARD.inset, height: 1, backgroundColor: token("border") }} />
      </If>
      <View class="min-w-0 flex-1 flex-col">
        {/* No title where none is given: a row that only carries what stands under the row before. */}
        <If when={props.title !== ""}>
          <Text class="text-sm font-medium leading-5">{props.title}</Text>
        </If>
        <If when={props.hint}>
          <Text class={`mt-0.5 ${ROLE.meta}`}>{props.hint}</Text>
        </If>
        <If when={props.stacked}>{props.children}</If>
      </View>
      <If when={!props.stacked}>
        <View class="shrink-0 flex-row items-center gap-3">{props.children}</View>
      </If>
    </View>
  );
}

/** A column of a table: it takes a share of what is left (`grow`), or keeps a width of its own. */
interface Column {
  grow?: number;
  width?: number;
}

/**
 * The four columns of a device table: the device and the charge share what is
 * left, the charge a little more, for three charges and their names; the state
 * and the date keep widths of their own. The state's is wide enough for its
 * longest short word, "Waiting for charge". The date's is wide enough for a
 * moment as long as the page writes one, on one line: in English and in Korean,
 * by twelves, the date of another year with its time is 151 to 158 points (read
 * on 2026-12-14), where 129 and fewer in Chinese and Japanese. (Until then the
 * date had 136 points, and the longer ones went on to a second line; and the
 * charge took more of what was left, for a sentence said where no charge was
 * read. The owner had the sentence be a stroke, that the date might have the
 * room. A column as wide as what each row holds was tried first and was wrong:
 * the rows' columns then began at different places.)
 */
const COLUMNS: readonly Column[] = [{ grow: 4 }, { width: 132 }, { grow: 5 }, { width: 160 }];
const column = (at: number): ViewStyle => {
  const spec = COLUMNS[at];
  return spec.grow !== undefined ? { flexGrow: spec.grow, flexBasis: 0 } : { width: spec.width ?? 0, flexShrink: 0 };
};

/** A table's head. The columns are rows kept by their word: the words follow the language, and a setting that changes neither them nor the head's cells is not a new head. */
export function TableHead(props: { head: readonly string[] }) {
  return (
    <View class="flex-row items-baseline gap-4 border-b border-border pb-2.5">
      <Each of={props.head}>
        {(label, at) => (
          <View class={`min-w-0 flex-col ${at() === COLUMNS.length - 1 ? "items-end" : ""}`} style={column(at())}>
            <Text class={`${ROLE.meta} font-medium`}>{label()}</Text>
          </View>
        )}
      </Each>
    </View>
  );
}

/** A table's row: one cell per column, a hairline under it; what a cell holds stands at the middle of the row, with subtle hover highlighting for quick scanning. */
export function Tr(props: { cells: readonly JSX.Element[] }) {
  const hovered = signal(false);
  return (
    <View
      onMouseEnter={() => hovered.set(true)}
      onMouseLeave={() => hovered.set(false)}
      class="-mx-2 flex-row items-center gap-4 border-b border-border px-2 py-2.5"
      style={{
        borderRadius: 6,
        backgroundColor: hovered() ? token("group") : undefined,
        transitionProperty: "background-color",
        transitionDuration: motion() ? 100 : 0,
        transitionTimingFunction: CURVES.out,
      }}
    >
      <Each of={props.cells} key="index">
        {(cell, at) => (
          <View class={`min-w-0 flex-col ${at() === COLUMNS.length - 1 ? "items-end" : ""}`} style={column(at())}>
            {cell()}
          </View>
        )}
      </Each>
    </View>
  );
}

/** A device as a table's first cell: its name, and its address under. */
export function NameCell(props: { name: string; address: string }) {
  return (
    <View class="flex-col">
      <Text class="truncate text-sm font-medium leading-5">{props.name}</Text>
      <Text class={`${ROLE.mono} text-muted-foreground`}>{props.address}</Text>
    </View>
  );
}


/** What a page offers at its end: a note, then what it does. */
export function ActionRow(props: { note?: string; children?: JSX.Element; flush?: boolean }) {
  return (
    <View class={`flex-row items-center gap-3 ${props.flush ? "" : "mt-5 border-t border-border pt-3"}`}>
      <If when={props.note}>
        <Text class="min-w-0 flex-1 text-[13px] leading-[18px] text-muted-foreground">{props.note}</Text>
      </If>
      {props.children}
    </View>
  );
}

// ============ The taskbar, a strip of it ============

/** A strip of the taskbar in its two looks: `light` as Windows has it. */
export const TASKBAR = {
  light: { bar: "#f3f3f3", line: "#dedede", ink: "#171717", red: "#c81e1e" },
  dark: { bar: "#202020", line: "#0b0b0b", ink: "#ededed", red: "#ff6b6b" },
} as const;

/** One tray icon as the taskbar shows it, on a strip of the taskbar. */
export function Strip(props: { light: boolean; children?: JSX.Element }) {
  const look = props.light ? TASKBAR.light : TASKBAR.dark;
  return (
    <View class="h-7 flex-row items-center justify-end rounded-md px-2" style={{ backgroundColor: look.bar, boxShadow: `inset 0 0 0 1px ${look.line}` }}>
      {props.children}
    </View>
  );
}
