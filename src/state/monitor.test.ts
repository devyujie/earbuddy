// `nsh test` runs this file in a headless runner: what the tray shows, decided
// from the readings and the settings.
import { expect, test } from "nsh/test";
import type { Battery, Device } from "earbuddy-native";
import { s } from "../lib/i18n";
import { batteryText, chargeText, levelOf, lines, linkOf, lowestOf, roleLabel, sourcesOf, stateOf, trayColor, trayStatus } from "./monitor";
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
  // The lowest of the two, where that is what is followed; their average is what the app starts with.
  const lowest = { ...DEFAULT_SETTINGS, source: "each" as const };
  const shown = trayStatus([keyboard, pair()], lowest);
  expect(shown.state).toBe("level");
  expect(shown.level).toBe(45);
  expect(shown.device?.name).toBe("Buds");
  expect(DEFAULT_SETTINGS.source).toBe("average");
  expect(trayStatus([pair()], DEFAULT_SETTINGS).level).toBe(53);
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

test("the tray shows the lowest of the earbuds' charges, or their average, as the setting says", () => {
  // Each earbud's own stands as the lower of them; the average is of the two.
  expect(levelOf(pair(), "each")).toBe(45);
  expect(levelOf(pair(), "average")).toBe(53);
  expect(levelOf(device({}), "each")).toBe(null);
  expect(levelOf(device({}), "average")).toBe(null);
  // The choice that makes a difference: for a device reporting two, both; for one connected and reporting a single charge, the average alone; for one away, or none, both.
  expect(sourcesOf(pair())).toEqual(["each", "average"]);
  expect(sourcesOf(device({ batteries: [{ name: null, role: "unnamed", level: 40 }], lowest: 40 }))).toEqual(["average"]);
  expect(sourcesOf(device({ connected: false, connectedBy: "nothing", batteries: [], reportsBattery: false }))).toEqual(["each", "average"]);
  expect(sourcesOf(null)).toEqual(["each", "average"]);
});

test("nothing is left of the charging case: a choice of it, saved by an earlier version, shows each earbud's own now", () => {
  expect(withSaved({ source: "case" }).source).toBe("each");
  expect(batteryText(pair())).toBe(`${s("left")} 60% · ${s("right")} 45%`);
  // What the tray follows, as the line beside a device's name says it: every charge, or the average alone where that is what follows.
  expect(chargeText(pair(), "each")).toBe(`${s("left")} 60% · ${s("right")} 45%`);
  expect(chargeText(pair(), "average")).toBe(s("chargeAverage", { level: 53 }));
  // A battery the device calls neither side is read as its one charge, whatever side is asked for.
  const alone = device({ batteries: [{ name: null, role: "unnamed", level: 80 }] });
  expect(roleLabel("unnamed", null)).toBe(s("battery"));
  expect(levelOf(alone, "each")).toBe(80);
  expect(levelOf(alone, "average")).toBe(80);
  expect(lowestOf(alone)).toBe(80);
  expect(batteryText(alone)).toBe(`${s("battery")} 80%`);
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
