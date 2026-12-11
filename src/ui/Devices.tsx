import { signal, Text, type Accessor, View } from "nsh";
import { Button as Pressable } from "nsh/base";
import type { Device } from "earbuddy-native";
import { listJoin, noneOf } from "../state/diagnostics";
import { s } from "../lib/i18n";
import { page } from "../state/app";
import { chargeKeptIn, connectionTold, serviceName } from "../state/diagnostics";
import { batteryText, linkOf, monitor } from "../state/monitor";
import { momentText } from "../lib/moment";
import { settings } from "../state/settings";
import { Card, Facts, NameCell, Page, ROLE, Section, Status, TableHead, Tr } from "./kit";

/**
 * The devices page: every device paired with this computer, as Windows
 * reports it, for when a reading needs explaining (a device that is away,
 * one that never reports a battery, a machine without Bluetooth). A row's
 * "Details" opens a dialog with all that was read of the device. With
 * nothing paired, the page is one line in its middle that says so (until
 * 2026-12-11 a second line stood under it, and the title counted "0").
 */

/** The device whose details are shown, by its id; `null` with no dialog. */
const opened = signal<string | null>(null);

export function Devices() {
  const snapshot = monitor.snapshot;
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => snapshot().scannedAt !== null;
  const total = () => snapshot().devices.length;
  const detail = () => monitor.devices().find((device) => device.id === opened()) ?? null;
  // Beside the title: how many are paired. Until the first reading arrives, that they are being read. With nothing paired there is no count: there is no list to count for.
  const count = (
    <If when={!read() || total() > 0}>
      <Text class={ROLE.meta}>{read() ? s("pairedCount", { n: total() }) : s("reading")}</Text>
    </If>
  );
  // Nothing paired: one line in the middle of the page, and nothing else on the page to explain it. A computer without Bluetooth is told so in the same place. The line stands over the page rather than in its scroll: the scroll is as tall as what it is given, so in it the line would stand just under the title.
  const empty = (
    <If when={read() && total() === 0}>
      <View testID="devices-empty" class="pointer-events-none absolute bottom-0 left-0 right-0 top-0 flex-col items-center justify-center px-8">
        <If when={!snapshot().bluetoothAvailable}>
          <Text class={`${ROLE.lede} text-center`}>{s("noBluetooth")}</Text>
        </If>
        <If when={snapshot().bluetoothAvailable}>
          <Text class={`${ROLE.lede} text-center`}>{s("noConnectedDevices")}</Text>
        </If>
      </View>
    </If>
  );
  return (
    <View class="min-h-0 flex-1 flex-col">
      <Page title={() => s("devices")} shown={() => page() === "devices"} state={count}>
        <If when={total() > 0}>
          <Section title={s("pairedEarbuds")} first>
            <TableHead head={[s("colDevice"), s("colState"), s("colCharge"), s("lastConnected")]} />
            <Each of={monitor.devices()} key={(device: Device) => device.id}>
              {(device) => <One device={device} />}
            </Each>
          </Section>
        </If>
        <Details device={detail} />
      </Page>
      {empty}
    </View>
  );
}

/** One device: its row, and under the moment it last connected the way into a dialog with all that was read of it. */
function One(props: { device: Accessor<Device> }) {
  const now = props.device;
  const config = settings;
  // The short words of a state: the column is as wide as the sidebar's card, where the same words go.
  const link = () => linkOf(now(), config().lowThreshold, true);
  return (
    <Tr
      cells={[
        <NameCell name={now().name} address={now().address} />,
        <Status tone={() => link().tone} text={() => link().text} />,
        <Text class={`text-sm leading-5 ${now().batteries.length > 0 ? "" : "text-muted-foreground"}`}>{now().connected === true ? (now().batteries.length > 0 ? batteryText(now()) : s("noReading")) : s("reportsWhenConnected")}</Text>,
        // The moment it last connected, and under it, at the width the name and its address take, the way into what was read of it.
        <View class="flex-col items-end">
          <View class="h-5 items-end justify-center">
            <Text class={ROLE.meta}>{now().connected === true ? s("now") : momentText(now().lastConnected)}</Text>
          </View>
          <View class="h-[18px] items-end justify-center">
            <Pressable onPress={() => opened.set(now().id)} role="button" accessibilityLabel={`${now().name} · ${s("details")}`} testID="device-details-open" class="active:opacity-70" style={{ cursor: "pointer" }}>
              <Text class="text-xs leading-4 text-muted-foreground">{s("details")}</Text>
            </Pressable>
          </View>
        </View>,
      ]}
    />
  );
}

/** A device's details in a dialog: everything that was read of it, each read as it is drawn, so that it follows a change while the dialog is open. Nothing stands where no device is the one asked for (it was unpaired). */
function Details(props: { device: Accessor<Device | null> }) {
  const at = props.device;
  const config = settings;
  const there = () => at() !== null;
  const link = () => linkOf(at(), config().lowThreshold);
  const services = () => {
    const one = at();
    return one === null || one.services.length === 0 ? noneOf() : one.services.map(serviceName).join(listJoin());
  };
  const reading = (): string => {
    const one = at();
    if (one === null) return "";
    if (one.batteries.length > 0) return s("readingKept", { where: chargeKeptIn(one), n: config().intervalSeconds });
    return s("ledeWaiting");
  };
  return (
    <Card id="device-details" shown={there} hide={() => opened.set(null)} title={() => at()?.name ?? ""} label={s("deviceDetails")}>
      <If when={there()}>
        <View class="mt-1 w-full">
          <Facts
            rows={[
              [s("colState"), () => link().text],
              [s("colCharge"), () => (at()?.connected === true ? batteryText(at()!) : s("reportsWhenConnected"))],
              [s("lastConnected"), () => (at()?.connected === true ? s("now") : momentText(at()?.lastConnected))],
              [s("address"), () => at()?.address ?? "", "mono"],
              [s("howTold"), () => (at() === null ? "" : connectionTold(at()!))],
              [s("keptIn"), () => (at() === null ? "" : chargeKeptIn(at()!))],
              [s("services"), services],
              [s("instance"), () => at()?.instanceId ?? "", "mono"],
              [s("thisReading"), reading],
            ]}
          />
        </View>
      </If>
    </Card>
  );
}
