import {
  Image,
  Text,
  View,
  signal,
  token,
  type Accessor,
  type Bounds,
  type JSX,
  type LayoutAnimationAnimation,
  type ViewRef,
  type ViewStyle,
} from "nsh";
import { Button as Pressable, Select, type SelectItem, Switch as BaseSwitch, Toggle as BaseToggle, ToggleGroup } from "nsh/base";
import { s } from "../lib/i18n";
import { traySvg, type TrayMode } from "../lib/trayIcons";
import { motion } from "../state/appearance";
import type { LevelState } from "../state/monitor";
import { CONTROL_RADIUS, FIELD_CLASS, PILL_CLASS, fieldStyle, filledStyle } from "./glass";
import { iconSrc, type IconName } from "./icons";

export type { IconName };
import { CURVES, GLASS, SLIDE_MS } from "./material";

export { Text, View };

/**
 * The app's parts, on the behavior `nsh/base` owns: each wraps one of its
 * headless components (presses, keyboard, the state screen readers hear) and
 * leaves only the look here.
 *
 * The look is two systems side by side. The content pane is a sheet of paper
 * on Vercel's rules: monochrome, a 4 pixel scale, text before surfaces. The
 * frame and the controls in it follow the design sketch: a thin tint, a line of light
 * at the edge, half a pixel of outline and a small drop. Green, amber and red
 * are for states alone, and each comes with its word.
 */

/** Where text has its size: one role for each place a kind of text has. */
export const ROLE = {
  /** The page's title. */
  title: "text-[20px] font-medium leading-[26px] tracking-[-0.02em]",
  /** A section's title. */
  heading: "text-base font-medium leading-6 tracking-[-0.02em]",
  /** The one sentence under a title that says what the page shows. */
  lede: "text-[16px] leading-6 text-muted-foreground",
  body: "text-sm leading-5",
  /** A helper line, a label, a table's head. */
  meta: "text-[13px] leading-[18px] text-muted-foreground",
  /** An identifier, an address, a timestamp. */
  mono: "font-mono text-[13px] leading-[18px]",
} as const;

/** A slide's curve for `animateLayout`: fast out, a small overshoot, then settled. */
export const SLIDE: LayoutAnimationAnimation = { type: "bezier", duration: SLIDE_MS, bezier: [0.34, 1.28, 0.64, 1] };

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

/** A button with a verb on it. `filled` is the page's one main action. */
export function Button(props: { label?: string; onPress: () => void; small?: boolean; filled?: boolean; busy?: boolean; icon?: IconName; testID?: string }) {
  const ink = () => (props.filled ? token("fill-ink") : token("foreground"));
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.busy}
      busy={props.busy}
      testID={props.testID}
      class={`${props.small ? "h-7 px-3" : "h-8 px-3.5"} flex-row items-center justify-center gap-1.5 active:opacity-80 ${props.filled ? PILL_CLASS : FIELD_CLASS}`}
      style={props.filled ? filledStyle() : fieldStyle()}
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
 * the chosen one. The keyboard and the pressed state are `nsh/base`'s; the
 * thumb's place is each segment's frame, read once it is laid out.
 */
export function Segmented<T extends string | number>(props: {
  label: string;
  options: readonly Segment<T>[];
  value: Accessor<T>;
  onChange: (value: T) => void;
}) {
  const frames = signal<ReadonlyMap<number, Bounds>>(new Map());
  const placed = signal(false);
  const chosen = () => props.options.findIndex((option) => option.value === props.value());
  const frame = () => frames().get(chosen());
  let thumb: ViewRef | null = null;

  const laid = (at: number, bounds: Bounds) => {
    const old = frames().get(at);
    if (old && old.origin.x === bounds.origin.x && old.size.width === bounds.size.width) return;
    const next = new Map(frames());
    next.set(at, bounds);
    frames.set(next);
    // The first place of the thumb is a jump: there is nothing to slide from.
    if (!placed()) requestAnimationFrame(() => placed.set(true));
  };
  const choose = (value: T) => {
    props.onChange(value);
    if (motion()) thumb?.animateLayout(SLIDE);
  };
  const thumbStyle = (): ViewStyle => {
    const own = frame();
    if (!own) return { opacity: 0 };
    return GLASS
      ? {
          left: own.origin.x,
          width: own.size.width,
          borderRadius: 999,
          backgroundColor: token("segment-thumb"),
          boxShadow: "0 1px 3px #00000024, 0 3px 8px #0000000f",
        }
      : { left: own.origin.x, width: own.size.width, borderRadius: 6, backgroundColor: token("bg-2"), boxShadow: `inset 0 0 0 1px ${token("border")}` };
  };
  return (
    <ToggleGroup
      accessibilityLabel={props.label}
      class={`relative flex-row items-center p-0.5 ${GLASS ? "rounded-full" : "rounded-md"}`}
      style={
        GLASS
          ? { borderRadius: CONTROL_RADIUS, backgroundColor: token("segment-track") }
          : { borderRadius: 6, backgroundColor: token("background"), boxShadow: `inset 0 0 0 1px ${token("input")}` }
      }
    >
      <View ref={(node) => (thumb = node)} class="absolute bottom-0.5 top-0.5 rounded-full" style={thumbStyle()} />
      {props.options.map((option, at) => (
        <BaseToggle
          pressed={option.value === props.value()}
          onChange={() => choose(option.value)}
          onLayout={(event) => laid(at, event.bounds)}
          class="h-7 flex-row items-center justify-center gap-1.5 rounded-full px-2.5"
        >
          <If when={option.tray}>{() => <TrayGlyph mode={option.tray as TrayMode} />}</If>
          <Text class="whitespace-nowrap text-[13px] leading-[18px] text-foreground">{option.label}</Text>
        </BaseToggle>
      ))}
    </ToggleGroup>
  );
}

/** The tray's icon as a segment shows it: the style, drawn small. */
function TrayGlyph(props: { mode: TrayMode }) {
  const src = () => traySvg({ mode: props.mode, level: 62, state: "level", color: token("foreground") });
  return <Image src={src()} style={{ width: 14, height: 14 }} />;
}

/** A setting's switch, 40 by 24: a white knob on a track that turns green on. */
export function Switch(props: { on: Accessor<boolean>; onChange: (on: boolean) => void; label: string; disabled?: Accessor<boolean> }) {
  const moving = motion();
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
        transitionDuration: moving ? 250 : 0,
        transitionTimingFunction: CURVES.out,
      }}
      thumbClass="h-[18px] w-[18px] rounded-full"
      thumbStyle={{
        borderRadius: 999,
        backgroundColor: "#ffffff",
        boxShadow: "0 3px 8px #0000002e, 0 0 0 0.5px #0000000d",
        translate: props.on() ? "22px 0px" : "0px 0px",
        transitionProperty: "translate",
        transitionDuration: moving ? 420 : 0,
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
  const itemStyle = () => ({ color: token("foreground"), fontSize: 13, lineHeight: 18 });
  return <Select items={props.items} value={props.value()} onChange={(event) => props.onChange(event.value ?? "")} accessibilityLabel={props.label} placement="bottom" offset={6} trigger={trigger} popupClass={popup} itemClass={item} itemStyle={itemStyle()} />;
}

// ============ Layout ============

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

/** A part of a page: its title, then twelve points, then what it holds. */
export function Section(props: { title: string; children?: JSX.Element }) {
  return (
    <View class="mt-8 flex-col">
      <Text class={ROLE.heading}>{props.title}</Text>
      <View class="mt-3 flex-col">{props.children}</View>
    </View>
  );
}

/** A setting's row: what it is and what it does on the left, its control on the right. */
export function Row(props: { title: string; hint?: string; children?: JSX.Element; stacked?: boolean; first?: boolean }) {
  return (
    <View class={`${props.stacked ? "flex-col gap-5" : "flex-row items-center gap-6"} ${props.first ? "" : "border-t border-border"} min-h-[56px] py-2`}>
      <View class="min-w-0 flex-1 flex-col">
        <Text class="text-sm font-medium leading-5">{props.title}</Text>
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

/** The four columns of a device table: the device and the charge share what is left (the charge takes more, for a sentence), the state and the date are fixed. The state's is wide enough for its longest short word, "Waiting for charge". */
const COLUMNS: readonly Column[] = [{ grow: 3 }, { width: 132 }, { grow: 4 }, { width: 108 }];
const column = (at: number): ViewStyle => {
  const spec = COLUMNS[at];
  return spec.grow !== undefined ? { flexGrow: spec.grow, flexBasis: 0 } : { width: spec.width ?? 0, flexShrink: 0 };
};

/** A table's head. */
export function TableHead(props: { head: readonly string[] }) {
  return (
    <View class="flex-row items-baseline gap-4 border-b border-border pb-2.5">
      {props.head.map((label, at) => (
        <View class={`min-w-0 flex-col ${at === COLUMNS.length - 1 ? "items-end" : ""}`} style={column(at)}>
          <Text class={`${ROLE.meta} font-medium`}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

/** A table's row: one cell per column, a hairline under it. */
export function Tr(props: { cells: readonly JSX.Element[] }) {
  return (
    <View class="flex-row items-baseline gap-4 border-b border-border py-2.5">
      {props.cells.map((cell, at) => (
        <View class={`min-w-0 flex-col ${at === COLUMNS.length - 1 ? "items-end" : ""}`} style={column(at)}>
          {cell}
        </View>
      ))}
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

/** A label and its value, in two lanes: what something is read from or kept in. */
export function Facts(props: { rows: readonly (readonly [string, Accessor<string>] | readonly [string, Accessor<string>, "mono"])[] }) {
  return (
    <View class="flex-col gap-2">
      {props.rows.map(([label, value, mono]) => (
        <View class="flex-row gap-6">
          <Text class="w-[136px] shrink-0 text-[13px] leading-5 text-muted-foreground">{label}</Text>
          <Text class={`min-w-0 flex-1 text-sm leading-5 ${mono === "mono" ? ROLE.mono.replace("text-[13px] leading-[18px]", "text-[13px]") : ""}`}>{value()}</Text>
        </View>
      ))}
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
