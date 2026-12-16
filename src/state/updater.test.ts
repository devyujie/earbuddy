// `nsh test` runs this file in a headless runner: how an update is found,
// downloaded and put in place, and what the interface says of it.
import { Storage } from "nsh";
import { afterEach, expect, test } from "nsh/test";
import { updateLine, updateMeasure } from "../ui/Update";
import { hideMain, showMain } from "./app";
import { UPDATES } from "../lib/features";
import { update as save } from "./settings";
import { busy, checkForUpdates, patience, restartAsked, restartToUpdate, restarting, runtime, unreached, updateState, windowBeforeUpdate, type UpdatePort } from "./updater";

/** A newer version, as the runtime's check reports one that can be installed from here. */
const NEWER = { version: "1.2.0", url: "https://example.invalid/EarBuddy-1.2.0-windows-x86_64.zip", canInstall: true, shell: false, notes: null };

/** The updater's notes of a restart, as the app's storage keeps them. */
const WINDOW = "earbuddy.updateWindow.v1";
const RESTARTS = "earbuddy.updateRestarts.v1";

/** The port's own ways with an update. */
const REAL: UpdatePort = { ...runtime };

/** What the port was asked for, in order. */
let asked: string[] = [];

/** What the asks of what is held say, one after the other; then that nothing is. */
let held: string[] = [];

/** Makes the port answer as a test steers it, and forgets what it was asked before. */
function steer(port: Partial<UpdatePort>): void {
  asked = [];
  held = [];
  Object.assign(runtime, REAL, port);
}

/** A port whose download is over at once, and which says when what came waits for the end of the run, and when the app is asked to start again. */
const change = { download: async () => undefined, installOnQuit: async () => void asked.push("waits for the end"), restart: () => void asked.push("restart") };
const finds = { check: async () => NEWER };
/** A port that answers an ask of what is held from `held`, keeping each with what else it was asked for. */
const asking = {
  held: () => {
    const answer = held.shift() ?? "";
    asked.push(answer === "" ? "nothing held" : `held: ${answer}`);
    return answer;
  },
};

/** Three quiet asks in a row, as what is held is asked for until the app starts again. */
const QUIET = ["nothing held", "nothing held", "nothing held"];

/** The note of the restarts made into a version. */
const restarts = async (): Promise<unknown> => JSON.parse((await Storage.getItem(RESTARTS)) ?? "null");

afterEach(async () => {
  await settle();
  Object.assign(runtime, REAL);
  showMain();
  restarting.set(false);
  restartAsked.set(false);
  patience.away = 10 * 1000;
  patience.asked = 3 * 1000;
  // What stands is the last test's doing: a new one starts with nothing going on, as a run does.
  updateState.set({ phase: "idle", kind: null, version: null, url: null, received: 0, total: null, failed: null });
  await Storage.removeItem(RESTARTS);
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
    ...asking,
    download: async (onProgress) => {
      given.tell = onProgress ?? undefined;
      await waiting;
    },
  });

  const flow = checkForUpdates(false).finally(() => finish());
  // The check at the start said nothing while it looked: it is the download that shows.
  for (let tries = 0; tries < 50 && updateState().phase !== "downloading"; tries++) await settle();
  expect(updateState().phase).toBe("downloading");
  expect(busy()).toBe(true);
  expect(updateLine()).toBe("Downloading version 1.2.0");

  // Without the whole: nothing is said of how far it is (the sidebar's bar sweeps on its own). With it: its share, told at the most ten times a second.
  given.tell?.({ received: 3 * 1048576 });
  expect(updateState()).toMatchObject({ received: 3 * 1048576, total: null });
  expect(updateMeasure()).toBe("");
  given.tell?.({ received: 25, total: 100 });
  expect(updateMeasure()).toBe("");
  await new Promise((resolve) => setTimeout(resolve, 130));
  given.tell?.({ received: 50, total: 100 });
  expect(updateMeasure()).toBe("50%");

  finish();
  await flow;

  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", version: "1.2.0" });
  expect(busy()).toBe(false);
  // With the window open the change waits: nothing restarts the app on its own.
  expect(updateLine()).toBe("Version 1.2.0 is downloaded and takes effect after a restart.");

  // By hand, from the window: the run that follows comes back with the window shown. What came was unpacked when it was found: the restart is only a restart, made once nothing has been held.
  asked = [];
  await restartToUpdate();
  expect(asked).toEqual([...QUIET, "restart"]);
  expect(await Storage.getItem(WINDOW)).toBe("shown");
  expect(await restarts()).toEqual({ into: "1.2.0", restarts: 1 });
});

(UPDATES ? test : test.skip)("with the window away the app is started again once nothing has been held for three asks in a row, and the run that follows starts with the window away", async () => {
  hideMain();
  steer({ ...change, ...finds, ...asking });
  // Held at the second ask, after one that found nothing: the quiet asks are counted from again.
  held = ["", "EarBuddy/EarBuddy.exe", "", "", ""];
  await checkForUpdates(false);
  // Unpacked once, to wait for the end of the run: that end, and only it, puts the update in place.
  expect(asked).toEqual(["waits for the end", "nothing held", "held: EarBuddy/EarBuddy.exe", "nothing held", "nothing held", "nothing held", "restart"]);
  expect(restarting()).toBe(true);
  // What the next run reads: once.
  expect(await Storage.getItem(WINDOW)).toBe("away");
  expect(await windowBeforeUpdate()).toBe("away");
  expect(await windowBeforeUpdate()).toBe(null);
  // Kept for the run that follows: were it still this version, that would be one restart that did not put the update in place.
  expect(await restarts()).toEqual({ into: "1.2.0", restarts: 1 });
});

(UPDATES ? test : test.skip)("where something is held for as long as the app waits, the update waits for the person instead; no restart is noted", async () => {
  hideMain();
  patience.away = 350;
  steer({ ...change, ...finds, held: () => "EarBuddy/EarBuddy.exe" });
  await checkForUpdates(false);
  // What was unpacked still waits for the end of the run, as it does with the window up.
  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", version: "1.2.0" });
  expect(restarting()).toBe(false);
  expect(await Storage.getItem(WINDOW)).toBe(null);
  expect(await restarts()).toBe(null);
});

(UPDATES ? test : test.skip)("asked for twice at once, the app is started again the once, and one restart is noted", async () => {
  showMain();
  steer({ ...change, ...finds, ...asking });
  await checkForUpdates(false);
  asked = [];
  await Promise.all([restartToUpdate(), restartToUpdate()]);
  expect(asked.filter((word) => word === "restart")).toEqual(["restart"]);
  expect(await restarts()).toEqual({ into: "1.2.0", restarts: 1 });
});

(UPDATES ? test : test.skip)("restarts that did not put the update in place are counted; after two the update is said not to come, with where to get it by hand", async () => {
  // A run that started again into the new version once, and is still the old one.
  await Storage.setItem(RESTARTS, JSON.stringify({ into: NEWER.version, restarts: 1 }));
  hideMain();
  steer({ ...change, ...finds, ...asking });
  await checkForUpdates(false);
  // Once more, on the app's own.
  expect(asked).toEqual(["waits for the end", ...QUIET, "restart"]);
  expect(await restarts()).toEqual({ into: NEWER.version, restarts: 2 });

  // The run that follows, still the old one: nothing is downloaded, and the person is told where to get it by hand.
  asked = [];
  await checkForUpdates(true);
  expect(asked).toEqual([]);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "install", version: NEWER.version });
  expect(updateLine()).toBe("Could not install the update automatically. Please download the installer on GitHub.");
  // Nothing waits to be put in place by a restart, and the app is not restarted into it.
  await restartToUpdate();
  expect(asked).toEqual([]);

  // Another version is begun with, as no restart was made into it.
  restarting.set(false);
  steer({ ...change, ...asking, check: async () => ({ ...NEWER, version: "1.2.1" }) });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end", ...QUIET, "restart"]);
  expect(await restarts()).toEqual({ into: "1.2.1", restarts: 1 });
});

/** A port whose every look counts and then waits until the test lets it go; each `steer()` makes a new wait. */
function heldPort(): { steer: () => void; looks: () => number; letGo: () => void } {
  let looks = 0;
  let open: (() => void) | null = null;
  const make = () => {
    const gate = new Promise<void>((resolve) => (open = resolve));
    steer({ check: async () => (looks++, await gate, null), checkPackage: async () => null });
  };
  return { steer: make, looks: () => looks, letGo: () => open?.() };
}

(UPDATES ? test : test.skip)("presses in a row are one look: the button is busy from the first, a press that comes meanwhile makes nothing, and it is free again as the look ends", async () => {
  const held: ReturnType<typeof heldPort> = heldPort();
  held.steer();
  const first = checkForUpdates(true);
  // From the press, before anything is answered.
  expect(updateState().phase).toBe("checking");
  expect(busy()).toBe(true);
  // The second press, and a look of the app's own meanwhile: neither is made.
  expect(await checkForUpdates(true)).toBe("answered");
  expect(await checkForUpdates(false)).toBe("answered");
  expect(held.looks()).toBe(1);
  held.letGo();
  await first;
  // The look ended: free, and what it found is said.
  expect(busy()).toBe(false);
  expect(updateState().phase).toBe("current");
  // A press that comes now is a new look.
  held.steer();
  const again = checkForUpdates(true);
  expect(held.looks()).toBe(2);
  held.letGo();
  await again;
  expect(busy()).toBe(false);
});

(UPDATES ? test : test.skip)("a look pressed for while one of the app's own is going on is not turned away: it is shown as looking from the press, and made once that one has ended", async () => {
  const held: ReturnType<typeof heldPort> = heldPort();
  held.steer();
  const own = checkForUpdates(false);
  await settle();
  // A look nobody asked for shows nothing while it looks.
  expect(updateState().phase).toBe("idle");
  expect(busy()).toBe(false);
  const pressed = checkForUpdates(true);
  // Taken at the press, though nothing can be looked for until the other has ended.
  expect(updateState().phase).toBe("checking");
  expect(busy()).toBe(true);
  expect(await checkForUpdates(false)).toBe("answered");
  held.letGo();
  await Promise.all([own, pressed]);
  // The app's own look, then the person's.
  expect(held.looks()).toBe(2);
  expect(updateState().phase).toBe("current");
});

(UPDATES ? test : test.skip)("asked for again while the restart is waited for, it is not asked for twice; where the app was not started again, the ask is over and it is free again", async () => {
  showMain();
  updateState.set({ phase: "ready", kind: "app", version: "1.2.0", url: null, received: 0, total: null, failed: null });
  patience.asked = 300;
  // Something holds the files for as long as the app waits: the restart is not made.
  steer({ held: () => "EarBuddy/EarBuddy.exe", restart: () => void asked.push("restart") });
  expect(restartAsked()).toBe(false);
  const flow = restartToUpdate();
  expect(restartAsked()).toBe(true);
  // The second press, meanwhile: nothing twice.
  await restartToUpdate();
  await flow;
  expect(asked).toEqual([]);
  expect(restarting()).toBe(false);
  expect(restartAsked()).toBe(false);
  // Free again: asked for once more, and made.
  steer({ ...asking, restart: () => void asked.push("restart") });
  await restartToUpdate();
  expect(asked).toEqual([...QUIET, "restart"]);
  expect(restarting()).toBe(true);
});

(UPDATES ? test : test.skip)("a change that cannot be made to wait is said, with where to get it by hand", async () => {
  hideMain();
  steer({
    ...finds,
    download: async () => undefined,
    installOnQuit: async () => {
      throw new Error("locked");
    },
  });
  await checkForUpdates(false);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "install", version: "1.2.0" });
  expect(updateLine()).toBe("Could not install the update automatically. Please download the installer on GitHub.");
  // Nothing waits to be put in place by a restart, and the app is not restarted into it.
  await restartToUpdate();
  expect(await Storage.getItem(WINDOW)).toBe(null);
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
  expect(updateLine()).toBe("Update check failed. Check your connection or try again later.");

  // Never reaching GitHub is told apart for what it was, but said as the one failure a look is: one word, and one thing to do about it.
  steer({ check: async () => {
    throw new Error("https://github.com/devyujie/earbuddy/releases/latest/download/latest.json: timeout: connect");
  } });
  await checkForUpdates(true);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "unreached" });
  expect(updateLine()).toBe("Update check failed. Check your connection or try again later.");
  expect(unreached(new Error("io: 远程主机强迫关闭了一个现有的连接。 (os error 10054)"))).toBe(true);
  expect(unreached(new Error("https://github.com/x/latest.json: HTTP status 404"))).toBe(false);
});

(UPDATES ? test : test.skip)("a look that finds the update which already waits leaves it as it is", async () => {
  // The window is open, as this one is while the app is looked at.
  showMain();
  steer({ ...change, ...finds });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end"]);

  // Asked for from the settings page: the same version is not downloaded and unpacked a second time, and it is said to wait still.
  await checkForUpdates(true);
  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", version: "1.2.0" });
  expect(updateLine()).toBe("Version 1.2.0 is downloaded and takes effect after a restart.");

  // Another version is gone on with.
  asked = [];
  steer({ ...change, check: async () => ({ ...NEWER, version: "1.2.1" }) });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", version: "1.2.1" });
});

(UPDATES ? test : test.skip)("a version that cannot be installed from here is said, and where it is got", async () => {
  steer({ check: async () => ({ ...NEWER, canInstall: false }) });
  await checkForUpdates(false);
  expect(updateState()).toMatchObject({ phase: "manual", version: "1.2.0", url: NEWER.url });
  expect(updateLine()).toBe("Version 1.2.0 is out; get it on GitHub.");
  // Nothing was downloaded: no restart puts anything in place.
  await restartToUpdate();
});

(UPDATES ? test : test.skip)("a download that does not go through is said, with the version it was of", async () => {
  steer({ ...finds, download: async () => {
    throw new Error("cut");
  } });
  await checkForUpdates(true);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "download", version: "1.2.0" });
  expect(updateLine()).toBe("Update download did not complete. Please try again later.");
});

/** A newer package of the code, as the runtime's check reports one the app that is installed can run. */
const PACKAGE = { version: "1.2.1", build: 8 };

/** A newer app is taken before a newer package of its code: the package is not so much as looked for. */
(UPDATES ? test : test.skip)("a newer app is taken before a newer package of the code", async () => {
  showMain();
  steer({ ...change, ...finds, checkPackage: async () => {
    asked.push("package looked for");
    return PACKAGE;
  } });
  await checkForUpdates(false);
  expect(asked).toEqual(["waits for the end"]);
  expect(updateState()).toMatchObject({ phase: "ready", kind: "app", version: "1.2.0" });
});

(UPDATES ? test : test.skip)("where no newer app is, a newer package of the code is downloaded as it is, and the restart goes into it", async () => {
  showMain();
  steer({
    ...change,
    check: async () => null,
    checkPackage: async () => {
      asked.push("package looked for");
      return PACKAGE;
    },
    downloadPackage: async () => void asked.push("package downloaded"),
    restartInto: () => void asked.push("restarts into the package"),
  });
  await checkForUpdates(false);
  // Nothing is unpacked: a package is run by the next start, and the app that is installed stays.
  expect(asked).toEqual(["package looked for", "package downloaded"]);
  expect(updateState()).toMatchObject({ phase: "ready", kind: "package", version: "1.2.1" });
  expect(updateLine()).toBe("Version 1.2.1 is downloaded and takes effect after a restart.");

  asked = [];
  await restartToUpdate();
  expect(asked).toEqual(["restarts into the package"]);
  // The run that follows comes back with the window as it stood, as after a restart into an app.
  expect(await Storage.getItem(WINDOW)).toBe("shown");
});

(UPDATES ? test : test.skip)("with the window away, a package starts the app again on its own once nothing has been held", async () => {
  hideMain();
  steer({
    ...change,
    ...asking,
    check: async () => null,
    checkPackage: async () => PACKAGE,
    downloadPackage: async () => undefined,
    restartInto: () => void asked.push("restarts into the package"),
  });
  await checkForUpdates(false);
  expect(asked).toEqual([...QUIET, "restarts into the package"]);
  expect(restarting()).toBe(true);
});

(UPDATES ? test : test.skip)("a package that waits goes on waiting under a look that finds nothing else; a look that finds nothing at all says so when asked", async () => {
  showMain();
  steer({ ...change, check: async () => null, checkPackage: async () => PACKAGE, downloadPackage: async () => undefined });
  await checkForUpdates(false);
  asked = [];
  // Found again, it is not downloaded a second time.
  await checkForUpdates(false);
  await checkForUpdates(true);
  expect(asked).toEqual([]);
  expect(updateState()).toMatchObject({ phase: "ready", kind: "package", version: "1.2.1" });

  steer({ check: async () => null, checkPackage: async () => null });
  await checkForUpdates(true);
  expect(updateState().phase).toBe("current");
  await checkForUpdates(false);
  expect(updateState().phase).toBe("idle");
});

(UPDATES ? test : test.skip)("a package that does not come is said, as a download that did not go through", async () => {
  steer({
    check: async () => null,
    checkPackage: async () => PACKAGE,
    downloadPackage: async () => {
      throw new Error("package refused");
    },
  });
  await checkForUpdates(true);
  expect(updateState()).toMatchObject({ phase: "failed", failed: "download", kind: "package", version: "1.2.1" });
  expect(updateLine()).toBe("Update download did not complete. Please try again later.");
});

(UPDATES ? test : test.skip)("the lines read in Chinese too", async () => {
  await save({ language: "zh" });
  const state = { ...updateState(), version: "1.2.0", received: 0, total: 100 };
  expect(updateLine({ ...state, phase: "checking" })).toBe("正在检查更新…");
  expect(updateLine({ ...state, phase: "downloading" })).toBe("正在下载新版本 1.2.0");
  expect(updateLine({ ...state, phase: "ready" })).toBe("新版本 1.2.0 已下载，重启后生效。");
  expect(updateLine({ ...state, phase: "ready" }, true)).toBe("新版本 1.2.0 已下载");
  expect(updateLine({ ...state, phase: "current" })).toBe("已是最新版本。");
  expect(updateLine({ ...state, phase: "manual" })).toBe("有新版本 1.2.0，请到 GitHub 下载。");
  expect(updateLine({ ...state, phase: "manual" }, true)).toBe("有新版本 1.2.0");
  expect(updateLine({ ...state, phase: "failed", failed: "check" })).toBe("检查更新失败，请检查网络或稍后再试。");
  expect(updateLine({ ...state, phase: "failed", failed: "unreached" })).toBe("检查更新失败，请检查网络或稍后再试。");
  expect(updateLine({ ...state, phase: "failed", failed: "download" })).toBe("更新包下载未完成，请稍后重试。");
  expect(updateLine({ ...state, phase: "failed", failed: "install" })).toBe("未能完成自动更新，请前往 GitHub 下载安装包。");
  expect(updateMeasure({ ...state, phase: "downloading", received: 50 })).toBe("50%");
  expect(updateMeasure({ ...state, phase: "downloading", received: 3 * 1048576 + 50000, total: null })).toBe("");
  expect(updateMeasure({ ...state, phase: "ready", received: 50 })).toBe("");
  await save({ language: "system" });
});
