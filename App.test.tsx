// `nsh test` runs this file in a headless runner it builds with the crate:
// the app opens on its home page, its settings page names the tray's looks
// and the appearance, what is chosen is kept, and an update shows where it
// stands.
import { expect, open, test } from "nsh/test";
import { UPDATES } from "./src/lib/features";

// As the app is: a desktop's, as wide as its window, on Windows.
const DESKTOP = { width: 1040, height: 720, platform: "windows" } as const;

/** A newer version, as the runtime's check reports one that can be installed from here. */
const NEWER = { version: "1.2.0", url: "https://example.invalid/EarBuddy-1.2.0-windows-x86_64.zip", canInstall: true, shell: false, notes: null };

/** What the runtime's updater was asked for, in order. */
let asked: string[] = [];

/** The settings the app starts with, over what a test names. */
const saved = (over: Record<string, unknown>): Record<string, string> => ({ "earbuddy.settings.v1": JSON.stringify(over) });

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
  const app = await open("./App.tsx", DESKTOP);
  const chinese = app.texts().includes("首页");
  const word = (zh: string, en: string) => (chinese ? zh : en);
  const saved = () => JSON.parse(app.storage()["earbuddy.settings.v1"] ?? "{}");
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
  await until(() => saved().trayMode === "bar");

  // …as is the appearance, and the page's last line says where the project lives.
  await app.scroll(word("信号塔", "Signal"), 800);
  await app.press(word("深色", "Dark"));
  await until(() => saved().appearance === "dark");
  expect(app.texts()).toContain(word("GitHub 仓库", "GitHub repository"));

  // …as is the language: the page and the sidebar with it read in what was chosen, and back again.
  await app.press(chinese ? "English" : "简体中文");
  await until(() => saved().language === (chinese ? "en" : "zh"));
  expect(app.texts()).toContain(chinese ? "Settings" : "设置");
  expect(app.texts()).toContain(chinese ? "Devices" : "设备");
  await app.press(chinese ? "简体中文" : "English");
  await until(() => saved().language === (chinese ? "zh" : "en"));
  expect(app.texts()).toContain(word("设置", "Settings"));

  // …as is what the close button does.
  await app.press(word("退出", "Quit"));
  await until(() => saved().closeAction === "quit");

  // …as are the defaults, put back from the end of the page.
  await app.press("id:reset");
  await until(() => saved().trayMode === "percent");
  expect(saved().appearance).toBe("system");
  expect(saved().language).toBe("system");
  expect(saved().closeAction).toBe("hide");
});

test("the settings page ends in a link that shows the licences, and their close button puts them away", async () => {
  const app = await open("./App.tsx", DESKTOP);
  const chinese = app.texts().includes("首页");
  const word = (zh: string, en: string) => (chinese ? zh : en);
  await app.press(word("设置", "Settings"));
  await app.scroll(word("信号塔", "Signal"), 1600);
  // The foot names the project and its licences, and nothing more.
  expect(app.texts()).toContain(word("GitHub 仓库", "GitHub repository"));
  expect(app.texts()).not.toContain("Lucide");

  await app.press(word("开源许可", "Open-source licences"));
  // What the app carries: its code, the interface's icons, Noun Project's earbud with who made it, and the tray's digits.
  expect(app.texts()).toContain("EarBuddy");
  expect(app.texts()).toContain("Lucide");
  expect(app.texts()).toContain("Jerry Cannary");
  expect(app.texts()).not.toContain("Abbidzart");
  expect(app.texts()).toContain("Tabler Icons");
  expect(app.texts().filter((text) => text === "Noun Project").length).toBe(1);
  expect(app.texts().filter((text) => text === "CC BY 3.0").length).toBe(1);
  expect(app.texts().filter((text) => text === "MIT").length).toBe(2);

  await app.press("id:licences-close");
  expect(app.texts()).not.toContain("Lucide");
});

test("the search at the top of the settings finds a setting and takes the page to its row", async () => {
  const app = await open("./App.tsx", DESKTOP);
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  await app.press(word("设置", "Settings"));
  // The transparency's slider is a long way down the page, out of the window while the page stands at its top.
  const before = app.layout("id:frost");
  expect(before !== null && (before.y >= 720 || before.clipped)).toBe(true);

  await app.press("id:settings-search");
  await app.type("id:settings-search-dialog", word("透明", "transparen"));
  // Return chooses the setting found first.
  await app.submit("id:settings-search-dialog");
  await app.waitUntil(() => !app.shows("id:settings-search-dialog"), { timeout: 4000 });
  // The page is still the one shown, and the row is in the window.
  expect(app.viewStyle("id:page-settings")?.opacity).toBe(1);
  await app.waitUntil(() => {
    const after = app.layout("id:frost");
    return after !== null && !after.clipped && after.y >= 0 && after.y < 720;
  }, { timeout: 4000 });
});

test("the window's three show the pointer: the close one red, the others washed", async () => {
  const app = await open("./App.tsx", DESKTOP);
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
  const app = await open("./App.tsx", { ...DESKTOP, modules: feed(() => NEWER) });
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

  // The settings page says the same, and its button is the restart.
  await app.press(word("设置", "Settings"));
  await app.scroll("id:update-action", 2000);
  await app.waitUntil(() => app.shows("id:update-action"), { timeout: 3000 });
  expect(app.texts()).toContain(word("当前版本 1.2.0", "Version 1.2.0"));
  expect(app.texts()).toContain(word("启动时检查更新", "Check for updates at startup"));
  expect(app.texts()).toContain(word("新版本 1.2.0 已下载，重新启动后换上。", "Version 1.2.0 is downloaded and runs after a restart."));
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

(UPDATES ? test : test.skip)("a check from the settings page says what it found, and the one that failed can be made again", async () => {
  let finds: () => unknown = async () => null;
  const app = await open("./App.tsx", {
    ...DESKTOP,
    storage: saved({ checkUpdates: false }),
    modules: feed(() => finds()),
  });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  const onScreen = (zh: string, en: string) => until(() => app.texts().includes(word(zh, en)));
  await app.press(word("设置", "Settings"));
  await app.scroll("id:update-action", 2000);
  await app.waitUntil(() => app.shows("id:update-action"), { timeout: 3000 });

  // Nothing is said until asked for; then the good news stays on the row, and out of the sidebar.
  expect(app.texts()).not.toContain(word("已是最新版本。", "This is the newest version."));
  await app.press("id:update-action");
  await onScreen("已是最新版本。", "This is the newest version.");
  expect(app.shows("id:update-card")).toBe(false);

  // A check that does not go through can be made again…
  finds = () => {
    throw new Error("offline");
  };
  await app.press("id:update-action");
  await onScreen("检查更新失败，稍后再试。", "The check failed. Try again later.");
  expect(app.texts()).toContain(word("重试", "Retry"));

  // …and the sidebar then shows what is found, as it does at the start.
  finds = () => NEWER;
  await app.press("id:update-action");
  await onScreen("新版本 1.2.0 已下载，重新启动后换上。", "Version 1.2.0 is downloaded and runs after a restart.");
  expect(app.texts()).toContain(word("当前版本 1.2.0", "Version 1.2.0"));
  expect(app.shows("id:update-card")).toBe(true);
});

(UPDATES ? test : test.skip)("a newer package of the code alone is shown as an update is, and the restart goes into it: nothing waits for the end of the run", async () => {
  asked = [];
  const app = await open("./App.tsx", { ...DESKTOP, modules: packageFeed });
  const word = (zh: string, en: string) => (app.texts().includes("设置") ? zh : en);
  await app.waitUntil(() => app.texts().includes(word("重新启动", "Restart")), { timeout: 9000 });
  expect(app.texts()).toContain(word("新版本 1.2.0 已下载", "Version 1.2.0 is downloaded"));
  await app.press("id:update-action");
  await until(() => asked.length > 0);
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
