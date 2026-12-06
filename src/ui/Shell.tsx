import { Image, effect, signal, token, untracked, type Accessor, type ViewRef } from "nsh";
import { Button as Pressable } from "nsh/base";
import { Bluetooth } from "earbuddy-native";
import { windowState, type WindowControl } from "nsh/desktop";
import { s } from "../lib/i18n";
import { page, type Page } from "../state/app";
import { motion } from "../state/appearance";
import { batteryText, linkOf, monitor, timeText } from "../state/monitor";
import { settings } from "../state/settings";
import { LEFT, WHOLE_TILE, earbudTransform, silhouette } from "../lib/marks";
import { Devices } from "./Devices";
import { Home } from "./Home";
import { LicenceDialog } from "./Licences";
import { paneEdge } from "./glass";
import { Icon, SLIDE, Status, Text, View, type IconName } from "./kit";
import { CURVES, FADE_IN_MS, FADE_OUT_MS, GLASS } from "./material";
import { SettingsPage } from "./SettingsPage";
import { UpdateCard } from "./Update";

/** The pages, and what stands for each in the navigation. */
const NAV: readonly (readonly [Page, "home" | "devices" | "settings", IconName])[] = [
  ["home", "home", "home"],
  ["devices", "devices", "bluetooth"],
  ["settings", "settings", "settings"],
];

/** An item of the navigation: how tall it is, and how far one is from the next. */
const ITEM = 36;
const STEP = ITEM + 2;

/** The corner of anything the size of a row of the sidebar: enough to soften it, not a pill. */
const ROW_RADIUS = 6;

/**
 * The window: a title bar dragged by, a sidebar fixed at the left, and the
 * page as a sheet of paper beside it that scrolls on its own. Over glass the
 * sidebar is a pane of it and the paper covers what is left; flat, the two
 * are parted by a hairline.
 */
export function Shell() {
  return (
    <View class="flex-1 flex-col overflow-hidden text-foreground" style={{ backgroundColor: token(GLASS ? "glass" : "frame") }}>
      <TitleBar />
      <View class={`min-h-0 flex-1 flex-row ${GLASS ? "gap-2 px-2 pb-2 pt-1" : ""}`}>
        <Sidebar />
        <Paper />
      </View>
      <LicenceDialog />
    </View>
  );
}

/** The bar at the top: the app's mark and name, the system's own controls at its right end. */
function TitleBar() {
  return (
    <View class="relative h-11 shrink-0 flex-row items-center gap-2 pl-4" style={{ paddingRight: 3 * CAPTION_WIDTH }} desktop={{ windowDrag: true }}>
      <View class="h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-foreground">
        <Mark />
      </View>
      <Text class="text-sm font-medium leading-5">{s("appName")}</Text>
      <Captions />
    </View>
  );
}

/** How wide one of the window's buttons is: as Windows has its own. */
const CAPTION_WIDTH = 46;

/**
 * The window's three, at the right end of its title bar: minimize, maximize
 * or restore, and close. The window has no frame (its glass shows the
 * desktop through it), so the system draws none over it; these stand in for
 * them. The platform takes each as the system's own button (`windowControl`):
 * it carries out the press, and Windows 11 shows its snap layouts over the
 * maximize one. Only how they look is theirs from here.
 */
function Captions() {
  const maximized = () => windowState()?.mode === "maximized";
  return (
    <View class="absolute bottom-0 right-0 top-0 flex-row">
      <Caption control="minimize" label={s("minimize")} glyph="minus" />
      <Caption control="maximize" label={maximized() ? s("restore") : s("maximize")} glyph={maximized() ? "copy" : "square"} />
      <Caption control="close" label={s("close")} glyph="close" red />
    </View>
  );
}

/**
 * One of them: its mark in the foreground, a wash under it while the pointer
 * rests there and a darker one pressed; the close one red, with its mark
 * white, as Windows has it.
 *
 * A press on these the platform carries out itself, and the view does not
 * hear it go down; it hears the pointer move over it, which says whether a
 * button is held.
 */
function Caption(props: { control: WindowControl; label: string; glyph: IconName; red?: boolean }) {
  const over = signal(false);
  const held = signal(false);
  const wash = (): string | undefined => {
    if (!over()) return undefined;
    if (props.red) return token(held() ? "caption-close-press" : "caption-close");
    return token(held() ? "caption-press" : "caption-hover");
  };
  const ink = () => (props.red && over() ? "#ffffff" : token("foreground"));
  return (
    <View
      desktop={{ windowControl: props.control }}
      testID={`caption-${props.control}`}
      accessibilityLabel={props.label}
      role="button"
      onMouseEnter={() => over.set(true)}
      onMouseLeave={() => {
        over.set(false);
        held.set(false);
      }}
      onMouseMove={(event) => held.set(event.pressedButton !== null)}
      class="h-11 items-center justify-center"
      style={{ cursor: "pointer", width: CAPTION_WIDTH, backgroundColor: wash() }}
    >
      <Icon name={props.glyph} color={ink()} size={15} />
    </View>
  );
}

/**
 * The app's mark: the earbud of the home page's rings (Noun Project's), its
 * outline filled with the paper's color on ink. At this size there is no
 * room for what is hollow in it.
 */
function Mark() {
  const svg = () =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 16 16"><g transform="${earbudTransform(WHOLE_TILE)}">${silhouette(LEFT)
        .map((d) => `<path fill="${token("background")}" d="${d}"/>`)
        .join("")}</g></svg>`,
    )}`;
  return <Image src={svg()} style={{ width: 12, height: 12 }} />;
}

/** The sidebar: the three pages, with a lens under the one shown, and at its foot what the tray follows now, under a word of the update when there is one. */
function Sidebar() {
  let lens: ViewRef | null = null;
  let seen = false;
  // The lens moves once the page has: it slides from the page it was under.
  effect(() => {
    page();
    if (seen && motion()) lens?.animateLayout(SLIDE);
    seen = true;
  });
  const lensStyle = () => {
    const at = NAV.findIndex(([name]) => name === page());
    return GLASS
      ? { top: at * STEP, height: ITEM, borderRadius: ROW_RADIUS, backgroundColor: token("lens"), boxShadow: `inset 0 0 0 0.5px ${token("lens-edge")}, inset 0 1px 1px ${token("rim")}, 0 1px 2px ${token("drop")}` }
      : { top: at * STEP, height: ITEM, borderRadius: ROW_RADIUS, backgroundColor: token("bg-2"), boxShadow: `inset 0 0 0 1px ${token("input")}` };
  };
  return (
    <View
      class={`flex w-[208px] shrink-0 flex-col ${GLASS ? "rounded-lg p-2" : "border-r border-border pb-3 pl-2 pr-2 pt-1"}`}
      style={GLASS ? { backgroundColor: token("sidebar-glass"), boxShadow: paneEdge("edge", "rim") } : undefined}
    >
      <View class="relative flex-col" style={{ gap: 2 }}>
        <View ref={(node) => (lens = node)} class="absolute left-0 right-0" style={lensStyle()} />
        {NAV.map(([name, label, glyph]) => (
          <Item page={name} label={s(label)} glyph={glyph} />
        ))}
      </View>
      <View class="min-h-2 flex-1" />
      <UpdateCard />
      <DeviceCard />
    </View>
  );
}

/** One page of the navigation: a lens under the page shown, and its name in medium. */
function Item(props: { page: Page; label: string; glyph: IconName }) {
  const current = () => page() === props.page;
  const ink = () => (current() ? token("foreground") : token("muted-foreground"));
  return (
    <Pressable
      onPress={() => page.set(props.page)}
      selected={current()}
      role="tab"
      accessibilityLabel={props.label}
      class="relative h-9 flex-row items-center gap-2.5 rounded-md pl-[13px]"
      style={{ cursor: "pointer", borderRadius: ROW_RADIUS }}
    >
      <Icon name={props.glyph} color={ink()} />
      <View class="relative flex-row">
        <Text class="invisible text-sm font-medium leading-5">{props.label}</Text>
        <Text class={`absolute left-0 top-0 text-sm leading-5 ${current() ? "font-medium" : ""}`} style={{ color: ink() }}>
          {props.label}
        </Text>
      </View>
    </Pressable>
  );
}

/** At the foot of the sidebar: the device the tray follows, its connection in a color and a word, and its charge; a press reads again. */
function DeviceCard() {
  const status = monitor.tray;
  const device = () => status().device;
  // Until the first reading arrives, there is no saying that nothing is connected.
  const read = () => monitor.snapshot().scannedAt !== null;
  const link = () => (read() ? linkOf(device(), settings().lowThreshold, true) : { tone: "none" as const, text: s("reading") });
  const refreshing = signal(false);
  const refresh = async () => {
    refreshing.set(true);
    try {
      await Bluetooth.refresh();
    } catch (error) {
      console.warn("refresh:", error);
    } finally {
      refreshing.set(false);
    }
  };
  const summary = (): string => {
    const now = device();
    if (!read()) return "";
    if (now === null) return s("sideEmpty");
    if (now.connected !== true) return `${s("lastConnected")} ${timeText(now.lastConnected)}`;
    return now.batteries.length > 0 ? batteryText(now) : s("noReadingShort");
  };
  return (
    <View
      testID="device-card"
      class={`flex-col ${GLASS ? "rounded-lg px-2.5 pb-2.5 pt-3" : "border-t border-border pb-0.5 pl-0.5 pr-0.5 pt-3"}`}
      style={GLASS ? { backgroundColor: token("lens"), boxShadow: `inset 0 0 0 0.5px ${token("lens-edge")}, inset 0 1px 1px ${token("rim")}, 0 1px 2px ${token("drop")}` } : undefined}
    >
      <View class="flex-row items-center justify-between gap-2">
        <Status tone={() => link().tone} text={() => link().text} />
        <Pressable
          onPress={() => void refresh()}
          busy={refreshing()}
          accessibilityLabel={s("refresh")}
          class="h-7 w-7 shrink-0 items-center justify-center active:opacity-70"
          style={{ borderRadius: 999, ...(GLASS ? { backgroundColor: token("field-glass-active") } : {}) }}
        >
          <View class="h-[15px] w-[15px]" style={{ animationName: refreshing() ? "spin" : "none", animationDuration: "0.7s", animationIterationCount: "infinite" }}>
            <Icon name="refresh" color={token("muted-foreground")} size={15} />
          </View>
        </Pressable>
      </View>
      <If when={device() !== null}>
        <Text class="mt-1 truncate text-sm font-medium leading-5">{device()?.name ?? ""}</Text>
      </If>
      <If when={summary() !== ""}>
        <Text class={`text-muted-foreground ${device() === null ? "text-[13px] leading-[18px]" : "text-xs leading-4"}`}>{summary()}</Text>
      </If>
    </View>
  );
}

/**
 * The page as a sheet of paper. Each page that has been shown has a layer
 * of its own there and keeps it, with the tree as it was and the place it
 * was scrolled to. When the page changes, the layer of the page left fades
 * out where it lies while the layer of the new page fades in from nothing
 * (`src/ui/material.ts` has the two lengths). The paper is never bare in
 * between, and the new page is never shown whole first and dimmed after.
 * With motion off, the page changes at once.
 */
function Paper() {
  const mounted = signal<readonly Page[]>([page()]);
  // The page just left, for as long as its layer takes to fade.
  const leaving = signal<Page | null>(null);
  // The page whose layer was made this instant: kept out of sight for two frames, for its fade to start from nothing.
  const arriving = signal<Page | null>(null);
  let current: Page = page();
  let gone: number | undefined;
  let held = 0;
  effect(() => {
    const next = page();
    if (next === current) return;
    untracked(() => {
      if (gone !== undefined) clearTimeout(gone);
      if (!mounted().includes(next)) {
        mounted.set([...mounted(), next]);
        arriving.set(next);
        // The frame that draws the new layer shows nothing of it; its fade starts from the next one.
        const hold = ++held;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (hold === held) arriving.set(null);
        }));
      }
      leaving.set(motion() ? current : null);
      current = next;
      gone = setTimeout(() => leaving.set(null), FADE_OUT_MS + 40);
    });
  });
  const paperStyle = () =>
    GLASS
      ? { borderRadius: 8, backgroundColor: token("pane"), boxShadow: paneEdge("edge") }
      : { backgroundColor: token("background") };
  // How a layer stands: seen while its page is the one shown, and for as long as it fades after; the rest is out of sight and out of the way.
  const layerStyle = (name: Accessor<Page>) => {
    const shown = name() === page();
    const fading = name() === leaving();
    const wait = name() === arriving();
    return {
      opacity: shown && !wait ? 1 : 0,
      transitionProperty: "opacity",
      transitionDuration: !motion() || wait || (!shown && !fading) ? 0 : shown ? FADE_IN_MS : FADE_OUT_MS,
      transitionTimingFunction: shown ? CURVES.out : ("ease-in" as const),
      pointerEvents: (shown ? "auto" : "none") as "auto" | "none",
    };
  };
  return (
    <View class="relative min-w-0 flex-1 overflow-hidden" style={paperStyle()}>
      <Each of={mounted()} key={(name: Page) => name}>
        {(name) => (
          <View class="absolute bottom-0 left-0 right-0 top-0 flex-col" style={layerStyle(name)}>
            <Body of={name} />
          </View>
        )}
      </Each>
    </View>
  );
}

/** One page's content, as `of` names it. */
function Body(props: { of: Accessor<Page> }) {
  return (
    <View class="flex-1 flex-col">
      <If when={props.of() === "home"}>
        <Home />
      </If>
      <If when={props.of() === "devices"}>
        <Devices />
      </If>
      <If when={props.of() === "settings"}>
        <SettingsPage />
      </If>
    </View>
  );
}
