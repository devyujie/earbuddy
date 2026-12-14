import { Text, type Accessor, View } from "nsh";
import type { Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { page } from "../state/app";
import { batteryText, linkOf, monitor } from "../state/monitor";
import { momentText } from "../lib/moment";
import { settings } from "../state/settings";
import { NameCell, Page, ROLE, Section, Status, TableHead, Tr } from "./kit";

/**
 * The devices page: every device paired with this computer, as Windows
 * reports it, for when a reading needs explaining (a device that is away,
 * one that never reports a battery, a machine without Bluetooth). With
 * nothing paired, the page is one line in its middle that says so (until
 * 2026-12-11 a second line stood under it, and the title counted "0").
 * Until 2026-12-14 each row had a way into a dialog with all that was read
 * of the device; the owner had it gone. What is read is still in the report
 * of the Settings page.
 */

export function Devices() {
  const snapshot = monitor.snapshot;
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => snapshot().scannedAt !== null;
  const total = () => snapshot().devices.length;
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
      </Page>
      {empty}
    </View>
  );
}

/** One device: its row, which says the state it is in, its charge, and when it last connected. */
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
        // Where the earbuds are away a stroke stands for the charge. (Until 2026-12-14 a sentence said that the charge would show once they were connected and reported one; the owner had it be a stroke, that the date beside should have its room.)
        <Text testID="device-charge" class={`text-sm leading-5 ${now().connected === true && now().batteries.length > 0 ? "" : "text-muted-foreground"}`}>
          {now().connected === true ? (now().batteries.length > 0 ? batteryText(now()) : s("noReading")) : "-"}
        </Text>,
        // The moment it last connected, never on two lines: its column is as wide as the longest moment the page writes (`COLUMNS`), and one longer still would be cut with an ellipsis rather than wrapped. (Until 2026-12-14 the column was 136 points, and in English and Korean a date of another year with its time went on to a second line.)
        <Text testID="device-last-connected" class={`${ROLE.meta} truncate`}>
          {now().connected === true ? s("now") : momentText(now().lastConnected)}
        </Text>,
      ]}
    />
  );
}
