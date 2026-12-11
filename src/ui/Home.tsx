import { Scroll, effect, signal, Text, type Accessor, View } from "nsh";
import type { Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { momentText } from "../lib/moment";
import { page } from "../state/app";
import { levelOf, linkOf, monitor, roleLabel, stateOf } from "../state/monitor";
import { settings } from "../state/settings";
import { listJoin } from "../state/diagnostics";
import { ReadButton } from "./actions";
import { ChargeRing } from "./charge";
import { ActionRow, Lede, PageHead, ROLE, Status, useTopmost } from "./kit";
import { UsageHeat } from "./UsageHeat";

/**
 * The home page: the earbuds the tray follows, their charge as one large
 * ring at the left of the page with the pair for its mark, what tells of
 * the connection above, and the record of use below. What explains a
 * reading is on the other pages. It is all views and text, so it costs
 * nothing to keep showing.
 *
 * The page holds a windowful at the least: where the window is taller than
 * what the page shows, the record of use stands at its foot. The column of
 * the page is the one that grows to it, since the rings and the record are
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
  return (
    <Scroll ref={topmost} scrollbar={HOME_SCROLLBAR} class="min-h-0 flex-1" contentClass="flex-col grow px-8 py-6">
      <If when={!read()}>{() => <Waiting />}</If>
      <If when={read() && device() === null}>{() => <NoEarbuds />}</If>
      <If when={read() && device() !== null}>{() => <Charge device={device} shown={shown} />}</If>
    </Scroll>
  );
}

/**
 * Whether the home page's scroll view draws its indicator. It does not,
 * since 2026-12-11, when the owner asked that no bar show at the foot of
 * the page in a maximized window. nsh's indicator is drawn along the right
 * edge of its view, and only while a view with more than a windowful
 * scrolls: this page is a windowful wherever the window is tall enough for
 * it, so there is nothing for one to tell. A window shorter than the page
 * still scrolls it, by the wheel or a finger.
 */
export const HOME_SCROLLBAR = false;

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
 * Nothing paired, or nothing Windows tells of: where to pair, a way to read
 * again, and the record of what use there was. The explanations of what is
 * read (where to pair, what is read, how often, what is supported) stood
 * here until 2026-12-11: on a first install the page is to say one thing,
 * how to get earbuds onto it. The "Devices" page says what was read of a
 * device, one at a time, under its "Details".
 */
function NoEarbuds() {
  return (
    <View class="flex-col flex-1">
      <PageHead title={() => s("noEarbuds")} />
      <Lede>
        <Text class={ROLE.lede}>{s("noEarbudsLede", { n: settings().intervalSeconds })}</Text>
      </Lede>
      <ActionRow note={s("pairedNote")}>
        <ReadButton label={s("rescan")} done={s("readDone")} filled />
      </ActionRow>
      <UsageHeat />
    </View>
  );
}

/** A device and its charge as the one ring that shows it, what tells of the connection, and the record of its use. The other devices are on the page of their own. */
function Charge(props: { device: Accessor<Device | null>; shown: Accessor<number> }) {
  const device = props.device;
  const config = settings;
  const link = () => linkOf(device(), config().lowThreshold);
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
    const values = { charge: charge(), threshold: config().lowThreshold };
    const lowest = Math.min(...now.batteries.map((one) => one.level));
    if (stateOf(lowest, config().lowThreshold) === "bad") return s("ledeBelow", values);
    if (stateOf(lowest, config().lowThreshold) === "warn") return s("ledeLow", values);
    return config().lowThreshold > 0 ? s("ledeFine", values) : s("ledePlain", values);
  };
  // What the page says of the connection changes as it does: the word with the title then. How often Windows is read stands beside it, without the clock of a reading, which told of the last change and not of now.
  return (
    <View class="flex-col flex-1">
      <PageHead
        title={() => device()?.name ?? ""}
        state={
          <View class="flex-row items-center gap-3">
            <Status tone={() => link().tone} text={() => link().text} />
            <Text class={ROLE.meta}>{s("readsEvery", { n: config().intervalSeconds })}</Text>
          </View>
        }
      />
      <Lede>
        <Text class={ROLE.lede}>{lede()}</Text>
      </Lede>
      <View class="mt-10 flex-row items-start">
        <ChargeRing level={level} label={() => s("battery")} threshold={() => config().lowThreshold} away={() => device()?.connected !== true} play={props.shown} rest={() => page() !== "home"} />
      </View>
      <UsageHeat />
    </View>
  );
}
