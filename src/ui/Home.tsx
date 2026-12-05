import { Scroll, type Accessor } from "nsh";
import type { Battery, Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { chargeKeptIn, connectionTold } from "../state/diagnostics";
import { caseOf, clockText, earbuds, linkOf, lowestOf, monitor, roleLabel, stateOf, timeText } from "../state/monitor";
import { settings } from "../state/settings";
import { DiagnoseButton, ReadButton } from "./actions";
import { ChargeRings, type ChargeRing } from "./charge";
import type { GlyphName } from "./glyphs";
import { ActionRow, Facts, Lede, PageHead, ROLE, Section, Status, Text, View } from "./kit";

/**
 * The home page: the earbuds the tray follows, each part's charge as a ring
 * with the part's mark in it, and what tells of the connection. It is all
 * views and text, so it costs nothing to keep showing.
 */

export function Home() {
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => monitor.snapshot().scannedAt !== null;
  const device = () => monitor.tray().device;
  return (
    <Scroll class="min-h-0 flex-1" contentClass="flex-col px-8 py-6">
      <If when={!read()}>{() => <Waiting />}</If>
      <If when={read() && device() === null}>{() => <NoEarbuds />}</If>
      <If when={read() && device() !== null}>{() => <Charge device={device} />}</If>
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

/** Nothing paired, or nothing Windows tells of: where to pair, and what shows once something is. */
function NoEarbuds() {
  return (
    <View class="flex-col">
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
    </View>
  );
}

/** What stands for a battery in its ring: the earbud of its side, the charging case, or the pair for one named without a side. */
function glyphOf(role: string): GlyphName {
  return role === "left" ? "bud-left" : role === "right" ? "bud-right" : role === "case" ? "case" : "buds";
}

/** A battery as its ring shows it: named after its part, with its mark. */
function asRing(battery: Battery): ChargeRing {
  return { label: roleLabel(battery.role, battery.name), level: battery.level, glyph: glyphOf(battery.role) };
}

/** The lowest of a device's charges, the charging case's among them, and the part it belongs to; `null` with no charge read. */
function least(device: Device): { level: number; part: string } | null {
  const level = lowestOf(device);
  if (level === null) return null;
  const battery = device.batteries.find((one) => one.level === level);
  return { level, part: battery ? roleLabel(battery.role, battery.name) : s("battery") };
}

/** A device and its charge as rings, and where the charge comes from, and how to get its properties. The other devices are on the page of their own. */
function Charge(props: { device: Accessor<Device | null> }) {
  const device = props.device;
  const config = settings;
  const link = () => linkOf(device(), config().lowThreshold);
  const rings = (): ChargeRing[] => {
    const now = device();
    if (now === null) return [];
    const buds = earbuds(now);
    // Connected with no charge noted yet: the two earbuds as they will read, each empty.
    const rings = buds.length > 0 ? buds.map(asRing) : (["left", "right"] as const).map((role) => ({ label: s(role), level: null, glyph: glyphOf(role) }));
    // The charging case has a ring only where the device tells of its charge.
    const box = caseOf(now);
    return box ? [...rings, asRing(box)] : rings;
  };
  const lede = (): string => {
    const now = device();
    if (now === null) return "";
    if (now.connected !== true) return s("ledeAway", { time: timeText(now.lastConnected) });
    const low = least(now);
    if (low === null) return s("ledeWaiting");
    const values = { part: low.part, level: low.level, threshold: config().lowThreshold };
    if (stateOf(low.level, config().lowThreshold) === "bad") return s("ledeBelow", values);
    if (stateOf(low.level, config().lowThreshold) === "warn") return s("ledeLow", values);
    return config().lowThreshold > 0 ? s("ledeFine", values) : s("ledePlain", values);
  };
  // Connected, and no charge of an earbud noted: the case's alone would not say the earbuds are read.
  const silent = () => {
    const now = device();
    return now !== null && now.connected === true && earbuds(now).length === 0;
  };
  // The time is of the last reading that found something different: a reading every few seconds that
  // finds the same wakes nothing, and a time that changed with it would say otherwise.
  const stateLine = () => s("updatedLine", { time: clockText(monitor.snapshot().scannedAt), n: config().intervalSeconds });
  return (
    <View class="flex-col">
      <PageHead
        title={() => device()?.name ?? ""}
        state={
          <View class="flex-row items-center gap-1.5">
            <Status tone={() => link().tone} text={() => link().text} />
            <Text class={ROLE.meta}>·</Text>
            <Text class={ROLE.meta}>{stateLine()}</Text>
          </View>
        }
      />
      <Lede>
        <Text class={ROLE.lede}>{lede()}</Text>
      </Lede>
      <ChargeRings rings={rings} threshold={() => config().lowThreshold} away={() => device()?.connected !== true} />

      <Section title={s("chargeFrom")}>
        <Facts
          rows={[
            [s("refreshInterval"), () => s("everySeconds", { n: config().intervalSeconds })],
            [s("keptIn"), () => chargeKeptIn(device() as Device)],
            [s("howTold"), () => connectionTold(device() as Device)],
            [s("address"), () => device()?.address ?? "", "mono"],
          ]}
        />
      </Section>

      <ActionRow note={silent() ? s("stillNothing") : s("diagnoseNote")}>
        <If when={silent()}>
          <ReadButton label={s("readAgain")} done={s("readDone")} />
        </If>
        <DiagnoseButton />
      </ActionRow>
    </View>
  );
}
