// `nsh test` runs this file in a headless runner: what the tray shows, decided
// from the readings and the settings.
import { expect, test } from "nsh/test";
import type { Battery, Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { batteryText, caseOf, clockText, earbuds, levelOf, lines, linkOf, lowestOf, roleLabel, stateOf, timeText, trayColor, trayStatus } from "./monitor";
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
    { name: "Case", role: "case", level: 100 },
  ];
  return device({ batteries, lowest: 45 });
}

test("the tray shows what is connected and says its charge", () => {
  const keyboard = device({ id: "000000000001", name: "Keyboard", isAudio: false, connected: false, reportsBattery: false });
  const shown = trayStatus([keyboard, pair()], DEFAULT_SETTINGS);
  expect(shown.state).toBe("level");
  expect(shown.level).toBe(45);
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

test("which battery it shows follows the setting", () => {
  expect(levelOf(pair(), "lowest")).toBe(45);
  expect(levelOf(pair(), "left")).toBe(60);
  expect(levelOf(pair(), "right")).toBe(45);
  expect(levelOf(pair(), "average")).toBe(53);
  expect(levelOf(device({}), "lowest")).toBe(null);
});

test("the charging case's charge shows where the device tells of it", () => {
  // Beside the earbuds' in a text, among the lowest, and as a charge of its own in the tray.
  expect(batteryText(pair())).toBe(`${s("left")} 60% · ${s("right")} 45% · ${s("case")} 100%`);
  expect(roleLabel("case", "Charging Case")).toBe(s("case"));
  expect(caseOf(pair())?.level).toBe(100);
  expect(levelOf(pair(), "case")).toBe(100);
  const lowCase = device({ batteries: [{ name: null, role: "case", level: 10 }, { name: null, role: "left", level: 80 }, { name: null, role: "right", level: 70 }], lowest: 10 });
  expect(lowestOf(lowCase)).toBe(10);
  expect(levelOf(lowCase, "lowest")).toBe(10);
  expect(linkOf(lowCase, 20).tone).toBe("bad");
  // The earbuds are still read among themselves: a side, and their average.
  expect(earbuds(lowCase).length).toBe(2);
  expect(levelOf(lowCase, "left")).toBe(80);
  expect(levelOf(lowCase, "average")).toBe(75);
  // Where no case is told of, nothing stands in for one.
  const noCase = device({ batteries: [{ name: null, role: "left", level: 80 }] });
  expect(caseOf(noCase)).toBe(null);
  expect(levelOf(noCase, "case")).toBe(null);
  expect(lowestOf(noCase)).toBe(80);
  expect(batteryText(noCase)).toBe(`${s("left")} 80%`);
  // Asked for a case that is not told of, the tray has no reading and says what it does have.
  const asked = trayStatus([noCase], { ...DEFAULT_SETTINGS, source: "case" });
  expect(asked.state).toBe("unknown");
  expect(asked.level).toBe(null);
  expect(asked.tooltip).toBe(`Buds · ${s("left")} 80%`);
  expect(trayStatus([pair()], { ...DEFAULT_SETTINGS, source: "case" }).level).toBe(100);
  // A choice of the case, saved by an earlier version, is kept.
  expect(withSaved({ source: "case" }).source).toBe("case");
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

test("a moment reads as month, day and time; no moment is no date", () => {
  expect(timeText(new Date(2026, 11, 4, 9, 5).getTime() / 1000)).toBe("12-04 09:05");
  expect(timeText(null)).not.toMatch(/^\d\d-\d\d/);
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

test("a moment reads as hours and minutes; no moment is a blank", () => {
  expect(clockText(new Date(2026, 11, 4, 9, 5).getTime() / 1000)).toBe("09:05");
  expect(clockText(null)).toBe("--:--");
});
