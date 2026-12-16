// `nsh test` runs this file in a headless runner it builds with the crate:
// the app opens on its home page, its settings page names the tray's looks
// and the appearance, its about page says what it is and holds the update,
// what is chosen is kept, and an update shows where it stands.
import { expect, open, test } from "nsh/test";
import { appInfo } from "nsh";
import { UPDATES } from "./src/lib/features";
import { LICENCES } from "./src/lib/credits";
import { REPO } from "./src/lib/repo";
import type { Device, Loudness, Snapshot } from "earbuddy-native";

// As the app is: a desktop's, as wide as its window, on Windows.
const DESKTOP = { width: 1040, height: 720, platform: "windows" } as const;

/** The version the app is, as its settings page says of it: the one in `nsh.json`, whatever it is by now. */
const VERSION = appInfo().version ?? "";

/** A newer version, as the runtime's check reports one that can be installed from here. */
const NEWER = { version: "1.2.0", url: "https://example.invalid/EarBuddy-1.2.0-windows-x86_64.zip", canInstall: true, shell: false, notes: null };

/** What the runtime's updater was asked for, in order. */
let asked: string[] = [];

/** The settings the app starts with, over what a test names. */
// With the window shown at start unless a test says otherwise: the tests look at it, while the app starts in the tray.
const saved = (over: Record<string, unknown>): Record<string, string> => ({ "earbuddy.settings.v1": JSON.stringify({ showOnStart: true, ...over }) });

/** Stands in the runtime's updater: what the last check found, a download over at once, and a word when what came is unpacked or restarted into; the restart itself is the runtime's, so it is not seen here. */
const feed =
  (checkForUpdate: () => unknown): Record<string, Record<string, () => unknown>> =>
  ({
    "nsh/updater": {
      checkForUpdate,
      // No newer package of the code: an app update is what this feed speaks of.
      checkForPackage: () => null,
      downloadUpdate: () => "downloaded",
      installOnQuit: () => {
        asked.push("waits for the end");
        return true;
      },
    },
  });

/** Stands in the runtime's updater for a newer package of the code alone: no newer app, a package found and downloaded at once, and a word at the restart into it. */
const packageFeed: Record<string, Record<string, () => unknown>> = {
  "nsh/updater": {
    checkForUpdate: () => null,
    checkForPackage: () => ({ version: "1.2.0", build: 8 }),
    downloadPackage: () => "downloaded",
    restartToPackage: () => void asked.push("restarts into the package"),
  },
};

/** Resolves once `kept` holds: the app goes on with what it started between a step and the next. */
async function until(kept: () => boolean): Promise<void> {
  for (let tries = 0; tries < 400 && !kept(); tries++) await new Promise((resolve) => setTimeout(resolve, 20));
  expect(kept()).toBe(true);
}

test("opens, and its settings name what the tray can show", async () => {
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}) });
  const chinese = app.texts().includes("首页");
  const word = (zh: string, en: string) => (chinese ? zh : en);
  const kept = () => JSON.parse(app.storage()["earbuddy.settings.v1"] ?? "{}");
  // A press returns before the setting is written, so what was kept is waited for.
  const until = async (kept: () => boolean) => {
    for (let tries = 0; tries < 100 && !kept(); tries++) await new Promise((resolve) => setTimeout(resolve, 20));
    expect(kept()).toBe(true);
  };
  expect(app.texts()).toContain(word("首页", "Home"));

  await app.press(word("设置", "Settings"));
  expect(app.texts()).toContain(word("信号塔", "Signal"));
  expect(app.texts()).toContain(word("百分比", "Percent"));

  // What is chosen is kept, for the tray to read it the next time the app starts…
  await app.press(word("电量条", "Bar"));
  await until(() => kept().trayMode === "bar");

  // …as is the appearance, and the page's last row copies the diagnostics. The settings page is settings alone: where the project lives is said on the about page.
  await app.scroll(word("信号塔", "Signal"), 800);
  await app.press(word("深色", "Dark"));
  await until(() => kept().appearance === "dark");
  expect(app.texts()).toContain(word("复制诊断信息", "Copy diagnostics"));
  expect(app.texts()).not.toContain(word("GitHub 仓库", "GitHub repository"));

  // …as is the language: the page and the sidebar with it read in what was chosen, and back again.
  await app.press(chinese ? "English" : "简体中文");
  await until(() => kept().language === (chinese ? "en" : "zh"));
  expect(app.texts()).toContain(chinese ? "Settings" : "设置");
  expect(app.texts()).toContain(chinese ? "Devices" : "设备");
  await app.press(chinese ? "简体中文" : "English");
  await until(() => kept().language === (chinese ? "zh" : "en"));
  expect(app.texts()).toContain(word("设置", "Settings"));

  // …as is what the close button does.
  await app.press(word("退出", "Quit"));
  await until(() => kept().closeAction === "quit");

  // …as are the defaults, once the asking is agreed to. Cancelled first, which changes nothing.
  await app.press("id:reset");
  await app.waitUntil(() => app.shows("id:reset-confirm"), { timeout: 3000 });
  expect(app.texts()).toContain(word("恢复默认设置？", "Reset to defaults?"));
  await app.press("id:reset-cancel");
  await until(() => !app.texts().includes(word("恢复默认设置？", "Reset to defaults?")));
  expect(kept().trayMode).toBe("bar");
  await app.press("id:reset");
  await app.press("id:reset-confirm");
  await until(() => kept().trayMode === "percent");
  expect(kept().appearance).toBe("system");
  expect(kept().language).toBe("system");
  expect(kept().closeAction).toBe("hide");
  // From the tray alone: the window is not the app's to open at its start.
  expect(kept().showOnStart).toBe(false);
  // What a device's charge is, the average of its batteries, is no setting since 2026-12-11: nothing of it is kept.
  expect("source" in kept()).toBe(false);
});

test("the about page says what the app is, in the middle of the page, and holds the way to its code and its licences; the licences' close button puts them away", async () => {
  // Where the way to the code would open is stood in for: the browser is not the test's to open.
  const opened: string[] = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}), modules: { nsh: { openUrl: async (url: string) => void opened.push(url) } } });
  const word = (zh: string, en: string) => (app.texts().includes("Home") ? en : zh);
  await app.press(word("关于", "About"));
  await app.waitUntil(() => app.layout("id:about-version") !== null, { timeout: 3000 });
  // The app's name, the one line said of it (in the language shown; the line each README opens with), and its version; and all of it in the middle of the page.
  expect(app.texts()).toContain("EarBuddy");
  expect(app.texts()).toContain(word("耳机电量，看一眼就知道", "Your earbuds' battery, at a glance."));
  expect(app.texts()).toContain(word(`当前版本 ${VERSION}`, `Version ${VERSION}`));
  const pill = app.layout("id:about-version")!;
  const pageShown = app.layout("id:page-about")!;
  expect(Math.abs(pill.x + pill.width / 2 - (pageShown.x + pageShown.width / 2))).toBeLessThan(1);
  // In the middle up and down too (since 2026-12-11): the middle of what the page holds is the middle of the room under its title, down to the scroll's own padding (24) at the foot.
  const held = app.layout("id:about")!;
  const title = app.layout("id:page-about >> text:" + word("关于", "About"))!;
  const under = title.y + title.height + 16;
  expect(Math.abs(held.y + held.height / 2 - (under + pageShown.y + pageShown.height - 24) / 2)).toBeLessThan(1);
  // And there is room under it: the page is taller than what it holds.
  expect(held.y + held.height).toBeLessThan(pageShown.y + pageShown.height - 23);
  // The way to the code opens the repository.
  await app.press(word("GitHub 仓库", "GitHub repository"));
  await until(() => opened.length === 1);
  expect(opened).toEqual([REPO]);

  // What the app carries: its code, the interface's icons, Noun Project's earbud with who made it, and the tray's digits.
  await app.press(word("开源许可", "Open-source licences"));
  expect(app.texts()).toContain("EarBuddy");
  expect(app.texts()).toContain("Lucide");
  expect(app.texts()).toContain("Jerry Cannary");
  expect(app.texts()).not.toContain("Abbidzart");
  expect(app.texts()).toContain("Tabler Icons");
  expect(app.texts().filter((text) => text === "Noun Project").length).toBe(1);
  expect(app.texts().filter((text) => text === "CC BY 3.0").length).toBe(1);
  // The app's own code, Tabler's digits and the toast's sound.
  expect(app.texts().filter((text) => text === "MIT").length).toBe(3);
  // What the app is made with: the framework, the language and the installer's maker, as the about page's thanks name them since 2026-12-11.
  expect(app.texts()).toContain("Native Shell");
  expect(app.texts().filter((text) => text === "Apache-2.0").length).toBe(1);
  expect(app.texts()).toContain("Rust");
  expect(app.texts()).toContain("MIT or Apache-2.0");
  expect(app.texts()).toContain("Inno Setup");
  expect(app.texts().filter((text) => text === "Inno Setup License").length).toBe(1);
  // Under every name, one sentence of what it is used for, in the language of the interface: eight entries, eight sentences.
  const uses = app.texts().filter((text) => /[.。]$/.test(text) && text.length < 80 && LICENCES.some((item) => Object.values(item.use).includes(text)));
  expect(uses.length).toBe(LICENCES.length);

  await app.press("id:licences-close");
  await app.waitUntil(() => !app.texts().includes("Lucide"), { timeout: 1000 });

  // None of it is on the settings page any more, where it all stood at the foot until 2026-12-10. A page gone away from is kept, out of sight, with all its words: so it is in the settings page alone that they are looked for.
  await app.press(word("设置", "Settings"));
  await app.waitUntil(() => app.shows("id:settings-search"), { timeout: 3000 });
  const onSettings = (what: string): boolean => app.shows(`id:page-settings >> ${what}`);
  expect(onSettings("text:" + word("GitHub 仓库", "GitHub repository"))).toBe(false);
  expect(onSettings("text:" + word("开源许可", "Open-source licences"))).toBe(false);
  expect(onSettings("text:" + word(`当前版本 ${VERSION}`, `Version ${VERSION}`))).toBe(false);
  expect(onSettings("id:update-action")).toBe(false);
  expect(app.shows("id:page-about >> id:update-action")).toBe(true);
});

test("the search at the top of the settings finds a setting and takes the page to its row; a page come back to is at its top again", async () => {
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}) });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  await app.press(word("设置", "Settings"));
  // The reset button is a long way down the page, out of the window while the page stands at its top.
  const before = app.layout("id:reset");
  expect(before !== null && (before.y >= 720 || before.clipped)).toBe(true);

  await app.press("id:settings-search");
  await app.type("id:settings-search-dialog", word("恢复默认设置", "Reset to defaults"));
  // Return chooses the setting found first.
  await app.submit("id:settings-search-dialog");
  await app.waitUntil(() => !app.shows("id:settings-search-dialog"), { timeout: 4000 });
  // The page is still the one shown, and the row is in the window.
  expect(app.viewStyle("id:page-settings")?.opacity).toBe(1);
  await app.waitUntil(() => {
    const after = app.layout("id:reset");
    return after !== null && !after.clipped && after.y >= 0 && after.y < 720;
  }, { timeout: 4000 });

  // Gone away from and come back to, the page stands at its top again: where the row was when the page was first shown. (The page kept the place it was left at until 2026-12-10.)
  await app.press(word("首页", "Home"));
  await app.press(word("设置", "Settings"));
  await app.waitUntil(() => {
    const again = app.layout("id:reset");
    return again !== null && before !== null && again.y === before.y;
  }, { timeout: 4000 });
});

test("the window's three show the pointer: the close one red, the others washed", async () => {
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}) });
  const color = (id: string) => app.viewStyle(id)?.backgroundColor;
  const red = "#c42b1cff";
  expect(color("id:caption-close")).not.toBe(red);
  await app.hover("id:caption-close");
  expect(color("id:caption-close")).toBe(red);
  await app.hover("id:caption-minimize");
  // The minimize one takes its wash, and the close one is back to nothing.
  expect(color("id:caption-minimize")).not.toBe(undefined);
  expect(color("id:caption-close")).not.toBe(red);
});

(UPDATES ? test : test.skip)("an update found at the start stands in the sidebar above what the tray follows, and restarts the app when asked", async () => {
  asked = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}), modules: feed(() => NEWER) });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  // Until the download is over nothing is shown: the look at the start does not show itself.
  await app.waitUntil(() => app.texts().includes(word("重新启动", "Restart")), { timeout: 9000 });
  expect(app.texts()).toContain(word("新版本 1.2.0 已下载", "Version 1.2.0 is downloaded"));

  // In the sidebar, above the device.
  const card = app.layout("id:update-card");
  const device = app.layout("id:device-card");
  expect(card?.x).toBe(device?.x);
  expect(card?.y).toBeLessThan(device?.y ?? 0);
  // With the window open the app is not restarted on its own.
  expect(asked).toEqual(["waits for the end"]);

  // The about page holds the version and the restart; what came of the look is in the sidebar, not under the button.
  await app.press(word("关于", "About"));
  await app.waitUntil(() => app.shows("id:update-action"), { timeout: 3000 });
  expect(app.texts()).toContain(word(`当前版本 ${VERSION}`, `Version ${VERSION}`));
  await app.press("id:update-action");
  // What was unpacked when it was found is put in place by the end of the run, so nothing is asked of the updater again; the restart leaves the window as it stood for the run that follows (the restart itself is the runtime's, which a headless run does not take).
  await until(() => app.storage()["earbuddy.updateWindow.v1"] === "shown");
  expect(asked).toEqual(["waits for the end"]);
});

(UPDATES ? test : test.skip)("the setting of the check at the start is kept", async () => {
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }) });
  const shows = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  const kept = () => JSON.parse(app.storage()["earbuddy.settings.v1"]).checkUpdates;
  await app.press(shows("设置", "Settings"));
  await app.scroll(shows("启动时检查更新", "Check for updates at startup"), 2000);
  // Off when the app started; on, then off again.
  await app.press("label:" + shows("启动时检查更新", "Check for updates at startup"));
  await until(() => kept() === true);
  await app.press("label:" + shows("启动时检查更新", "Check for updates at startup"));
  await until(() => kept() === false);
  expect(app.texts()).toContain(shows("启动时检查更新", "Check for updates at startup"));
});

(UPDATES ? test : test.skip)("a check from the about page says what it found, and the one that failed can be made again", async () => {
  let finds: () => unknown = async () => null;
  const app = await open("./App.tsx", {
    ...DESKTOP,
    storage: saved({ checkUpdates: false }),
    modules: feed(() => finds()),
  });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  const onScreen = (zh: string, en: string) => until(() => app.texts().includes(word(zh, en)));
  await app.press(word("关于", "About"));
  await app.waitUntil(() => app.shows("id:update-action"), { timeout: 3000 });

  // Nothing is said until asked for; then the good news comes as a toast, and stays out of the sidebar.
  expect(app.texts()).not.toContain(word("已是最新版本。", "This is the newest version."));
  await app.press("id:update-action");
  await onScreen("已是最新版本。", "This is the newest version.");
  expect(app.shows("id:update-card")).toBe(false);

  // A check that does not go through can be made again: said in the sidebar, and the button is the retry.
  finds = () => {
    throw new Error("offline");
  };
  await app.press("id:update-action");
  await onScreen("检查更新失败，请检查网络或稍后再试。", "Update check failed. Check your connection or try again later.");
  expect(app.texts()).toContain(word("重试", "Retry"));
  expect(app.shows("id:update-card")).toBe(true);

  // …and the sidebar then shows what is found, as it does at the start.
  finds = () => NEWER;
  await app.press("id:update-action");
  await onScreen("新版本 1.2.0 已下载", "Version 1.2.0 is downloaded");
  expect(app.texts()).toContain(word(`当前版本 ${VERSION}`, `Version ${VERSION}`));
  expect(app.shows("id:update-card")).toBe(true);
});

(UPDATES ? test : test.skip)("a newer package of the code alone is shown as an update is, and the restart goes into it: nothing waits for the end of the run", async () => {
  asked = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({}), modules: packageFeed });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  await app.waitUntil(() => app.texts().includes(word("重新启动", "Restart")), { timeout: 9000 });
  expect(app.texts()).toContain(word("新版本 1.2.0 已下载", "Version 1.2.0 is downloaded"));
  // From the about page, as the person reaches its button: a page is built the first time it is the one shown, so until then its button is nowhere to be pressed.
  await app.press(word("关于", "About"));
  await app.waitUntil(() => app.shows("id:update-action"), { timeout: 3000 });
  await app.press("id:update-action");
  // Waited for with the driver, not a loop of the test's own: a stand-in is answered while a step of the driver runs, and the app asks for the restart a moment after the press (three asks of what is held come first).
  await app.waitUntil(() => asked.length > 0, { timeout: 5000 });
  expect(asked).toEqual(["restarts into the package"]);
});

(UPDATES ? test : test.skip)("with the window away at the start, the update is unpacked, the app is started again, and the run that follows comes back with the window away", async () => {
  asked = [];
  const first = await open("./App.tsx", { ...DESKTOP, storage: saved({ showOnStart: false }), modules: feed(() => NEWER) });
  expect(first.texts()).toEqual([]);
  // The look at the start comes a moment after the app; nothing shows the waiting. Unpacked to wait for the end of the run: that end, and only it, puts the update in place.
  await first.waitUntil(() => first.storage()["earbuddy.updateWindow.v1"] === "away", { timeout: 9000 });
  expect(asked).toEqual(["waits for the end"]);
  // The run that follows, were it still this version, would count one restart.
  expect(JSON.parse(first.storage()["earbuddy.updateRestarts.v1"] ?? "null")).toEqual({ into: "1.2.0", restarts: 1 });

  // The run that follows: the window stays away, whatever its setting, and the note is used up.
  const second = await open("./App.tsx", {
    ...DESKTOP,
    storage: { ...saved({ checkUpdates: false }), "earbuddy.updateWindow.v1": "away" },
  });
  await second.wait(600);
  expect(second.texts()).toEqual([]);
  expect(second.storage()["earbuddy.updateWindow.v1"]).toBeUndefined();
});

(UPDATES ? test : test.skip)("a look the person asked for that finds nothing newer is said in a toast over the window, which goes by itself and leaves nothing under the check button; a look of the app's own says nothing, window shown or away", async () => {
  const word = (app: Awaited<ReturnType<typeof open>>, zh: string, en: string): string => (app.texts().includes("Home") ? en : zh);
  const askedFor = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: feed(() => null) });
  const said = word(askedFor, "已是最新版本。", "This is the newest version.");
  await askedFor.press(word(askedFor, "关于", "About"));
  await askedFor.waitUntil(() => askedFor.shows("id:update-action"), { timeout: 3000 });
  expect(askedFor.texts()).not.toContain(said);
  await askedFor.press("id:update-action");
  await until(() => askedFor.texts().includes(said));
  // Of the window, not of the page: the page is left and it is still up. Then it goes by itself, and nothing has stayed under the button.
  await askedFor.press(word(askedFor, "首页", "Home"));
  expect(askedFor.texts()).toContain(said);
  await askedFor.wait(5500);
  expect(askedFor.texts()).not.toContain(said);
  expect(askedFor.shows("id:update-action")).toBe(true);
  // Nothing in the sidebar for it either: there is nothing to be done.
  expect(askedFor.shows("id:update-card")).toBe(false);

  // The next app does not take up the toast of the one before.
  const next = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: feed(() => null) });
  expect(next.texts()).not.toContain(word(next, "已是最新版本。", "This is the newest version."));

  // The app's own look, with the window shown, two seconds after the start: it says nothing of the kind, before or after it.
  const own = await open("./App.tsx", { ...DESKTOP, storage: saved({}), modules: feed(() => null) });
  expect(own.texts()).not.toContain(word(own, "已是最新版本。", "This is the newest version."));
  await own.wait(4500);
  expect(own.texts()).not.toContain(word(own, "已是最新版本。", "This is the newest version."));
  expect(own.shows("id:update-card")).toBe(false);
});

/** What Windows reported of the devices, as a test sets it: it stands in for the reading the crate shares, which the app asks for again each time the devices are read now. */
let reported: Snapshot = { devices: [], bluetoothAvailable: true, scannedAt: null };

/** The app reads `reported`, at its start and at every refresh. */
/** What Rust last said of the earbuds' sound, as a test sets it; it stands in for the reading the crate shares. */
let sound: Loudness = { bands: [], gainDb: 0, muted: false, level: 0 };
/** The addresses the app asked Rust to read the sound of, in order (an empty one: none). */
let followed: string[] = [];

/** The sound of the moment told band by band, as Rust cuts it (24 bands from 50 Hz to 16 kHz, the sound before the volume): the shape of one kind of music, low bands the loudest. */
const SHAPE = [37, 56, 57, 46, 43, 53, 50, 55, 54, 59, 52, 49, 51, 44, 45, 50, 51, 48, 45, 40, 37, 34, 29, 22];

/** The app reads `reported`, at its start and at every refresh, and `sound`; its meter asks for the sound of a device by the addresses pushed into `followed`. */
const devices: Record<string, Record<string, (...args: never[]) => unknown>> = {
  "earbuddy-native": {
    "Bluetooth.devices": () => reported,
    "Bluetooth.refresh": () => reported,
    "Output.shown": () => sound,
    "Output.follow": (address: string) => {
      followed.push(address);
      return undefined;
    },
  },
};

test("the sound the earbuds play is drawn beside their ring, read while the window is open and they are connected whatever page it shows, and not otherwise", async () => {
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  sound = { bands: SHAPE, gainDb: 0, muted: false, level: 56 };
  followed = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ showAtStart: true, checkUpdates: false }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  // Rust is asked for the sound of the earbuds the tray follows, by the address they are known by, while the window is open and they are connected. (As the window opens it is told first that nothing is followed: since 2026-12-14 the window asks for the sound itself, whatever page it shows.)
  await app.waitUntil(() => followed.at(-1) === "AABBCCDDEEFF", { timeout: 4000 });
  expect(app.layout("id:sound")).not.toBeNull();
  expect(app.texts()).toContain(word("耳机音量", "Earbud volume"));
  expect(app.texts()).toContain(word("正常", "Normal"));
  expect(app.texts()).toContain("56");
  expect(app.texts()).toContain(word("分贝", "dB"));
  // The line's number, at the scale's line.
  expect(app.texts()).toContain("80");
  // The ring and the block of sound are side by side: the ring at the left of the page's content, the sound to the right of it (120 = the page's padding of 32 and the middle of the ring's own 172-wide column).
  const ring = app.layout("id:ring-mark-buds")!;
  const meter = app.layout("id:sound")!;
  const body = app.layout("id:page-body-home")!;
  expect(meter.x).toBeGreaterThan(ring.x + ring.width);
  expect(Math.abs(ring.x + ring.width / 2 - (body.x + 118))).toBeLessThan(1.5);
  // And of one height (2026-12-14): the block's head is level with the top of the ring, and the feet of its columns with the ring's bottom (the mark is the ring's centre: 74 is its own size, and 148 the ring's outside).
  const ringTop = ring.y + ring.height / 2 - 74;
  expect(Math.abs(meter.y - ringTop)).toBeLessThan(1.5);
  expect(Math.abs(meter.y + meter.height - (ringTop + 148))).toBeLessThan(1.5);
  // The bands of the sound have their columns: 24, one for each.
  expect(app.layout("id:sound-column >> nth=23")).not.toBeNull();

  // Another page: the sound is out of sight and still read (until 2026-12-14 it was let go of, and filled again, column by column, on the way back).
  await app.press(word("设置", "Settings"));
  await until(() => app.texts().some((text) => text.includes(word("搜索设置", "Search settings")) || app.layout("id:settings-search") !== null));
  expect(followed[followed.length - 1]).toBe("AABBCCDDEEFF");
  await app.press(word("首页", "Home"));
  await until(() => app.layout("id:sound") !== null);
  expect(followed[followed.length - 1]).toBe("AABBCCDDEEFF");

  // The earbuds go: the reading is let go of, the block of sound is gone, and the ring stands in the middle of the page, alone.
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null })], bluetoothAvailable: true, scannedAt: 1_794_001_000 };
  await app.press("id:device-refresh");
  await until(() => followed[followed.length - 1] === "");
  await until(() => app.texts().includes(word("未连接", "Not connected")));
  await app.waitUntil(() => app.layout("id:sound") === null, { timeout: 4000 });
  expect(app.texts()).not.toContain(word("耳机音量", "Earbud volume"));
  const alone = app.layout("id:ring-mark-buds")!;
  const whole = app.layout("id:page-body-home")!;
  expect(Math.abs(alone.x + alone.width / 2 - (whole.x + whole.width / 2))).toBeLessThan(1.5);
});

test("while the earbuds are away the ring stands in the middle of the home page and nothing asks for their sound; connected on that page, the ring takes the left and the sound is asked for at once", async () => {
  const away = () => ({ devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null })], bluetoothAvailable: true, scannedAt: 1_794_000_000 });
  reported = away();
  sound = { bands: [], gainDb: 0, muted: false, level: 56 };
  followed = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ showOnStart: true, checkUpdates: false }), modules: devices });
  await app.waitUntil(() => app.layout("id:ring-mark-buds") !== null, { timeout: 4000 });
  await app.wait(300);
  // Away: no block of sound anywhere, and Rust is asked for no device's sound. (The window's reading says so itself, with an empty address, as the window opens: since 2026-12-14 it asks for whatever the tray follows, and that is nothing.)
  expect(app.layout("id:sound")).toBeNull();
  expect(followed.filter((address) => address !== "")).toEqual([]);
  const body = app.layout("id:page-body-home")!;
  const ring = app.layout("id:ring-mark-buds")!;
  expect(Math.abs(ring.x + ring.width / 2 - (body.x + body.width / 2))).toBeLessThan(1.5);
  // They connect, on this page: the sound is asked for as the block is made, the ring goes to the left, and the block is beside it.
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_001_000 };
  await app.press("id:device-refresh");
  await app.waitUntil(() => followed.at(-1) === "AABBCCDDEEFF", { timeout: 4000 });
  await app.waitUntil(() => app.layout("id:sound") !== null, { timeout: 4000 });
  // The spring's landing.
  await app.wait(900);
  expect(followed.at(-1)).toBe("AABBCCDDEEFF");
  const left = app.layout("id:ring-mark-buds")!;
  expect(Math.abs(left.x + left.width / 2 - (body.x + 118))).toBeLessThan(1.5);
  expect(app.layout("id:sound")!.x).toBeGreaterThan(left.x + left.width);
  // As the ring takes the left of the page, the sound takes its right: its edge is the content's (the page's padding of 32 in from the body's), and it is no wider than it is made to be.
  const heard = app.layout("id:sound")!;
  expect(Math.abs(heard.x + heard.width - (body.x + body.width - 32))).toBeLessThan(1.5);
  expect(heard.width).toBeLessThanOrEqual(390.5);
});

test("the window closed while the earbuds are connected lets go of their sound, and opened again reads it from the first moment", async () => {
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  sound = { bands: [], gainDb: 0, muted: false, level: 56 };
  followed = [];
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ showOnStart: true, checkUpdates: false }), modules: devices });
  await app.waitUntil(() => followed.length > 0, { timeout: 4000 });
  // The close button, as the setting has it by default: the window goes and the app stays in the tray. The meter goes with the window and takes its reading with it. (Until 2026-12-12 the reading went on in the tray, every moment, for as long as the earbuds stayed connected: the meter asked for it as it was made, and nothing asked it to stop as the window went.)
  await app.window("main").pressClose();
  expect(app.quit()).toBe(false);
  await app.waitUntil(() => followed[followed.length - 1] === "", { timeout: 4000 });
  expect(app.texts()).toEqual([]);
  // Opened again with the earbuds still connected: the meter is made anew and asks at once.
  await app.reopen();
  await app.waitUntil(() => followed[followed.length - 1] === "AABBCCDDEEFF", { timeout: 4000 });
  await app.waitUntil(() => app.layout("id:sound") !== null, { timeout: 4000 });
});

test("over the line the sound is said to be loud, and nothing playing is quiet, each under the number", async () => {
  // (the loudness Rust last said, the word of it in Chinese and English, what stands where the number is)
  const cases: [Loudness, [string, string], string][] = [
    [{ bands: [], gainDb: 0, muted: false, level: 91 }, ["偏高", "Loud"], "91"],
    [{ bands: [], gainDb: 0, muted: false, level: 0 }, ["安静", "Quiet"], "<20"],
  ];
  for (const [last, said, number] of cases) {
    sound = last;
    followed = [];
    reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
    const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ showAtStart: true, checkUpdates: false }), modules: devices });
    await app.waitUntil(() => followed.length > 0, { timeout: 4000 });
    expect(app.texts()).toContain(app.texts().includes("首页") ? said[0] : said[1]);
    expect(app.texts()).toContain(number);
  }
});

/** A pair of earbuds as Windows reports one, connected and saying its charge (under an address that is no device's), as `over` has it otherwise. */
function earbuds(over: Partial<Device>): Device {
  return {
    id: "AABBCCDDEEFF",
    name: "Soundbuds",
    address: "AA:BB:CC:DD:EE:FF",
    transport: "classic",
    isAudio: true,
    connected: true,
    connectedBy: "container",
    reportsBattery: true,
    batterySource: "device",
    batteries: [{ role: "left", level: 80 }, { role: "right", level: 75 }],
    lowest: 75,
    instanceId: "BTHENUM\\DEV_AABBCCDDEEFF\\7&1",
    services: ["audio", "hands-free"],
    report: [],
    ...over,
  };
}

test("the ring says what is read and stands empty when the earbuds go, and the record grows by the minute while they are connected", async () => {
  // Ten in the morning by the clock of the system; its time moves only as the test moves it.
  const start = new Date(2026, 11, 7, 10).getTime();
  const seen = (ms: number) => (start + ms) / 1000;
  reported = { devices: [earbuds({ lastConnected: seen(0) })], bluetoothAvailable: true, scannedAt: seen(0) };
  const app = await open("./App.tsx", { ...DESKTOP, clock: { time: start }, storage: saved({ checkUpdates: false }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  // The ring's charge: what stands between how often Windows is read (beside the title) and the record's title, a charge alone.
  const charges = () => {
    const texts = app.texts();
    const from = texts.indexOf(word("每 5 秒读取", "Reads every 5 s")) + 1;
    return texts.slice(from, texts.indexOf(word("使用记录", "Usage"))).filter((text) => /^\d+%$|^–$/.test(text));
  };
  await until(() => charges().includes("78%"));
  expect(charges()).toEqual(["78%"]);
  expect(app.texts()).toContain(word("已连接", "Connected"));
  // How often Windows is read stands beside the state; the clock of the last change no longer does.
  expect(app.texts().filter((text) => /记于|Noted /.test(text))).toEqual([]);
  expect(app.texts()).toContain(word("今天 不到 1 分钟", "Today under a minute"));

  // Another reading finds the charge different: the ring says it.
  reported = { devices: [earbuds({ batteries: [{ role: "left", level: 40 }, { role: "right", level: 35 }], lowest: 35 })], bluetoothAvailable: true, scannedAt: seen(0) };
  await app.press("id:device-refresh");
  await until(() => charges().includes("38%"));
  expect(charges()).toEqual(["38%"]);

  // A minute of use goes by (the refresh mark turns for a moment first), and the record says so.
  await app.clock!.fastForward(61_000);
  await until(() => app.texts().includes(word("今天 1 分钟", "Today 1 min")));

  // The earbuds go. Windows keeps the last charge it heard on the device's node, but it is no reading: the ring stands empty, as before the earbuds ever connected, and nothing says a charge.
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", lastConnected: seen(61_000) })], bluetoothAvailable: true, scannedAt: seen(61_000) };
  await app.press("id:device-refresh");
  await until(() => app.texts().some((text) => text === word("未连接", "Not connected")));
  expect(charges()).toEqual([]);
  // When they were last with the computer is said as of today, by the clock the test gives the system (how a moment is written in every clock is in src/lib/moment.test.ts).
  expect(app.texts().filter((text) => text.includes(word("今天 ", "Today,"))).length).toBeGreaterThan(1);
  // What was counted stands, and is kept.
  await until(() => (JSON.parse(app.storage()["earbuddy.usage.v1"] ?? "{}")["2026-12-07"] ?? 0) >= 60);
});

test("without an earbud connected the record still changes day at midnight", async () => {
  // Ten seconds to midnight by the clock of the system. The earbuds are paired and away, so none is connected: with nothing paired the home page shows no record since 2026-12-11, only its one sentence and the way to read again.
  const start = new Date(2026, 11, 7, 23, 59, 50).getTime();
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null, lastConnected: start / 1000 })], bluetoothAvailable: true, scannedAt: start / 1000 };
  const app = await open("./App.tsx", {
    ...DESKTOP,
    clock: { time: start },
    storage: { ...saved({ checkUpdates: false }), "earbuddy.usage.v1": JSON.stringify({ "2026-12-07": 3600 }) },
    modules: devices,
  });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  await until(() => app.texts().includes(word("今天 1 小时", "Today 1 h")));
  expect(app.texts().some((text) => text === word("未连接", "Not connected"))).toBe(true);
  // Midnight passes: the day the page speaks of is the new one, which has no use yet.
  await app.clock!.fastForward(20_000);
  await until(() => app.texts().includes(word("今天 不到 1 分钟", "Today under a minute")));
  expect(app.texts()).not.toContain(word("今天 1 小时", "Today 1 h"));
});

test("the record of use stands at the foot of its page, its grid as wide as the record", async () => {
  // With the earbuds paired and away: the record is on the page of the earbuds the tray follows (with nothing paired the home page shows none, since 2026-12-11). How its grid lays out in a window far wider (where its squares drew none until 2026-12-10) is the grid's own arithmetic, which `src/ui/heatmap.test.ts` reads: the headless window is the app's usual one.
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null, lastConnected: 1_793_990_000 })], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  const app = await open("./App.tsx", { ...DESKTOP, storage: { ...saved({ checkUpdates: false }), "earbuddy.usage.v1": JSON.stringify({ "2026-12-07": 3600 }) }, modules: devices });
  await app.waitUntil(() => (app.layout("id:usage-grid")?.width ?? 0) > 0, { timeout: 6000 });
  const page = app.layout("id:page-home")!;
  const record = app.layout("id:usage-heat")!;
  const grid = app.layout("id:usage-grid")!;
  // At the foot: the page's bottom less its own padding.
  expect(Math.abs(record.y + record.height - (page.y + page.height - 24))).toBeLessThan(1);
  // As wide as the record: the weekday names stand in their column (28 points and 3 of room) before the grid, and the grid runs to the record's right edge.
  expect(grid.x - record.x).toBe(31);
  expect(Math.abs(grid.x + grid.width - (record.x + record.width))).toBeLessThan(1);
  // One row a weekday, each of its squares at their largest in a window of this width: seven of thirteen points, and the room between them.
  expect(grid.height).toBeGreaterThan(7 * 13);
  expect(grid.height).toBeLessThan(7 * 13 + 6 * 4 + 1);
});

/** The texts that came to the window between two readings of it: those `after` has that `before` holds no copy of, in order. A page left stays with all its words, so what a page come to says is read this way. */
function cameWith(before: readonly string[], after: readonly string[]): string[] {
  const left = [...before];
  return after.filter((text) => {
    const at = left.indexOf(text);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

test("with nothing paired the home page shows one sentence and under it a filled way to read again, both in the middle of the page, and no record of use, no title and no note", async () => {
  reported = { devices: [], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  // The readings a press asks for (the sidebar's mark asks the same way): the button is to ask for one.
  let readings = 0;
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: { "earbuddy-native": { ...devices["earbuddy-native"], "Bluetooth.refresh": () => (readings++, reported) } } });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  const said = word("在 Windows 里配对耳机并连上，它就会出现在这里。", "Pair earbuds in Windows and connect them, and they show up here.");
  const again = word("重新扫描", "Rescan");
  // Until the first reading arrives there is no saying that nothing is paired; once it has, the page is the sentence and the button.
  await until(() => app.layout("id:home-rescan") !== null);
  expect(readings).toBe(0);
  expect(app.layout(`id:page-home >> text:${said}`)).not.toBeNull();
  expect(app.layout(`id:page-home >> text:${again}`)).not.toBeNull();
  // Nothing else: no title over the sentence, no note by the button, no record of use, and nothing of how often the charge is read. All stood here until 2026-12-11.
  expect(app.layout("id:usage-heat")).toBeNull();
  for (const gone of [word("还没有耳机", "No earbuds yet"), word("使用记录", "Usage"), word("配对过但暂时没连着的耳机", "paired and away for now"), word("秒读一次", "read every")]) {
    expect(app.texts().some((text) => text.includes(gone))).toBe(false);
  }
  // In the middle of the page: each centred across it, and the two of them together midway between its top and its bottom, the sentence over the button a step apart.
  const page = app.layout("id:page-home")!;
  const line = app.layout(`id:page-home >> text:${said}`)!;
  const button = app.layout("id:home-rescan")!;
  const across = (laid: { x: number; width: number }) => Math.abs(laid.x + laid.width / 2 - (page.x + page.width / 2));
  expect(across(line)).toBeLessThan(1);
  expect(across(button)).toBeLessThan(1);
  expect(Math.abs((line.y + button.y + button.height) / 2 - (page.y + page.height / 2))).toBeLessThan(1);
  const step = button.y - (line.y + line.height);
  expect(step).toBeGreaterThan(0);
  expect(step).toBeLessThan(32);
  // The button is filled: its words take the fill's ink, white where the runner's light appearance has an outline button's take the foreground.
  expect(app.spanStyle(`id:home-rescan >> text:${again}`).color.slice(0, 7).toLowerCase()).toBe("#ffffff");
  // A press reads the devices again, and goes on doing so.
  await app.press(`id:page-home >> text:${again}`);
  expect(readings).toBe(1);
  expect(app.layout(`id:page-home >> text:${again}`)).not.toBeNull();

  // Earbuds get paired and the next reading finds them: the page is the one of their charge, as it always was, with its record of use, and none of what said nothing was paired.
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  await app.press("id:device-refresh");
  await until(() => app.texts().some((text) => text === word("已连接", "Connected")));
  expect(app.layout(`id:page-home >> text:${said}`)).toBeNull();
  expect(app.layout("id:page-home >> id:usage-heat")).not.toBeNull();
  expect(app.texts()).toContain(word("使用记录", "Usage"));
});

test("with nothing paired the devices page shows one line that says so, in the middle of the page, and counts nothing beside its title; with no Bluetooth the line says that instead, and once a device is paired the list and its count are back", async () => {
  reported = { devices: [], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  const title = word("设备", "Devices");
  const line = word("暂无连接设备", "No devices connected yet");
  const off = word("此电脑的蓝牙不可用或已关闭", "Bluetooth is off or not available on this computer");
  // Until the first reading arrives nothing is paired for all the page knows; the home page's button stands once it has.
  await until(() => app.layout("id:home-rescan") !== null);
  const before = app.texts();
  await app.press(title);
  await until(() => app.layout(`id:page-devices >> text:${line}`) !== null);
  // The page says one thing, its title aside: not the two lines it said until 2026-12-11, and beside the title no count of "0".
  expect(cameWith(before, app.texts())).toEqual([title, line]);
  // The line stands in the middle of the page, across it and down it.
  const page = app.layout("id:page-devices")!;
  const shown = app.layout(`id:page-devices >> text:${line}`)!;
  expect(Math.abs(shown.x + shown.width / 2 - (page.x + page.width / 2))).toBeLessThan(1);
  expect(Math.abs(shown.y + shown.height / 2 - (page.y + page.height / 2))).toBeLessThan(1);

  // A computer without Bluetooth is told so by the one line, in the same place.
  reported = { devices: [], bluetoothAvailable: false, scannedAt: 1_794_000_000 };
  await app.press("id:device-refresh");
  await until(() => app.layout(`id:page-devices >> text:${off}`) !== null);
  expect(app.layout(`id:page-devices >> text:${line}`)).toBeNull();
  const told = app.layout(`id:page-devices >> text:${off}`)!;
  expect(Math.abs(told.x + told.width / 2 - (page.x + page.width / 2))).toBeLessThan(1);
  expect(Math.abs(told.y + told.height / 2 - (page.y + page.height / 2))).toBeLessThan(1);

  // A device gets paired: the line goes, and the list is back with its count beside the title. (The sidebar's mark turns for a moment after a reading, and takes no press meanwhile.)
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null, lastConnected: 1_793_990_000 })], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  await app.wait(1000);
  await app.press("id:device-refresh");
  // The row takes the whole height of the line: the device, its state, its charge and when it last connected, and no way into more (the "Details" dialog stood at the end of the row until 2026-12-14).
  await until(() => app.texts().includes("Soundbuds"));
  expect(cameWith([], app.texts()).some((text) => text.includes(word("详情", "Details")))).toBe(false);
  expect(app.layout("id:devices-empty")).toBeNull();
  expect(app.texts()).toContain(word("已配对 1 台", "1 paired"));
});

test("on the devices page an earbud that is away has a stroke where its charge would be; when it was last connected keeps to one line, and every row's columns stand where the head's do", async () => {
  // The last day of another year, by twelves: the longest a moment is written, the most so in English and in Korean. One earbud is away; the other is connected and says its charge.
  const start = new Date(2026, 11, 7, 22).getTime();
  const last = new Date(2025, 11, 30, 23, 59).getTime() / 1000;
  const away: Partial<Device> = { id: "112233445566", name: "iKF", address: "11:22:33:44:55:66", connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null, lastConnected: last };
  reported = { devices: [earbuds({ lastConnected: start / 1000 }), earbuds(away)], bluetoothAvailable: true, scannedAt: start / 1000 };
  const app = await open("./App.tsx", { ...DESKTOP, clock: { time: start }, storage: saved({ checkUpdates: false }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  await app.press(word("设备", "Devices"));
  const cell = (id: string, at: number) => app.layout(`${id} >> nth=${at}`);
  await app.waitUntil(() => cell("id:device-last-connected", 1) !== null, { timeout: 4000 });
  // A stroke stands where the charge of the earbud that is away will be, not the sentence that stood there until 2026-12-14, and the other earbud's charge is still said.
  expect(app.texts()).toContain("-");
  expect(app.texts().filter((text) => /上报|报告|보고하면| [Rr]eporting/.test(text))).toEqual([]);
  expect(app.texts().some((text) => /^\d+%$/.test(text))).toBe(true);
  const oneTable = () => {
    // The date is one line, as long as it is, and ends where the page's content does, in the row that says "Now" as in the one with the long date; the charge column begins in the same place in both. (A column as wide as what each row holds was tried on 2026-12-14: the rows then began at different places.)
    const [now, date] = [cell("id:device-last-connected", 0)!, cell("id:device-last-connected", 1)!];
    expect(now.height).toBeLessThanOrEqual(18.5);
    expect(date.height).toBeLessThanOrEqual(18.5);
    expect(date.width).toBeLessThanOrEqual(160.5);
    const page = app.layout("id:page-devices")!;
    expect(Math.abs(date.x + date.width - (now.x + now.width))).toBeLessThan(1);
    expect(Math.abs(date.x + date.width - (page.x + page.width - 32))).toBeLessThan(1.5);
    expect(Math.abs(cell("id:device-charge", 0)!.x - cell("id:device-charge", 1)!.x)).toBeLessThan(1);
  };
  oneTable();
  // In Korean it is the longest: a word for the half of the day before the time, and spaces. Still one line.
  await app.press(word("设置", "Settings"));
  await until(() => app.layout("id:settings-search") !== null);
  await app.press("한국어");
  await until(() => app.texts().includes("홈"));
  await app.press(page(app, ["设备", "Devices", "デバイ스", "기기"]));
  await app.waitUntil(() => app.texts().some((text) => /2025년/.test(text)), { timeout: 4000 });
  oneTable();
});

test("the home page is held whole by a window as large as a maximized one, with nothing to scroll, and the least window still scrolls it", async () => {
  // A headless run draws nothing, so what is read is what the page lays out: the home page draws no scroll bar since 2026-12-11 (nsh's is drawn along the right edge of its view, and only while a view with more than a windowful scrolls), so where nothing can scroll there is nothing that a bar could be mistaken for.
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  const opened = (width: number, height: number) => open("./App.tsx", { ...DESKTOP, width, height, storage: { ...saved({ checkUpdates: false }), "earbuddy.usage.v1": JSON.stringify({ "2026-12-07": 3600 }) }, modules: devices });
  const drawn = (app: Awaited<ReturnType<typeof open>>) => app.waitUntil(() => (app.layout("id:usage-grid")?.width ?? 0) > 0, { timeout: 6000 });
  // Windows as large as a maximized one: about the one the owner's screen gives, and a larger.
  for (const [width, height] of [
    [1600, 866],
    [1920, 1080],
  ]) {
    const app = await opened(width, height);
    await drawn(app);
    const page = app.layout("id:page-home")!;
    const record = app.layout("id:usage-heat")!;
    const grid = app.layout("id:usage-grid")!;
    // Nothing of the page passes the page's edges: the record's bottom is the page's own less its padding, and the grid ends where the record does, inside the page's right edge.
    expect(Math.abs(record.y + record.height - (page.y + page.height - 24))).toBeLessThan(1);
    expect(grid.y + grid.height).toBeLessThanOrEqual(record.y + record.height);
    expect(Math.abs(grid.x + grid.width - (record.x + record.width))).toBeLessThan(1);
    expect(record.x + record.width).toBeLessThan(page.x + page.width);
    // So there is nothing to scroll, and nothing for a bar to tell.
    await expect(app.scroll("id:page-home", 1)).rejects.toThrow("cannot scroll by 1: it is at 0 of 0");
    // The page's content does not run on across a window this large: it is as wide as a page is at the most (1120 points, `PAGE_WIDTH`) and stands in the middle of the paper (2026-12-12).
    const body = app.layout("id:page-body-home")!;
    expect(page.width).toBeGreaterThan(1120);
    expect(body.width).toBeLessThanOrEqual(1120);
    expect(Math.abs(body.x + body.width / 2 - (page.x + page.width / 2))).toBeLessThan(1);
  }
  // The other pages stand the same way.
  {
    const app = await opened(1600, 866);
    await drawn(app);
    for (const [of, zh, en] of [["devices", "设备", "Devices"], ["settings", "设置", "Settings"], ["about", "关于", "About"]] as const) {
      await app.press(app.texts().includes("首页") ? zh : en);
      await app.wait(600);
      const layer = app.layout(`id:page-${of}`)!;
      const body = app.layout(`id:page-body-${of}`)!;
      expect(body.width).toBeLessThanOrEqual(1120);
      expect(Math.abs(body.x + body.width / 2 - (layer.x + layer.width / 2))).toBeLessThan(1);
    }
  }
  // The least window there can be shows less of the page than there is: without a bar it still scrolls, and at its end the record stands at the foot.
  const least = await opened(900, 620);
  await drawn(least);
  const before = least.layout("id:usage-heat")!;
  // In the least window the page is narrower than a page's most, and so is as wide as its paper.
  expect(Math.abs(least.layout("id:page-body-home")!.width - least.layout("id:page-home")!.width)).toBeLessThan(1);
  await least.scroll("id:page-home", 400);
  const page = least.layout("id:page-home")!;
  const after = least.layout("id:usage-heat")!;
  expect(before.y - after.y).toBeGreaterThan(0);
  expect(Math.abs(after.y + after.height - (page.y + page.height - 24))).toBeLessThan(1);
});

test("the mark in a ring can be dragged from its ring while the earbuds are connected, and not once they are away", async () => {
  // Connected and saying its charge: the two charges as one ring, so there is one mark.
  reported = { devices: [earbuds({ batteries: [{ role: "left", level: 40 }, { role: "right", level: 35 }], lowest: 35 })], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("Home") ? en : zh);
  const mark = "id:ring-mark-buds";
  // The mark while it is out of its ring: it is shown over the window from the start of a drag until it has come home.
  const lifted = "id:ring-lifted-buds";
  await until(() => app.layout(mark) !== null && app.texts().some((text) => text === word("已连接", "Connected")));
  // The sweep that brings the mark up, let be over.
  await app.wait(1200);
  expect(app.layout(lifted)).toBeNull();

  // Taken from its ring and let go: it is out of the ring for as long as the hand holds it, and home again after.
  await app.dragAndHold(mark, { x: 60, y: 40 });
  await app.waitUntil(() => app.layout(lifted) !== null, { timeout: 4000 });
  await app.drop();
  await app.waitUntil(() => app.layout(lifted) === null, { timeout: 8000 });

  // The earbuds go. The same drag on the dim mark leaves it where it is: until 2026-12-10 the mark went with the hand, for its drag handlers stayed on it.
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", batteries: [], reportsBattery: false, batterySource: "none", lowest: null, lastConnected: 1_794_000_000 })], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  await app.press("id:device-refresh");
  await until(() => app.texts().some((text) => text === word("未连接", "Not connected")));
  await app.wait(400);
  const atRest = app.layout(mark)!;
  await app.dragAndHold(mark, { x: 60, y: 40 });
  await app.wait(400);
  expect(app.layout(lifted)).toBeNull();
  expect(app.layout(mark)).toEqual(atRest);
  await app.drop();
  await app.wait(400);
  expect(app.layout(lifted)).toBeNull();
  expect(app.layout(mark)).toEqual(atRest);
});

/** The sidebar's page, named as the interface names it at the moment (of the names given, the one it shows; else the last): the language may have changed since. */
const page = (app: Awaited<ReturnType<typeof open>>, names: readonly string[]): string => {
  const texts = app.texts();
  const at = names.slice(0, -1).findIndex((name) => texts.includes(name));
  return at < 0 ? names[names.length - 1] : names[at];
};

/** The devices half of a report, as `Bluetooth.diagnose` writes it of two paired devices: made up here, for a machine that runs the tests may have none paired, and then there is nothing to copy. That no address of theirs is told of is the Rust module's, checked there on made-up devices. */
const DIAGNOSED = [
  "EarBuddy report · Windows 10.0.26100 · read in 1 ms",
  "bluetooth available: true",
  "bluetooth adapter: none on the machine now",
  "",
  "devices: 2",
  "",
  "== device 1 · Soundbuds (Bluetooth Classic, audio)",
  "node BTHENUM\\DEV_AA000000000001\\7&1: present=true problem=none",
  "",
  "== device 2 · Other (Bluetooth LE, not audio)",
  "address in words: AA:00:00:00:00:02",
].join("\n");

test("copying the diagnostics asks first, says what goes into it, and copies once agreed", async () => {
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false }), modules: { "earbuddy-native": { ...devices["earbuddy-native"], "Bluetooth.diagnose": () => DIAGNOSED } } });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  await app.press(word("设置", "Settings"));
  await app.scroll(word("信号塔", "Signal"), 4000);
  await app.waitUntil(() => app.shows("id:diagnose"), { timeout: 5000 });

  expect(app.clipboard()).toBeNull();
  await app.press("id:diagnose");
  expect(app.texts()).toContain(word("复制诊断信息？", "Copy diagnostics?"));
  expect(app.clipboard()).toBeNull();
  // Cancelled, nothing is copied.
  await app.press("id:diagnose-cancel");
  await until(() => !app.texts().includes(word("复制诊断信息？", "Copy diagnostics?")));
  expect(app.clipboard()).toBeNull();
  await app.press("id:diagnose");
  await app.press("id:diagnose-confirm");
  await until(() => app.clipboard() !== null);
  const report = app.clipboard() ?? "";
  expect(report).toContain("EarBuddy ");
  expect(report).toContain("settings: ");
  expect(report).toContain("bluetooth adapter: ");
  // The devices half comes whole, after the half about the app, as it was read.
  expect(report.endsWith(`\n\n${DIAGNOSED}`)).toBe(true);
});

test("the interface reads in Japanese and Korean too, and the hours follow the setting", async () => {
  // Yesterday at 21:14 by UTC, which is the clock the headless runner reports; ten at night now.
  const yesterday = Date.UTC(2026, 11, 6, 21, 14) / 1000;
  reported = { devices: [earbuds({ connected: false, connectedBy: "driver", lastConnected: yesterday })], bluetoothAvailable: true, scannedAt: yesterday };
  const app = await open("./App.tsx", { ...DESKTOP, clock: { time: Date.UTC(2026, 11, 7, 22) }, storage: saved({ checkUpdates: false }), modules: devices });
  await until(() => app.texts().some((text) => text.includes("21:14") || text.includes("9:14")));
  await app.press(page(app, ["设置", "Settings", "設定"]));
  await app.press("日本語");
  await until(() => app.texts().includes("ホーム"));
  expect(app.texts().some((text) => text === "時刻の形式")).toBe(true);
  await app.press("한국어");
  await until(() => app.texts().includes("홈"));
  expect(app.texts().some((text) => text === "시간 형식")).toBe(true);
  // The system counts by twelves (the runner's locale), and the setting can fix twenties.
  await app.press(page(app, ["首页", "Home", "홈"]));
  await until(() => app.texts().some((text) => text.includes("오후 9:14")));
  await app.press("설정");
  await app.press("24시간제");
  await app.press("홈");
  await until(() => app.texts().some((text) => text.includes("어제 21:14")));
  expect(app.texts().some((text) => text.includes("오후 9:14"))).toBe(false);
});

test("a device reporting two charges is one ring with their average, and the setting that chose the lowest is gone", async () => {
  reported = { devices: [earbuds({})], bluetoothAvailable: true, scannedAt: 1_794_000_000 };
  // What a saved setting of an earlier version said is nothing now: the ring reads the average all the same.
  const app = await open("./App.tsx", { ...DESKTOP, storage: saved({ checkUpdates: false, source: "each" }), modules: devices });
  const word = (zh: string, en: string) => (app.texts().includes("首页") ? zh : en);
  // The ring's charge: the texts between how often Windows is read and the record's title.
  const charges = () => {
    const texts = app.texts();
    const from = texts.indexOf(word("每 5 秒读取", "Reads every 5 s")) + 1;
    return texts.slice(from, texts.indexOf(word("使用记录", "Usage"))).filter((text) => /^\d+%$/.test(text));
  };
  // The average of 80 and 75: one ring, and the line under the title says the same of it.
  await until(() => app.texts().some((text) => text.includes(word("平均电量", "Average charge"))));
  expect(charges()).toEqual(["78%"]);
  // No setting chooses another charge now: the settings page does not have the row, by its name nor by what it chose between. A page takes a moment to come in, and a press sent before it is there is lost.
  await app.press(word("设置", "Settings"));
  await app.wait(500);
  expect(app.texts()).not.toContain(word("显示哪个电量", "Which charge"));
  expect(app.texts()).not.toContain(word("最低", "Lowest"));
});
