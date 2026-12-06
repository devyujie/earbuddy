// `nsh test` runs this file in a headless runner: how an update is found,
// downloaded and put in place, and what the interface says of it.
import { Storage, appInfo } from "nsh";
import { afterEach, expect, test } from "nsh/test";
import { updateLine, updateMeasure } from "../ui/Update";
import { hideMain, showMain } from "./app";
import { UPDATES } from "../lib/features";
import { update as save } from "./settings";
import { busy, checkForUpdates, restartToUpdate, runtime, unreached, updateState, windowBeforeUpdate, type UpdatePort } from "./updater";

/** A newer version, as the runtime's check reports one that can be installed from here. */
const NEWER = { version: "1.2.0", url: "https://example.invalid/EarBuddy-1.2.0-windows-x86_64.zip", canInstall: true, shell: false, notes: null };

/** The updater's notes of a restart, as the app's storage keeps them. */
const WINDOW = "earbuddy.updateWindow.v1";
const LEFT = "earbuddy.updateLeft.v1";

/** The runtime's port, put back after each test. */
const REAL: UpdatePort = { ...runtime };

/** What the port was asked for, in order. */
let asked: string[] = [];

/** Makes the port answer as a test steers it, and forgets what it was asked before. */
function steer(port: Partial<UpdatePort>): void {
  asked = [];
  Object.assign(runtime, REAL, port);
}

/** A port whose download is over at once, and which says when what came waits for the end of the run. */
const change = { download: async () => undefined, installOnQuit: async () => void asked.push("waits for the end") };
const finds = { check: async () => NEWER };

afterEach(async () => {
  await settle();
  Object.assign(runtime, REAL);
  showMain();
  await Storage.removeItem(LEFT);
  await Storage.removeItem(WINDOW);
});

/** Lets what a flow started reach its next step; after each test too, so a flow left waiting is over before the next. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

(UPDATES ? test : test.skip)("a newer version is downloaded and waits for the end of the run; the sidebar is told how far it is", async () => {
  // The window is open, as this one is while the app is looked at.
  showMain();
  // What the port was given to tell the progress with: the app's own function.
  const given: { tell?: (progress: { received: number; total?: number | null }) => void } = {};
  let finish = (): void => undefined;
  const waiting = new Promise<void>((resolve) => (finish = resolve));
  steer({
    ...change,
    ...finds,
    installAndRestart: async () => void asked.push("restart"),
    download: async (onProgress) => {
      given.tell = onProgress ?? undefined;
      await waiting;
    },
  });

  const flow = checkForUpdates(false).finally(() => finish());
  await settle();
  // The check at the start said nothing while it looked: it is the download that shows.
  expect(updateState().phase).toBe("downloading");
  expect(busy()).toBe(true);
  expect(updateLine()).toBe("Downloading version 1.2.0");

  // Without the whole: what came. With it: its share, told at the most ten times a second.
  given.tell?.({ received: 3 * 1048576 });
  expect(updateState()).toMatchObject({ received: 3 * 1048576, total: null });
  expect(updateMeasure()).toBe("3.0 MB downloaded");
  given.tell?.({ received: 25, total: 100 });
  expect(updateMeasure()).toBe("3.0 MB downloaded");
  await new Promise((resolve) => setTimeout(resolve, 130));
  given.tell?.({ received: 50, total: 100 });
  expect(updateMeasure()).toBe("50%");

  finish();
  await flow;

  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", version: "1.2.0" });
  expect(busy()).toBe(false);
  // With the window open the change waits: nothing restarts the app on its own.
  expect(updateLine()).toBe("Version 1.2.0 is downloaded and runs after a restart.");

  // By hand, from the window: the run that follows comes back with the window shown.
  asked = [];
  await restartToUpdate();
  expect(asked).toEqual(["restart"]);
  expect(await Storage.getItem(WINDOW)).toBe("shown");
});

(UPDATES ? test : test.skip)("with the window away the change is made at once, and the run that follows starts with the window away", async () => {
  hideMain();
  steer({ ...change, ...finds, installAndRestart: async () => void asked.push("restart") });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end", "restart"]);
  // What the next run reads: once.
  expect(await Storage.getItem(WINDOW)).toBe("away");
  expect(await windowBeforeUpdate()).toBe("away");
  expect(await windowBeforeUpdate()).toBe(null);
  // The version that restarted is kept, for the run that finds itself still that version.
  expect(await Storage.getItem(LEFT)).toBe(appInfo().version ?? "unknown");
});

(UPDATES ? test : test.skip)("a restart that did not bring the change is not made again on its own; by hand it still is", async () => {
  // A run of the version that restarted last, still: the change did not hold.
  await Storage.setItem(LEFT, appInfo().version ?? "unknown");
  hideMain();
  steer({ ...change, ...finds, installAndRestart: async () => void asked.push("restart") });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end"]);
  expect(updateState().phase).toBe("ready");

  asked = [];
  await restartToUpdate();
  expect(asked).toEqual(["restart"]);
});

(UPDATES ? test : test.skip)("a restart that could not make the change is said, with where to get it by hand", async () => {
  hideMain();
  steer({ ...change, ...finds, installAndRestart: async () => {
    throw new Error("locked");
  } });
  await checkForUpdates(false);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "install", version: "1.2.0" });
  expect(updateLine()).toBe("The update could not be put in place; get the installer on GitHub.");
  // The version is no longer kept as having restarted: the next run may try again.
  expect(await Storage.getItem(LEFT)).toBe(null);
  // Nothing waits to be put in place by a restart, and it is not restarted into.
  await restartToUpdate();
});

(UPDATES ? test : test.skip)("a check the person asked for says how it went; the one at the start says nothing", async () => {
  steer({ check: async () => null });
  await checkForUpdates(true);
  expect(updateState().phase).toBe("current");
  expect(updateLine()).toBe("This is the newest version.");
  await checkForUpdates(false);
  expect(updateState().phase).toBe("idle");
  expect(updateLine()).toBe("");

  steer({ check: async () => {
    throw new Error("offline");
  } });
  // A look nobody asked for gets no answer: whatever was said before stays.
  const before = updateState();
  await checkForUpdates(false);
  expect(updateState()).toBe(before);
  expect(await checkForUpdates(true)).toBe("unanswered");
  expect(updateState()).toMatchObject({ phase: "failed", failed: "check" });
  expect(updateLine()).toBe("The check failed. Try again later.");

  // Never reaching GitHub is said as that: where a proxy or the network is to look.
  steer({ check: async () => {
    throw new Error("https://github.com/devyujie/earbuddy/releases/latest/download/latest.json: timeout: connect");
  } });
  await checkForUpdates(true);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "unreached" });
  expect(updateLine()).toBe("GitHub could not be reached. Check the network or the proxy, then try again.");
  expect(unreached(new Error("io: 远程主机强迫关闭了一个现有的连接。 (os error 10054)"))).toBe(true);
  expect(unreached(new Error("https://github.com/x/latest.json: HTTP status 404"))).toBe(false);
});

(UPDATES ? test : test.skip)("a version that cannot be installed from here is said, and where it is got", async () => {
  steer({ check: async () => ({ ...NEWER, canInstall: false }) });
  await checkForUpdates(false);
  expect(updateState()).toMatchObject({ phase: "manual", version: "1.2.0", url: NEWER.url });
  expect(updateLine()).toBe("Version 1.2.0 is out. It cannot be installed from here; get it on GitHub.");
  // Nothing was downloaded: no restart puts anything in place.
  await restartToUpdate();
});

(UPDATES ? test : test.skip)("a download that does not go through is said, with the version it was of", async () => {
  steer({ ...finds, download: async () => {
    throw new Error("cut");
  } });
  await checkForUpdates(true);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "download", version: "1.2.0" });
  expect(updateLine()).toBe("The update did not finish downloading.");
});

(UPDATES ? test : test.skip)("the lines read in Chinese too", async () => {
  await save({ language: "zh" });
  const state = { ...updateState(), version: "1.2.0", received: 0, total: 100 };
  expect(updateLine({ ...state, phase: "checking" })).toBe("正在检查更新…");
  expect(updateLine({ ...state, phase: "downloading" })).toBe("正在下载新版本 1.2.0");
  expect(updateLine({ ...state, phase: "ready" })).toBe("新版本 1.2.0 已下载，重新启动后换上。");
  expect(updateLine({ ...state, phase: "ready" }, true)).toBe("新版本 1.2.0 已下载");
  expect(updateLine({ ...state, phase: "current" })).toBe("已是最新版本。");
  expect(updateLine({ ...state, phase: "manual" })).toBe("有新版本 1.2.0，这里不能自己安装，请到 GitHub 下载。");
  expect(updateLine({ ...state, phase: "manual" }, true)).toBe("有新版本 1.2.0");
  expect(updateLine({ ...state, phase: "failed", failed: "check" })).toBe("检查更新失败，稍后再试。");
  expect(updateLine({ ...state, phase: "failed", failed: "download" })).toBe("新版本没能下载完。");
  expect(updateLine({ ...state, phase: "failed", failed: "install" })).toBe("新版本没能换上，请到 GitHub 下载安装包。");
  expect(updateMeasure({ ...state, phase: "downloading", received: 50 })).toBe("50%");
  expect(updateMeasure({ ...state, phase: "downloading", received: 3 * 1048576 + 50000, total: null })).toBe("已下载 3.0 MB");
  expect(updateMeasure({ ...state, phase: "ready", received: 50 })).toBe("");
  await save({ language: "system" });
});
