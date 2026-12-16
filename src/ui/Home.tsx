import { Scroll, cleanup, effect, signal, Text, untracked, type Accessor, View, type ViewRef } from "nsh";
import type { Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { momentText } from "../lib/moment";
import { motion } from "../state/appearance";
import { page } from "../state/app";
import { levelOf, linkOf, monitor, roleLabel, stateOf } from "../state/monitor";
import { chosen } from "../state/settings";
import { listJoin } from "../state/diagnostics";
import { ReadButton } from "./actions";
import { ChargeRing } from "./charge";
import { SOUND_OUT_MS, SoundMeter } from "./SoundMeter";
import { Lede, PageHead, ROLE, Status, useTopmost } from "./kit";
import { UsageHeat } from "./UsageHeat";

/** How the ring takes its place when the earbuds come or go: a spring that settles without an overshoot. */
const SLIDE = { type: "spring", stiffness: 320, damping: 32 } as const;

/**
 * The home page: the earbuds the tray follows, their charge as one large
 * ring with the pair for its mark, what tells of the connection above, and
 * the record of use below. The ring stands in the middle of the page while
 * the earbuds are away, with nothing beside it; connected, it takes its
 * place at the left and what they play shows beside it (`SoundMeter`), read
 * from the moment they are. With no earbuds paired, the page is the one
 * sentence that says how to get them. What explains a reading is on the
 * other pages. It is all views and text, so it costs nothing to keep
 * showing.
 *
 * The page holds a windowful at the least: where the window is taller than
 * what the page shows, the record of use stands at its foot. The column of
 * the page is the one that grows to it, since the ring and the record are
 * made as the readings come and go (the one of the moment is the one that
 * grows).
 */
export function Home() {
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => monitor.snapshot().scannedAt !== null;
  const device = () => monitor.tray().device;
  // Each time this becomes the page shown (the first time too), the ring tells its charge again, and the page is read from its top.
  const shown = signal(0);
  effect(() => {
    if (page() === "home") shown.update((count) => count + 1);
  });
  const topmost = useTopmost(() => page() === "home");
  // No scroll bar (2026-12-11): the page is a windowful wherever the window is tall enough for it, so there is nothing for one to tell; a shorter window still scrolls it, by the wheel or a finger.
  return (
    <Scroll ref={topmost} scrollbar={false} class="min-h-0 flex-1" contentClass="flex-col grow px-8 py-6">
      <If when={!read()}>{() => <Waiting />}</If>
      <If when={read() && device() === null}>{() => <NoEarbuds />}</If>
      <If when={read() && device() !== null}>{() => <Charge device={device} shown={shown} />}</If>
    </Scroll>
  );
}

/** The moment before the first reading: what is about to show, and what it needs. */
function Waiting() {
  return (
    <View class="flex-col">
      <PageHead title={() => s("reading")} />
      <Lede>
        <Text class={ROLE.lede}>{s("batteryHint")}</Text>
      </Lede>
    </View>
  );
}

/**
 * Nothing paired, or nothing Windows tells of: one sentence that says how to
 * get earbuds onto the page, and under it the way to read again, both in
 * the middle of the page. The page's title, a note by the button and the
 * record of use stood here too until 2026-12-11, and the sentence said as
 * well how often the charge is read: on a first install the page is to say
 * one thing and no more. What is read of a device is on the "Devices" page,
 * one row for each.
 */
function NoEarbuds() {
  return (
    <View testID="home-empty" class="flex flex-1 flex-col items-center justify-center">
      <Text class={`${ROLE.lede} max-w-[672px] text-center`}>{s("noEarbudsLede")}</Text>
      <View testID="home-rescan" class="mt-5 flex-row">
        <ReadButton label={s("rescan")} done={s("readDone")} filled />
      </View>
    </View>
  );
}

/** A device and its charge as the one ring that shows it, what tells of the connection, and the record of its use. The other devices are on the page of their own. */
function Charge(props: { device: Accessor<Device | null>; shown: Accessor<number> }) {
  const device = props.device;
  const link = () => linkOf(device(), chosen.lowThreshold());
  // What the ring draws: the average of the earbuds' charges. Only a connected device's charge is a reading (a node keeps the last charge it heard after the connection is gone), so away from the computer the ring is empty, as before the earbuds ever connected.
  const level = (): number | null => {
    const now = device();
    return now !== null && now.connected === true ? levelOf(now) : null;
  };
  // The charges as the page names them in a line: the average where the device has more than one, else its one charge (a speaker's, by the name the device gives it).
  const charge = (): string => {
    const now = device();
    if (now === null) return "";
    if (now.batteries.length > 1) return s("chargeAverage", { level: levelOf(now) ?? 0 });
    return now.batteries.map((battery) => (battery.role === "unnamed" ? s("chargeWhole", { level: battery.level }) : `${roleLabel(battery.role, battery.name)} ${battery.level}%`)).join(listJoin());
  };
  // How the lowest of the charges stands: under the line, low, or enough (and whether it warns at all).
  const lede = (): string => {
    const now = device();
    if (now === null) return "";
    if (now.connected !== true) return s("ledeAway", { time: momentText(now.lastConnected) });
    if (now.batteries.length === 0) return s("ledeWaiting");
    const threshold = chosen.lowThreshold();
    const values = { charge: charge(), threshold };
    const lowest = Math.min(...now.batteries.map((one) => one.level));
    if (stateOf(lowest, threshold) === "bad") return s("ledeBelow", values);
    if (stateOf(lowest, threshold) === "warn") return s("ledeLow", values);
    return threshold > 0 ? s("ledeFine", values) : s("ledePlain", values);
  };
  // What the page says of the connection changes as it does: the word with the title then. How often Windows is read stands beside it, without the clock of a reading, which told of the last change and not of now.

  // Whether the earbuds are connected: then their sound can be read. The row reads it in its own expressions, and this is where its two layouts meet: the ring alone in the middle, or the ring at the left with the sound beside it.
  const connected = () => device()?.connected === true;
  // The ring's place: at the left (`true`) or in the middle. `heard` says whether the block of sound is in the page at all; `fading` that it is going out.
  const side = signal(connected());
  const heard = signal(connected());
  const fading = signal(false);
  let row: ViewRef | null = null;
  let going: number | undefined;
  cleanup(() => {
    if (going !== undefined) clearTimeout(going);
  });
  // As the earbuds come: the ring slides to the left and the sound comes in beside it, read from this moment on (the block asks for it as it is made). As they go: the sound goes out first, and the ring comes back to the middle.
  effect(() => {
    const now = connected();
    untracked(() => {
      if (going !== undefined) {
        clearTimeout(going);
        going = undefined;
      }
      fading.set(false);
      if (!motion()) {
        side.set(now);
        heard.set(now);
        return;
      }
      if (now) {
        row?.animateLayout(SLIDE);
        side.set(true);
        heard.set(true);
      } else if (heard()) {
        fading.set(true);
        going = setTimeout(() => {
          going = undefined;
          row?.animateLayout(SLIDE);
          side.set(false);
          fading.set(false);
          heard.set(false);
        }, SOUND_OUT_MS);
      }
    });
  });

  const readPace = (): string => {
    const seconds = chosen.intervalSeconds();
    return seconds < 60 ? s("readsEvery", { n: seconds }) : s("readsEveryMin", { n: Math.round(seconds / 60) });
  };

  return (
    <View class="flex-col flex-1">
      <PageHead
        title={() => device()?.name ?? ""}
        state={
          <View class="flex-row items-center gap-3">
            <Status tone={() => link().tone} text={() => link().text} />
            <Text class={ROLE.meta}>{readPace()}</Text>
          </View>
        }
      />
      <Lede>
        <Text class={ROLE.lede}>{lede()}</Text>
      </Lede>
      {/* The ring in the middle of the page while the earbuds are away; connected, the ring at the left of the page and what they play at its right (2026-12-12: the owner asked for one at each side; side by side at the left left the page's right empty). Both stand at the top of the row, not about its middle: the block of sound is as tall as the ring (`SoundMeter`), so its head is at the ring's top and its columns' feet at the ring's bottom, while the ring's own line stands below them (2026-12-14: set about the middle, the block's head stood below the ring's top and its feet past its bottom; the owner asked for one height). */}
      <View ref={(node) => (row = node)} testID="charge-row" class="mt-10 flex-row items-start" style={{ justifyContent: side() ? "space-between" : "center" }}>
        <ChargeRing level={level} label={() => s("battery")} threshold={chosen.lowThreshold} away={() => device()?.connected !== true} play={props.shown} rest={() => page() !== "home"} />
        <If when={heard()}>{() => <SoundMeter fading={fading} active={() => page() === "home"} />}</If>
      </View>
      <UsageHeat />
    </View>
  );
}
