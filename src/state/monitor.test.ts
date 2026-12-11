// `nsh test` runs this file in a headless runner: what the tray shows, decided
// from the readings and the settings.
import { expect, test } from "nsh/test";
import type { Battery, Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { batteryText, chargeText, levelOf, lines, linkOf, lowestOf, roleLabel, stateOf, trayColor, trayStatus } from "./monitor";
import { DEFAULT_SETTINGS, withSaved } from "./settings";

function device(overrides: Partial<Device>): Device {
  return {
    id: "AABBCCDDEEFF",
    name: "Buds",
    address: "AA:BB:CC:DD:EE:FF",
    transport: "classic",
    isAudio: true,
    connected: true,
    connectedBy: "sound",
    reportsBattery: true,
    batterySource: "handsFree",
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

function pair(): Device {
  const batteries: Battery[] = [
    { name: "Left", role: "left", level: 60 },
    { name: "Right", role: "right", level: 45 },
  ];
  return device({ batteries, lowest: 45 });
}

test("the tray shows what is connected and says its charge", () => {
  const keyboard = device({ id: "000000000001", name: "Keyboard", isAudio: false, connected: false, reportsBattery: false });
  // Their average, 60 and 45 as one charge: what stands for a pair since 2026-12-11 (the lowest of them was a setting until then).
  const shown = trayStatus([keyboard, pair()], DEFAULT_SETTINGS);
  expect(shown.state).toBe("level");
  expect(shown.level).toBe(53);
  expect(shown.device?.name).toBe("Buds");
  expect(trayStatus([], DEFAULT_SETTINGS).state).toBe("none");
  const away = trayStatus([keyboard], DEFAULT_SETTINGS);
  expect(away.state).toBe("away");
  expect(away.level).toBe(null);
  expect(trayStatus([device({ reportsBattery: false })], DEFAULT_SETTINGS).state).toBe("unknown");
});

test("before the first reading nothing is said to be missing", () => {
  // The taskbar keeps the first text of the icon as its name: the app's alone until there is a reading.
  expect(trayStatus([], DEFAULT_SETTINGS, false)).toEqual({ state: "waiting", level: null, device: null, tooltip: "" });
  expect(trayStatus([pair()], DEFAULT_SETTINGS, false).level).toBe(null);
});

test("the charge that stands for a device is the average of its batteries", () => {
  expect(levelOf(pair())).toBe(53);
  // The half rounds up: 60 and 61 are 61.
  const halves = device({ batteries: [{ name: null, role: "unnamed", level: 60 }, { name: null, role: "unnamed", level: 61 }] });
  expect(levelOf(halves)).toBe(61);
  expect(levelOf(device({}))).toBe(null);
});

test("nothing is left of the charging case, nor of the choice of the lowest: both saved by an earlier version", () => {
  expect(batteryText(pair())).toBe(`${s("left")} 60% · ${s("right")} 45%`);
  // What the tray follows, as the line beside a device's name says it: the average alone where there are two to average, else every charge.
  expect(chargeText(pair())).toBe(s("chargeAverage", { level: 53 }));
  // A battery the device calls neither side is read as its one charge.
  const alone = device({ batteries: [{ name: null, role: "unnamed", level: 80 }] });
  expect(roleLabel("unnamed", null)).toBe(s("battery"));
  expect(chargeText(alone)).toBe(`${s("battery")} 80%`);
  expect(levelOf(alone)).toBe(80);
  expect(lowestOf(alone)).toBe(80);
  expect(batteryText(alone)).toBe(`${s("battery")} 80%`);
  // The charge the tray follows is no setting since 2026-12-11: what was saved of it is dropped.
  expect("source" in withSaved({ source: "each" })).toBe(false);
});

test("a device that is connected and says no charge is green, on a dark taskbar or a light one", () => {
  const silent = trayStatus([device({ reportsBattery: false, batteries: [] })], DEFAULT_SETTINGS);
  expect(silent.state).toBe("unknown");
  expect(trayColor(silent, DEFAULT_SETTINGS, false)).toBe("#30d158");
  expect(trayColor(silent, DEFAULT_SETTINGS, true)).toBe("#1e9e3e");
  // Away, or waiting for the first reading, the icon keeps the taskbar's own color.
  const away = trayStatus([device({ connected: false, connectedBy: "nothing" })], DEFAULT_SETTINGS);
  expect(trayColor(away, DEFAULT_SETTINGS, false)).toBe("#f4f5f7");
  expect(trayColor(trayStatus([], DEFAULT_SETTINGS, false), DEFAULT_SETTINGS, true)).toBe("#1b1d22");
});

test("a charge that warns is red, on a dark taskbar or a light one", () => {
  const low = trayStatus([device({ batteries: [{ name: null, role: "left", level: 15 }], lowest: 15 })], DEFAULT_SETTINGS);
  // On a dark taskbar the red is lighter, to stand off it; on a light one deeper.
  expect(trayColor(low, DEFAULT_SETTINGS, false)).toBe("#ff6b6b");
  expect(trayColor(low, DEFAULT_SETTINGS, true)).toBe("#d92b2b");
  const fine = trayStatus([device({ batteries: [{ name: null, role: "left", level: 80 }], lowest: 80 })], DEFAULT_SETTINGS);
  expect(trayColor(fine, DEFAULT_SETTINGS, false)).toBe("#f4f5f7");
  expect(trayColor(fine, DEFAULT_SETTINGS, true)).toBe("#1b1d22");
});

test("the device the user chose is shown, connected or not", () => {
  const keyboard = device({ id: "000000000001", name: "Keyboard", isAudio: false, connected: false, reportsBattery: false });
  const shown = trayStatus([pair(), keyboard], { ...DEFAULT_SETTINGS, pinnedDevice: keyboard.id });
  expect(shown.device?.name).toBe("Keyboard");
  expect(shown.state).toBe("away");
});

test("a charge is ok, low, under the line, or not read", () => {
  const { bad, warn } = { bad: 20, warn: 30 };
  expect(lines(20)).toEqual({ bad, warn });
  // With the warning off the lines are 15 and 30: colored still, and nothing is sent.
  expect(lines(0)).toEqual({ bad: 15, warn: 30 });
  expect(stateOf(62, 20)).toBe("ok");
  expect(stateOf(30, 20)).toBe("warn");
  expect(stateOf(29, 20)).toBe("warn");
  expect(stateOf(20, 20)).toBe("bad");
  expect(stateOf(9, 0)).toBe("bad");
  expect(stateOf(22, 0)).toBe("warn");
  expect(stateOf(null, 20)).toBe("none");
});

test("a device's connection has a color and its word", () => {
  expect(linkOf(null, 20)).toEqual({ tone: "none", text: s("noLink") });
  const away = device({ connected: false, connectedBy: "nothing" });
  expect(linkOf(away, 20).tone).toBe("none");
  expect(linkOf(device({}), 20).tone).toBe("warn");
  expect(linkOf(device({}), 20, true).text).toBe(s("waitingShort"));
  // One part under the line is red; one part low is amber; the rest green.
  const low = device({ batteries: [{ name: null, role: "left", level: 60 }, { name: null, role: "right", level: 15 }] });
  expect(linkOf(low, 20).tone).toBe("bad");
  expect(linkOf(low, 20, true).text).toBe(s("belowLine"));
  const almost = device({ batteries: [{ name: null, role: "left", level: 60 }, { name: null, role: "right", level: 25 }] });
  expect(linkOf(almost, 20)).toEqual({ tone: "warn", text: s("linkWarn") });
  expect(linkOf(pair(), 20)).toEqual({ tone: "ok", text: s("connected") });
});
