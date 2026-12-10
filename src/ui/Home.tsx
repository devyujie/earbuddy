import { Scroll, effect, signal, Text, type Accessor, View } from "nsh";
import type { Battery, Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { momentText } from "../lib/moment";
import { page } from "../state/app";
import { levelOf, linkOf, lowestOf, monitor, roleLabel, stateOf } from "../state/monitor";
import { settings } from "../state/settings";
import { listJoin } from "../state/diagnostics";
import { ReadButton } from "./actions";
import { ChargeRings, type ChargeRing } from "./charge";
import type { GlyphName } from "./glyphs";
import { ActionRow, Facts, Lede, PageHead, ROLE, Section, Status, useTopmost } from "./kit";
import { UsageHeat } from "./UsageHeat";

/**
 * The home page: the earbuds the tray follows, each earbud's charge as a
 * large ring in the middle of the page with the earbud's mark in it, what
 * tells of the connection above, and the record of use below. What explains
 * a reading is on the other pages. It is all views and text, so it costs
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
  // Each time this becomes the page shown (the first time too), the rings tell their charge again, and the page is read from its top.
  const shown = signal(0);
  effect(() => {
    if (page() === "home") shown.update((count) => count + 1);
  });
  const topmost = useTopmost(() => page() === "home");
  return (
    <Scroll ref={topmost} class="min-h-0 flex-1" contentClass="flex-col grow px-8 py-6">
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

/** Nothing paired, or nothing Windows tells of: where to pair, what shows once something is, and the record of what use there was. */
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
      <Section title={s("whatItReads")}>
        <Facts
          rows={[
            [s("wherePair"), () => s("wherePairText")],
            [s("readWhere"), () => s("readWhereText")],
            [s("readEvery"), () => s("readHowOftenText", { n: settings().intervalSeconds })],
            [s("supported"), () => s("supportedText")],
          ]}
        />
      </Section>
      <UsageHeat />
    </View>
  );
}

/** What stands for an earbud in its ring: the earbud of its side, or the pair for a device named without a side. */
function glyphOf(role: string): GlyphName {
  return role === "left" ? "bud-left" : role === "right" ? "bud-right" : "buds";
}

/** A battery as its ring shows it: named after its part, with its mark; `level` is what the ring says for it now. */
function asRing(battery: Battery, level: number | null): ChargeRing {
  return { label: roleLabel(battery.role, battery.name), level, glyph: glyphOf(battery.role) };
}

/** What each device last reported, by its id: away from the computer it keeps its marks and their names, so that they do not change from one reading to the next and seem to flicker. */
const reported = new Map<string, Battery[]>();

/** A device and its charge as rings, what tells of the connection, and the record of its use. The other devices are on the page of their own. */
function Charge(props: { device: Accessor<Device | null>; shown: Accessor<number> }) {
  const device = props.device;
  const config = settings;
  const link = () => linkOf(device(), config().lowThreshold);
  const rings = (): ChargeRing[] => {
    const last = device();
    if (last === null) return [];
    if (last.batteries.length > 0) reported.set(last.id, last.batteries);
    // What was last reported stands while nothing is: the same rings, with nothing to say.
    const known = reported.get(last.id) ?? [];
    // Only a connected device's charge is a reading. A node keeps the last charge it heard after the connection is gone, so away from the computer every ring is empty, as before the earbuds ever connected.
    const read: Battery[] = last.connected === true ? last.batteries : [];
    // The earbuds' average as one ring, or each earbud's own as its own.
    if (config().source === "average" && known.length > 1) return [{ label: s("average"), level: levelOf({ ...last, batteries: read }, "average"), glyph: "buds" }];
    if (known.length > 0) return known.map((battery) => asRing(battery, read.find((one) => one.role === battery.role)?.level ?? null));
    // Nothing was ever read of it: the two earbuds as they will read, each empty.
    return [{ label: s("left"), level: null, glyph: "bud-left" }, { label: s("right"), level: null, glyph: "bud-right" }];
  };
  // The charges as the page names them in a line: each earbud's own (left 62%, right 58%), or one charge where there is one to name (the average as one ring; a device with a single charge).
  const charge = (): string => {
    const now = device();
    if (now === null) return "";
    if (config().source === "average" && now.batteries.length > 1) return s("chargeAverage", { level: levelOf(now, "average") ?? 0 });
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
      <ChargeRings rings={rings} threshold={() => config().lowThreshold} away={() => device()?.connected !== true} play={props.shown} rest={() => page() !== "home"} />
      <UsageHeat />
    </View>
  );
}
