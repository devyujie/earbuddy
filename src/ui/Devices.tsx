import { Scroll, signal, token, type Accessor, type JSX } from "nsh";
import { Button as Pressable } from "nsh/base";
import type { Device } from "earbuddy-native";
import { s, t } from "../lib/i18n";
import { chargeKeptIn, connectionTold, serviceName } from "../state/diagnostics";
import { motion } from "../state/appearance";
import { batteryText, linkOf, monitor, timeText } from "../state/monitor";
import { settings } from "../state/settings";
import { DiagnoseButton } from "./actions";
import { ActionRow, Facts, Lede, NameCell, PageHead, ROLE, Section, Status, TableHead, Text, Tr, View } from "./kit";
import { CURVES } from "./material";

/**
 * The devices page: every device paired with this computer, as Windows
 * reports it: for when a reading needs explaining (a device that is away,
 * one that never reports a battery, a machine without Bluetooth), and the
 * report to copy for one that stays unexplained.
 */
export function Devices() {
  const snapshot = monitor.snapshot;
  // Until the first reading arrives, there is no saying that nothing is paired.
  const read = () => snapshot().scannedAt !== null;
  const total = () => snapshot().devices.length;
  return (
    <Scroll class="min-h-0 flex-1" contentClass="flex-col px-8 py-6">
      <PageHead title={() => s("devices")} state={<Text class={ROLE.meta}>{read() ? s("pairedCount", { n: total() }) : s("reading")}</Text>} />
      <Lede>
        <Text class={ROLE.lede}>{s("devicesLede")}</Text>
      </Lede>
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
    </Scroll>
  );
}

/** One device: its row, and under it how its connection and charge were told, opened for the one that is connected. */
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
  return (
    <View class="flex-col">
      <Tr
        cells={[
          <NameCell name={now().name} address={now().address} />,
          <Status tone={() => link().tone} text={() => link().text} />,
          <Text class={`text-sm leading-5 ${now().batteries.length > 0 ? "" : "text-muted-foreground"}`}>{now().connected === true ? (now().batteries.length > 0 ? batteryText(now()) : s("noReading")) : s("reportsWhenConnected")}</Text>,
          <Text class={ROLE.meta}>{now().connected === true ? s("now") : timeText(now().lastConnected)}</Text>,
        ]}
      />
      <Details title={s("readDetail", { name: now().name })} open={now().connected === true}>
        <Facts
          rows={[
            [s("howTold"), () => connectionTold(now())],
            [s("keptIn"), () => chargeKeptIn(now())],
            [s("services"), () => (now().services.length > 0 ? services() : t("无", "none"))],
            [s("instance"), () => now().instanceId, "mono"],
            [s("thisReading"), reading],
          ]}
        />
        <ActionRow flush note={s("diagnoseDetailNote")}>
          <DiagnoseButton />
        </ActionRow>
      </Details>
    </View>
  );
}

/** A part that opens and closes: its title as a press, a small chevron that turns as it does. */
function Details(props: { title: string; open: boolean; children?: JSX.Element }) {
  const shown = signal(props.open);
  const moving = motion();
  return (
    <View class="flex-col border-b border-border pb-4">
      <Pressable onPress={() => shown.update((on) => !on)} expanded={shown()} role="button" accessibilityLabel={props.title} class="h-9 flex-row items-center gap-2" style={{ cursor: "pointer" }}>
        <View
          class="h-1.5 w-1.5"
          style={{
            borderRightWidth: 1.5,
            borderBottomWidth: 1.5,
            borderColor: token("foreground"),
            rotate: shown() ? "45deg" : "-45deg",
            transitionProperty: "rotate",
            transitionDuration: moving ? 300 : 0,
            transitionTimingFunction: CURVES.slide,
          }}
        />
        <Text class="text-sm font-medium leading-5">{props.title}</Text>
      </Pressable>
      <If when={shown()}>
        <View class="flex-col gap-4 pl-4 pt-2">{props.children}</View>
      </If>
    </View>
  );
}
