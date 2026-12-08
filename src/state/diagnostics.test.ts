// `nsh test` runs this file in a headless runner: what the app says of a
// device whose charge does not show, and the report it can copy.
import { expect, test } from "nsh/test";
import type { Battery, Device } from "earbuddy-native";
import { connectionTold, explain, report } from "./diagnostics";

function device(overrides: Partial<Device>): Device {
  return {
    id: "AABBCCDDEEFF",
    name: "Buds",
    address: "AA:BB:CC:DD:EE:FF",
    transport: "classic",
    isAudio: true,
    connected: true,
    connectedBy: "sound",
    reportsBattery: false,
    batterySource: "none",
    batteries: [],
    lowest: null,
    lastConnected: null,
    classOfDevice: 0x240404,
    instanceId: "BTHENUM\\DEV_AABBCCDDEEFF",
    services: ["audio", "hands-free"],
    report: [],
    ...overrides,
  };
}

const charge: Battery[] = [{ name: null, role: "left", level: 60 }];

test("a connected device without a charge says so, and what told of the connection", () => {
  const silent = explain(device({ connectedBy: "sound" }));
  expect(silent).toContain(connectionTold(device({ connectedBy: "sound" })));
  expect(silent).not.toBe(explain(device({ connectedBy: "container" })));
  // Away, or with a charge: other words.
  expect(explain(device({ connected: false, connectedBy: "nothing" }))).not.toContain(connectionTold(device({})));
  expect(explain(device({ batteries: charge, reportsBattery: true }))).not.toContain(connectionTold(device({})));
});

test("the report says of what Windows it is, and reads each device in full", async () => {
  const text = await report();
  expect(text).toContain("EarBuddy report · Windows ");
  // The devices it counts are read in full. A machine with none of them (a build
  // server, a virtual machine) counts zero, and has none to read.
  const lines = text.split("\n");
  const counted = Number(lines.find((line) => line.startsWith("devices: "))?.slice("devices: ".length));
  const read = lines.filter((line) => line.startsWith("properties of ")).length;
  expect(counted > 0).toBe(read > 0);
});
