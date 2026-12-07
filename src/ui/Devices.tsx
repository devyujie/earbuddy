import { LayoutAnimation, signal, Text, token, type Accessor, View } from "nsh";
import { Button as Pressable } from "nsh/base";
import type { Device } from "earbuddy-native";
import { s, t } from "../lib/i18n";
import { page } from "../state/app";
import { chargeKeptIn, connectionTold, serviceName } from "../state/diagnostics";
import { motion } from "../state/appearance";
import { batteryText, linkOf, monitor, timeText } from "../state/monitor";
import { settings } from "../state/settings";
import { Facts, NameCell, Page, ROLE, Section, Status, TableHead, Tr } from "./kit";
import { CURVES } from "./material";

/**
 * The devices page: every device paired with this computer, as Windows
 * reports it, for when a reading needs explaining (a device that is away,
 * one that never reports a battery, a machine without Bluetooth). Under each
 * row lies how its connection and charge were told, opened from the row.
 */
export function Devices() {
  const snapshot = monitor.snapshot;
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => snapshot().scannedAt !== null;
  const total = () => snapshot().devices.length;
  return (
    <Page title={() => s("devices")} shown={() => page() === "devices"} state={<Text class={ROLE.meta}>{read() ? s("pairedCount", { n: total() }) : s("reading")}</Text>}>
      <Section title={s("pairedEarbuds")}>
        <If when={read() && !snapshot().bluetoothAvailable}>
          <Text class={ROLE.lede}>{s("noBluetooth")}</Text>
        </If>
        <If when={read() && snapshot().bluetoothAvailable && total() === 0}>
          <Text class="text-sm font-medium leading-5">{s("noDevices")}</Text>
          <Text class={`mt-1 ${ROLE.meta}`}>{s("noDevicesHint")}</Text>
        </If>
        <If when={total() > 0}>
          <TableHead head={[s("colDevice"), s("colState"), s("colCharge"), s("lastConnected")]} />
          <Each of={monitor.devices()} key={(device: Device) => device.id}>
            {(device) => <One device={device} />}
          </Each>
        </If>
      </Section>
    </Page>
  );
}

/** One device: its row, which opens under its last word how its connection and charge were told; open from the first for the one that is connected. */
function One(props: { device: Accessor<Device> }) {
  const device = props.device;
  const now = () => device();
  const config = settings;
  // The short words of a state: the column is as wide as the sidebar's card, where the same words go.
  const link = () => linkOf(now(), config().lowThreshold, true);
  const reading = (): string => {
    const one = now();
    if (one.batteries.length > 0) return s("readingKept", { where: chargeKeptIn(one), n: config().intervalSeconds });
    return s("ledeWaiting");
  };
  const services = () => now().services.map(serviceName).join(t("、", ", "));
  // Whether how it was read lies open under its row, as it does from the first for the one that is connected.
  const shown = signal(now().connected === true);
  const readDetail = () => `${now().name} · ${s("readDetail")}`;
  // As the reading opens and closes, the rows under it slide to make room or take it back.
  const open = () => {
    if (motion()) LayoutAnimation.easeInEaseOut();
    shown.update((on) => !on);
  };
  return (
    <View class="flex-col">
      <Tr
        cells={[
          <NameCell name={now().name} address={now().address} />,
          <Status tone={() => link().tone} text={() => link().text} />,
          <Text class={`text-sm leading-5 ${now().batteries.length > 0 ? "" : "text-muted-foreground"}`}>{now().connected === true ? (now().batteries.length > 0 ? batteryText(now()) : s("noReading")) : s("reportsWhenConnected")}</Text>,
          // The moment it last connected, and under it, at the width the name and its address take, the way into how it is read.
          <View class="flex-col items-end">
            <View class="h-5 items-end justify-center">
              <Text class={ROLE.meta}>{now().connected === true ? s("now") : timeText(now().lastConnected)}</Text>
            </View>
            <View class="h-[18px] items-end justify-center">
              <Pressable onPress={open} expanded={shown()} role="button" accessibilityLabel={readDetail()} class="active:opacity-70" style={{ cursor: "pointer" }}>
                <View class="flex-row items-center gap-1">
                  <Text class="text-xs leading-4 text-muted-foreground">{s("readDetail")}</Text>
                  <Chevron open={shown()} />
                </View>
              </Pressable>
            </View>
          </View>,
        ]}
      />
      <If when={shown()}>
        <View class="flex-col border-b border-border py-4 pl-4">
          <Facts
            rows={[
              [s("howTold"), () => connectionTold(now())],
              [s("keptIn"), () => chargeKeptIn(now())],
              [s("services"), () => (now().services.length > 0 ? services() : t("无", "none"))],
              [s("instance"), () => now().instanceId, "mono"],
              [s("thisReading"), reading],
            ]}
          />
        </View>
      </If>
    </View>
  );
}

/** A small chevron, turned as what it opens is open; it turns as it goes, where things move. */
function Chevron(props: { open: boolean }) {
  return (
    <View
      class="h-1.5 w-1.5"
      style={{
        borderRightWidth: 1.5,
        borderBottomWidth: 1.5,
        borderColor: token("muted-foreground"),
        rotate: props.open ? "45deg" : "-45deg",
        transitionProperty: "rotate",
        transitionDuration: motion() ? 240 : 0,
        transitionTimingFunction: CURVES.slide,
      }}
    />
  );
}
