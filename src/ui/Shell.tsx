import { Image, cleanup, effect, signal, Text, token, untracked, type Accessor, type ViewStyle, View } from "nsh";
import { Button as Pressable, Tab, Tabs } from "nsh/base";
import { windowState, type WindowControl } from "nsh/desktop";
import appIcon from "../../assets/mark@4x.png";
import { s } from "../lib/i18n";
import { page, type Page } from "../state/app";
import { motion } from "../state/appearance";
import { chargeText, linkOf, monitor, refreshDevices } from "../state/monitor";
import { momentText } from "../lib/moment";
import { chosen } from "../state/settings";
import { Devices } from "./Devices";
import { Home } from "./Home";
import { LicenceDialog } from "./Licences";
import { frost, paneEdge } from "./glass";
import { Icon, PAGE_WIDTH, Status, type IconName } from "./kit";
import { CURVES, FADE_IN_MS, FADE_OUT_MS, GLASS } from "./material";
import { SettingsPage } from "./SettingsPage";
import { readOutput } from "./SoundMeter";
import { Toaster } from "./toast";
import { UpdateCard } from "./Update";
import { About } from "./About";

/** The pages, and what stands for each in the navigation. */
const NAV: readonly (readonly [Page, "home" | "devices" | "settings" | "about", IconName])[] = [
  ["home", "home", "home"],
  ["devices", "devices", "bluetooth"],
  ["settings", "settings", "settings"],
  ["about", "about", "info"],
];

/** The corner of anything the size of a row of the sidebar: enough to soften it, not a pill. */
const ROW_RADIUS = 6;

/**
 * The window: a title bar dragged by, a sidebar fixed at the left, and the
 * page as a sheet of paper beside it that scrolls on its own. Over glass the
 * sidebar is a pane of it and the paper covers what is left; flat, the two
 * are parted by a hairline.
 */
export function Shell() {
  // The earbuds' sound is read for as long as this window is, whatever page it shows: the home page's meter only shows it, and, read on that page alone, each column filled again as it was come back to (2026-12-14).
  readOutput();
  return (
    <View class="flex-1 flex-col overflow-hidden text-foreground" style={{ backgroundColor: GLASS ? frost("glass") : token("frame") }}>
      <TitleBar />
      <View class={`min-h-0 flex-1 flex-row ${GLASS ? "gap-2 px-2 pb-2 pt-1" : ""}`}>
        <Sidebar />
        <Paper />
      </View>
      {/* Over everything in the window, whichever page is shown: where a toast says itself for a moment, untouched by a change of page. */}
      <Toaster />
      <LicenceDialog />
    </View>
  );
}

/** The bar at the top: the app's icon, the very picture the taskbar shows, the app's name, and the system's own controls at its right end. */
function TitleBar() {
  return (
    <View class="relative h-11 shrink-0 flex-row items-center gap-2 pl-4" style={{ paddingRight: 3 * CAPTION_WIDTH }} desktop={{ windowDrag: true }}>
      <Image src={appIcon} style={{ width: 18, height: 18 }} />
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
      style={{
        cursor: "pointer",
        width: CAPTION_WIDTH,
        backgroundColor: wash(),
        transitionProperty: "background-color",
        transitionDuration: motion() ? 100 : 0,
        transitionTimingFunction: CURVES.out,
      }}
    >
      <Icon name={props.glyph} color={ink()} size={15} />
    </View>
  );
}

/** How long the light of a row of the sidebar takes to come or to go, in milliseconds: over before the page come to has come in. */
const LIT_MS = 120;

/**
 * The sidebar: the four pages as a tab list, each with a light of its own
 * under it while it is the page shown, and at its foot what the tray follows
 * now, under a word of the update when there is one.
 *
 * The light does not travel. Until 2026-12-10 one light slid from the row
 * left to the row come to: over two rows it passed under the one between,
 * which read as a flicker, and however quick it was it arrived after the
 * words had changed. Now each row's light fades in where it is, over the
 * same moments as that row's ink, and nothing is seen on the way.
 * (``nsh/base``'s own indicator is not used either: it takes as long as it is
 * far to go, and lagged behind the page, which changes at once.)
 */
function Sidebar() {
  return (
    <View
      class={`flex w-[208px] shrink-0 flex-col ${GLASS ? "rounded-lg p-2 pt-4" : "border-r border-border pb-3 pl-2 pr-2 pt-3"}`}
      style={GLASS ? { backgroundColor: frost("sidebar-glass"), boxShadow: paneEdge("edge", "rim") } : undefined}
    >
      <Tabs orientation="vertical" accessibilityLabel={s("nav")} class="relative flex-col" style={{ gap: ROW_GAP }}>
        {/* Rows kept by their page: the names follow the language, and are read again as it changes, where each is shown. */}
        <Each of={NAV} key={([name]) => name}>
          {(row) => <Item page={row()[0]} label={s(row()[1])} glyph={row()[2]} />}
        </Each>
      </Tabs>
      <View class="min-h-2 flex-1" />
      <UpdateCard />
      <DeviceCard />
    </View>
  );
}

/** The room between two rows of the sidebar's list. */
const ROW_GAP = 2;

/** The light under a row, as the card at the foot of the sidebar is: over glass a tint with two lines and a small drop; flat, a fill with a hairline. */
function light(): ViewStyle {
  return GLASS
    ? { backgroundColor: token("lens"), boxShadow: `inset 0 0 0 0.5px ${token("lens-edge")}, inset 0 1px 1px ${token("rim")}, 0 1px 2px ${token("drop")}` }
    : { backgroundColor: token("bg-2"), boxShadow: `inset 0 0 0 1px ${token("input")}` };
}

/**
 * One page of the navigation. While it is the page shown its light, its mark
 * and its words are the brighter; all three change over the same moments, so
 * that none of them is seen to come before another: the light and the
 * brighter mark fade, and the color of the words eases, on one curve. The
 * weight of the words changes at once, for a weight cannot be gone between.
 */
function Item(props: { page: Page; label: string; glyph: IconName }) {
  const current = () => page() === props.page;
  const hovered = signal(false);
  // What comes with the page shown and goes without it: 0 or 1, in the same moments and on the curve the page come to fades in on. It is read where it is used, so that the appearance's change is followed too.
  const fading = (): ViewStyle => ({ opacity: current() ? 1 : 0, transitionProperty: "opacity", transitionDuration: motion() ? LIT_MS : 0, transitionTimingFunction: CURVES.out });
  return (
    <Tab
      onPress={() => page.set(props.page)}
      selected={current()}
      accessibilityLabel={props.label}
      testID={`nav-${props.page}`}
      onMouseEnter={() => hovered.set(true)}
      onMouseLeave={() => hovered.set(false)}
      class="relative h-9 flex-row items-center gap-2.5 rounded-md pl-[13px] active:scale-[0.98]"
      style={{
        cursor: "pointer",
        borderRadius: ROW_RADIUS,
        backgroundColor: !current() && hovered() ? token("caption-hover") : undefined,
        transitionProperty: "background-color, transform",
        transitionDuration: motion() ? 110 : 0,
        transitionTimingFunction: CURVES.out,
      }}
    >
      {/* The light in the row itself, under what the row lays out after it. */}
      <View class="pointer-events-none absolute left-0 right-0 top-0 bottom-0" style={{ borderRadius: ROW_RADIUS, ...light(), ...fading() }} testID={`nav-light-${props.page}`} />
      {/* The mark twice, the lighter under and the brighter over it, which fades in. */}
      <View class="relative h-4 w-4 shrink-0">
        <Icon name={props.glyph} color={token("muted-foreground")} />
        <View class="absolute left-0 top-0" style={fading()}>
          <Icon name={props.glyph} color={token("foreground")} />
        </View>
      </View>
      <View class="relative flex-row">
        <Text class="invisible text-sm font-medium leading-5">{props.label}</Text>
        <Text
          class={`absolute left-0 top-0 text-sm leading-5 ${current() ? "font-medium" : ""}`}
          style={{ color: current() || hovered() ? token("foreground") : token("muted-foreground"), transitionProperty: "color", transitionDuration: motion() ? LIT_MS : 0, transitionTimingFunction: CURVES.out }}
        >
          {props.label}
        </Text>
      </View>
    </Tab>
  );
}

/** How long at the least the refresh mark is seen turning, in milliseconds: a reading is over in a few, and the press has to show. */
const TURN_SEEN_MS = 700;

/**
 * At the foot of the sidebar: the device the tray follows, its connection in a color and a word, and its charge; a press reads again, and the mark turns until the reading is over.
 */
function DeviceCard() {
  const status = monitor.tray;
  const device = () => status().device;
  // Until the first reading arrives, there is no saying that nothing is connected.
  const read = () => monitor.snapshot().scannedAt !== null;
  const link = () => (read() ? linkOf(device(), chosen.lowThreshold(), true) : { tone: "none" as const, text: s("reading") });
  const refreshing = signal(false);
  let turnTimer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (turnTimer !== undefined) clearTimeout(turnTimer);
  });
  const refresh = async () => {
    if (refreshing()) return;
    const pressed = Date.now();
    refreshing.set(true);
    await refreshDevices();
    // A reading is over almost at once: the mark goes on a moment longer, so that the press is seen to have been taken.
    if (turnTimer !== undefined) clearTimeout(turnTimer);
    turnTimer = setTimeout(() => {
      turnTimer = undefined;
      refreshing.set(false);
    }, Math.max(0, TURN_SEEN_MS - (Date.now() - pressed)));
  };
  const summary = (): string => {
    const now = device();
    if (!read()) return "";
    if (now === null) return s("sideEmpty");
    if (now.connected !== true) return s("sideLast", { time: momentText(now.lastConnected) });
    // The charge the tray follows, as its line beside the name: the average alone where that is what follows, else every charge.
    return now.batteries.length > 0 ? chargeText(now) : s("noReadingShort");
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
          testID="device-refresh"
          accessibilityLabel={s("refresh")}
          class="h-7 w-7 shrink-0 items-center justify-center active:opacity-70"
          style={{ borderRadius: 999, ...(GLASS ? { backgroundColor: token("field-glass-active") } : {}) }}
        >
          <View class="h-[15px] w-[15px]" style={{ animationName: refreshing() && motion() ? "spin" : "none", animationDuration: "0.64s", animationIterationCount: "infinite", animationTimingFunction: "linear", opacity: refreshing() && !motion() ? 0.45 : 1 }}>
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
 * The page as a sheet of paper. Every page has a layer of its own there, laid
 * out and kept as it was and as it is scrolled, out of sight until it is the
 * page shown. When the page changes, the layer of the page left fades out
 * where it lies while the layer of the new page fades in from nothing
 * (`src/ui/material.ts` has the two lengths). The paper is never bare in
 * between, and the new page is never shown whole first and dimmed after.
 * Where nothing moves, the page changes at once.
 *
 * A page is built the first time it is the one shown, and kept from then on
 * for as long as the window is open: the window opens on its own page
 * alone, and nothing of a page never gone to is made (the two other pages
 * were most of what the window built as it opened). A page gone to for the
 * first time is built as the change is made, in the same step, before it
 * comes in; after that no change of page builds anything.
 */
/** Where a change of page stands: the one left going out (`going`), the one come to coming in (`coming`), or nowhere (`there`). */
type Stage = "going" | "coming" | "there";

function Paper() {
  const leaving = signal<Page | null>(null);
  const stage = signal<Stage>("there");
  let current: Page = page();
  let gone: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (gone !== undefined) clearTimeout(gone);
  });
  effect(() => {
    const next = page();
    if (next === current) return;
    untracked(() => {
      if (gone !== undefined) clearTimeout(gone);
      const from = current;
      current = next;
      // Where nothing moves, the page changes at once.
      if (!motion()) {
        leaving.set(null);
        stage.set("there");
        return;
      }
      // The page left fades out in place first; then the page come to fades in cleanly, with no shift or overlap.
      leaving.set(from);
      stage.set("going");
      gone = setTimeout(() => {
        leaving.set(null);
        stage.set("coming");
        gone = setTimeout(() => {
          gone = undefined;
          stage.set("there");
        }, FADE_IN_MS + 40);
      }, FADE_OUT_MS);
    });
  });
  const paperStyle = () =>
    GLASS
      ? { borderRadius: 8, backgroundColor: frost("pane"), boxShadow: paneEdge("edge") }
      : { backgroundColor: token("background") };
  // The layers are made once: which one is shown is read in the layer itself, so a change of page touches a style and nothing is made again.
  return (
    <View class="relative min-w-0 flex-1 overflow-hidden" style={paperStyle()}>
      {NAV.map(([name]) => (
        <Layer of={name} leaving={leaving} stage={stage} />
      ))}
    </View>
  );
}

/**
 * One page's layer. While its page is shown it is seen, except while the
 * page before it fades out; a page left fades out cleanly in place, and then
 * the destination fades in from nothing on compositor-only `opacity`, so the
 * two never overlap and nothing shifts vertically.
 */
function Layer(props: { of: Page; leaving: Accessor<Page | null>; stage: Accessor<Stage> }) {
  const shown = () => page() === props.of;
  const fading = () => props.leaving() === props.of;
  const seen = () => shown() && props.stage() !== "going";
  const duration = () => {
    if (!motion()) return 0;
    if (fading()) return FADE_OUT_MS;
    if (shown() && props.stage() !== "going") return FADE_IN_MS;
    return 0;
  };
  return (
    <View
      testID={`page-${props.of}`}
      class="absolute bottom-0 left-0 right-0 top-0 flex-col"
      style={{
        opacity: seen() ? 1 : 0,
        transitionProperty: "opacity",
        transitionDuration: duration(),
        transitionTimingFunction: CURVES.out,
        pointerEvents: (shown() ? "auto" : "none") as "auto" | "none",
      }}
    >
      <Body of={props.of} />
    </View>
  );
}
/** One page's content, as `of` names it: made the first time its page is the one shown, and kept from then on (see `Paper`). */
function Body(props: { of: Page }) {
  // The effect and the pages it lets in are of the same step: the page come to is there as its layer comes in.
  const built = signal(page() === props.of);
  effect(() => {
    if (page() === props.of) built.set(true);
  });
  // The page stands in the middle of the paper, as wide as a page is at the most: in a window wider than that the paper keeps its tint to its edges, and the page does not run on.
  return (
    <View testID={`page-body-${props.of}`} class="flex-1 flex-col self-center" style={{ width: "100%", maxWidth: PAGE_WIDTH }}>
      <If when={built() && props.of === "home"}>
        <Home />
      </If>
      <If when={built() && props.of === "devices"}>
        <Devices />
      </If>
      <If when={built() && props.of === "settings"}>
        <SettingsPage />
      </If>
      <If when={built() && props.of === "about"}>
        <About />
      </If>
    </View>
  );
}
