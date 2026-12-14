import { Storage, computed, effect, openUrl, signal } from "nsh";
import { Application } from "nsh/desktop";
import { System } from "earbuddy-native";
import { checkForPackage, checkForUpdate, downloadPackage, downloadUpdate, installOnQuit, restartToPackage, type AppUpdate, type PackageUpdate, type UpdateCheckOptions, type UpdateProgress } from "nsh/updater";
import { zh } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { mainShown } from "./app";
import { settings } from "./settings";

/**
 * The app's update. A look is taken at the start of a run and again while
 * the app runs. A newer version of the whole app that can be installed from
 * here is taken first: it is downloaded and unpacked at once, to be put in
 * place by the end of the run. Where there is none, a newer package of the
 * app's code alone is (an OTA update): it is downloaded too, and the next
 * start runs it; the app that is installed stays what it is. With the window
 * away the app starts again as soon as nothing holds the files the whole
 * app's change renames; with the window up it waits for the person to say
 * when. The sidebar and the settings page read `updateState` for what to
 * say.
 */

/** What of the app is newer: the whole app, or a package of its code. */
export type UpdateKind = "app" | "package";

/** What the runtime does for an update. */
export interface UpdatePort {
  /** Asks the source in `nsh.json` for a newer version of the app. */
  check(options?: UpdateCheckOptions | null): Promise<AppUpdate | null>;
  /** Downloads what the last check found, telling `onProgress` as bytes arrive. */
  download(onProgress?: ((progress: UpdateProgress) => void) | null): Promise<void>;
  /** Unpacks what was downloaded and checks it: whatever ends this run from then on puts it in place. */
  installOnQuit(): Promise<void>;
  /** Starts the app again: this run ends, which puts the update in place. */
  restart(): void;
  /** The files the change renames that could not be renamed now, apart in `; `; empty where the change could be made now. */
  held(): string;
  /** Asks the source for a newer package of the app's code, which the app that is installed can run. */
  checkPackage(options?: { locale?: string } | null): Promise<PackageUpdate | null>;
  /** Downloads the package the last check found, telling `onProgress` as bytes arrive. */
  downloadPackage(onProgress?: ((progress: UpdateProgress) => void) | null): Promise<void>;
  /** Starts the app again into the package that was downloaded: this run ends, the next one runs it. */
  restartInto(): void;
}

/**
 * The runtime's updater. The flow goes through it, so a test puts its own
 * here before one starts.
 */
export const runtime: UpdatePort = {
  check: checkForUpdate,
  download: downloadUpdate,
  installOnQuit,
  restart: () => void Application.restart(),
  held: () => System.updateHeld(),
  checkPackage: (options) => checkForPackage(options),
  downloadPackage,
  restartInto: () => void restartToPackage(),
};

/** Where the update stands. */
export type UpdatePhase =
  /** Nothing going on, and nothing to say. */
  | "idle"
  /** Looking for a newer version because the person asked. */
  | "checking"
  /** A newer version is being downloaded. */
  | "downloading"
  /** It is downloaded, and the end of this run puts it in place. */
  | "ready"
  /** The person asked, and this is the newest version. */
  | "current"
  /** A newer version is out, and cannot be installed from here. */
  | "manual"
  /** A look, a download or the change itself did not go through. */
  | "failed";

export interface UpdateState {
  phase: UpdatePhase;
  /** What was found newer: the whole app, or a package of its code; `null` until something is. */
  kind: UpdateKind | null;
  /** The version that was found; `null` until one is. */
  version: string | null;
  /** Where it is got by hand; `null` where the app can install it. */
  url: string | null;
  /** What the download has received so far, and all of it once that is known. */
  received: number;
  total: number | null;
  /** What did not go through: a look (the source not reached, or it refused), a download, or the change. */
  failed: "unreached" | "check" | "download" | "install" | null;
}

/** How a look ended: the source answered, or it did not. */
export type Answer = "answered" | "unanswered";

const NONE: UpdateState = { phase: "idle", kind: null, version: null, url: null, received: 0, total: null, failed: null };

/** Where the update stands. */
export const updateState = signal<UpdateState>(NONE);

/** Whether the person has just asked for the restart into the update and it is not made yet. It can take a moment (something may still hold the files): the buttons stand busy meanwhile, and ask but once. */
export const restartAsked = signal(false);

/** Milliseconds after the start before the first look, with the window and the tray up. */
const START_DELAY_MS = 2000;

/** Milliseconds at the least between two words of a download's progress. */
const PROGRESS_MS = 100;

/** Milliseconds between two looks while the app runs: three hours (until 2026-12-14 six). */
const AGAIN_MS = 3 * 60 * 60 * 1000;

/** Whether the setting has the app look for an update. */
const looking = computed(() => settings().checkUpdates);

/**
 * Set just before a restart into an update, with how the window stood: the
 * run that follows comes back the same way, whatever the settings would have
 * it do at a start.
 */
const WINDOW = "earbuddy.updateWindow.v1";

/**
 * The version the app last restarted into, with how many times it did. A run
 * that finds itself still another version counts them as restarts that did
 * not put the update in place.
 */
const RESTARTS = "earbuddy.updateRestarts.v1";

/**
 * Restarts into one version that did not put it in place, on the app's own
 * and at the person's word, after which the app gives up on it and says
 * where to get it by hand: its files cannot be renamed on this machine the
 * way things stand.
 */
const MOST_RESTARTS = 2;

/**
 * How long at the most the app waits for nothing to be held before it starts
 * again: with the window away, where nothing shows the wait; asked for from
 * the window, where the person is. A test shortens them.
 */
export const patience = { away: 10 * 1000, asked: 3 * 1000 };

/** Milliseconds between two asks of what is held. */
const HELD_EVERY_MS = 100;

/** Asks in a row that have to find nothing held: what holds a file comes and goes in moments, so one answer is not taken for it. */
const QUIET_ASKS = 3;

/** Whether the app is starting again already: whatever asks for it again is answered by nothing, as one run ends the once. */
export const restarting = signal(false);

/** Whether a look or a download is going on, when none other can start. */
export const busy = (): boolean => updateState().phase === "checking" || updateState().phase === "downloading";

/**
 * Whether a failed request is of never reaching the source: no way to it, no
 * answer in time, or a connection closed on the way. What the source said
 * once reached, it answered, whatever it went on to say.
 */
export const unreached = (error: unknown): boolean => /timeout|connect|unreachable|dns|no route|network|os error 100(4[0-9]|5[0-9]|6[0-9])/i.test(String(error));

/**
 * Looks for a newer version and, where there is one that can be installed
 * from here, downloads it and has it wait for the end of this run. Says
 * whether the source answered.
 *
 * `asked` is the person's check, from the about page: it is shown while it
 * looks, and it says when the app is the newest version or the source does
 * not answer. A look nobody asked for says nothing until there is an update,
 * and leaves what was said before when it gets no answer.
 *
 * One look goes on at a time. A second of the app's own is not made while
 * one is, and neither is a second of the person's (the first has the button
 * busy from the moment it is pressed). A look the person asks for while one
 * of the app's own is going on is not turned away either: it is shown as
 * looking from the press, and made as soon as the other has ended (unless
 * what that one found is on its way already).
 */
export function checkForUpdates(asked: boolean): Promise<Answer> {
  if (!UPDATES || busy()) return Promise.resolve("answered");
  if (inFlight !== null && !asked) return Promise.resolve("answered");
  // Taken from the press, whatever it has to wait for.
  if (asked && inFlight !== null) updateState.set({ ...NONE, phase: "checking" });
  const turn = (async (): Promise<Answer> => {
    while (inFlight !== null) await inFlight;
    if (busy()) return "answered";
    return look(asked);
  })();
  const flow = turn.finally(() => {
    inFlight = null;
  });
  inFlight = flow;
  return flow;
}

/** The look going on, whoever started it. */
let inFlight: Promise<Answer> | null = null;

/** The look itself, as `checkForUpdates` lets one go at a time. */
async function look(asked: boolean): Promise<Answer> {
  // The update that waits for the end of this run already, if one does: found again, it needs nothing more.
  const waiting = updateState().phase === "ready" ? updateState().version : null;
  if (asked) updateState.set({ ...NONE, phase: "checking" });
  // The requests go where Windows sends its web traffic, which it may have been told since the last look.
  try {
    System.followProxy();
  } catch (error) {
    console.warn("update: proxy not followed", error);
  }
  let answer: AppUpdate | null;
  try {
    // In the language the app shows, for the manifest's notes in it.
    answer = await runtime.check({ locale: zh() ? "zh-CN" : "en" });
  } catch (error) {
    console.warn("update: not checked", error);
    if (asked) updateState.set({ ...NONE, phase: "failed", failed: unreached(error) ? "unreached" : "check" });
    return "unanswered";
  }
  if (answer !== null) {
    const found: AppUpdate = answer;
    const at = (patch: Partial<UpdateState>): UpdateState => ({ ...NONE, kind: "app", version: found.version, ...patch });
    if (!found.canInstall) {
      updateState.set(at({ phase: "manual", url: found.url }));
      return "answered";
    }
    // Restarted for this version as often as the app does, and it took its place none of those times: said, with where to get it by hand, and not downloaded again.
    if ((await restartsInto(found.version)) >= MOST_RESTARTS) {
      updateState.set(at({ phase: "failed", failed: "install", url: `${REPO}/releases` }));
      return "answered";
    }
    if (found.version === waiting) {
      updateState.set(at({ phase: "ready" }));
      return "answered";
    }
    return takeUpdate("app", found.version, at);
  }
  // No newer app: a newer package of the app's code, which the app that is installed can run.
  let pack: PackageUpdate | null;
  try {
    pack = await runtime.checkPackage({ locale: zh() ? "zh-CN" : "en" });
  } catch (error) {
    // The source answered about the app, so it is reached: a package it does not speak of is taken as none.
    console.warn("update: no package looked for", error);
    pack = null;
  }
  if (pack === null) {
    // A package that waits from a look before goes on waiting: a newer app there is not.
    const kept = updateState();
    updateState.set(kept.phase === "ready" && kept.kind === "package" ? kept : asked ? { ...NONE, phase: "current" } : NONE);
    return "answered";
  }
  const found: PackageUpdate = pack;
  const at = (patch: Partial<UpdateState>): UpdateState => ({ ...NONE, kind: "package", version: found.version, ...patch });
  if (found.version === waiting) {
    updateState.set(at({ phase: "ready" }));
    return "answered";
  }
  return takeUpdate("package", found.version, at);
}

/**
 * Downloads what was found and has it wait for the end of this run. With
 * the window away there is nothing to interrupt: the app starts again right
 * away. With the window up the person says when.
 */
async function takeUpdate(kind: UpdateKind, version: string, at: (patch: Partial<UpdateState>) => UpdateState): Promise<Answer> {
  updateState.set(at({ phase: "downloading" }));
  try {
    // The interface is told often enough to see the bar move, not as often as the bytes come; the last byte always is.
    let told = 0;
    const onProgress = (progress: UpdateProgress) => {
      const now = Date.now();
      if (progress.total && progress.received < progress.total && now - told < PROGRESS_MS) return;
      told = now;
      updateState.set(at({ phase: "downloading", received: progress.received, total: progress.total ?? null }));
    };
    if (kind === "app") await runtime.download(onProgress);
    else await runtime.downloadPackage(onProgress);
  } catch (error) {
    console.warn("update: not downloaded", error);
    updateState.set(at({ phase: "failed", failed: "download" }));
    return "answered";
  }
  if (mainShown() === false) await changeWithoutWindow(kind, at, version);
  else await readied(kind, at);
  return "answered";
}

/** Restarts into `version` that did not put it in place, as the note kept across runs says of them; none where it says nothing. */
const restartsInto = async (version: string): Promise<number> => {
  let note: Record<string, unknown> | null = null;
  try {
    note = JSON.parse((await Storage.getItem(RESTARTS)) ?? "null");
  } catch (error) {
    console.warn("update: not read", error);
  }
  return note?.into === version && typeof note.restarts === "number" ? note.restarts : 0;
};

/**
 * Asks of the system, until `QUIET_ASKS` answers in a row find nothing held
 * or `limit` milliseconds have passed. What stands in the change's way comes
 * and goes in moments (security software looking a program's files over), so
 * one answer alone is not taken for it. Says whether nothing was held.
 */
async function released(limit: number): Promise<boolean> {
  const started = Date.now();
  let calm = 0;
  let held = "";
  while (calm < QUIET_ASKS && Date.now() - started < limit) {
    let found = "";
    try {
      found = runtime.held();
    } catch (error) {
      // Not asked: the change is made as if nothing were held, as it was before anyone could ask.
      console.warn("update: not asked", error);
    }
    calm = found === "" ? calm + 1 : 0;
    if (found !== "") held = found;
    if (calm < QUIET_ASKS) await new Promise((resolve) => setTimeout(resolve, HELD_EVERY_MS));
  }
  if (held !== "") console.info(`update: ${Date.now() - started} ms behind files held: ${held}`);
  return calm >= QUIET_ASKS;
}

/** Whether the restart is being noted this moment: a second ask finds it so, and does not note one more restart. */
let concluding = false;

/**
 * Notes the restart and starts the app again: of the whole app, which puts
 * `version` in place, or into the package that waits; the run that follows
 * comes back with the window as it stood. Waits first, as [`released`] says,
 * for nothing to be held. `onItsOwn` is a restart nobody asked for: where it
 * cannot be noted, the app is not started again, since no run would then know
 * that a restart into `version` was made already.
 */
async function startAgain(kind: UpdateKind, version: string, limit: number, onItsOwn: boolean): Promise<void> {
  if (!(await released(limit)) || restarting() || concluding) return;
  concluding = true;
  const noted = await noteRestart(version);
  if (restarting() || (onItsOwn && !noted)) {
    concluding = false;
    return;
  }
  restarting.set(true);
  concluding = false;
  try {
    if (kind === "app") runtime.restart();
    else runtime.restartInto();
  } catch (error) {
    console.warn("update: not restarted", error);
  }
}

/**
 * Kept before a restart into `version`: how the window stood, for the run
 * that follows to come back the same way, and that one more restart into
 * `version` was made, for a run that finds itself still another version.
 * Says whether it is kept.
 */
const noteRestart = async (version: string): Promise<boolean> => {
  try {
    const count = JSON.stringify({ into: version, restarts: (await restartsInto(version)) + 1 });
    const shown = mainShown() === true ? "shown" : "away";
    await Storage.setItem(RESTARTS, count);
    await Storage.setItem(WINDOW, shown);
    return true;
  } catch (error) {
    console.warn("update: not kept", error);
    return false;
  }
};

/**
 * With the window away: has the update unpacked and, once nothing holds the
 * files the change renames, starts the app again, which puts it in place;
 * the run that follows comes back with the window away. Where something is
 * still held after the wait, the update waits for the person instead.
 */
async function changeWithoutWindow(kind: UpdateKind, at: (patch: Partial<UpdateState>) => UpdateState, version: string): Promise<void> {
  if (!(await readied(kind, at))) return;
  await startAgain(kind, version, patience.away, true);
}

/**
 * Has what was downloaded ready, and says it is: the whole app unpacked and
 * checked, to be put in place at the end of this run; a package as it came,
 * which the next start runs. Where the unpacking does not go through, it is
 * said, with where to get it by hand, and the answer is `false`.
 */
async function readied(kind: UpdateKind, at: (patch: Partial<UpdateState>) => UpdateState): Promise<boolean> {
  if (kind === "app") {
    try {
      // Unpacked and checked now; from here whatever ends this run puts it in place, and a restart is only a restart.
      await runtime.installOnQuit();
    } catch (error) {
      console.warn("update: not readied", error);
      updateState.set(at({ phase: "failed", failed: "install", url: `${REPO}/releases` }));
      return false;
    }
  }
  updateState.set(at({ phase: "ready" }));
  return true;
}

/**
 * Looks once at the start and again while the app runs, until what it
 * returns is called. After a look that got no answer the next comes soon,
 * then later and later: the network may still be coming up after a sign-in.
 */
export function startUpdateChecks(): () => void {
  let wait = START_DELAY_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  const look = async () => {
    // While an update waits for the person, there is nothing a look could add.
    if (updateState().phase !== "ready") {
      const answer = await checkForUpdates(false);
      wait = answer === "unanswered" ? Math.min(wait * 4, AGAIN_MS) : AGAIN_MS;
    }
    if (!stopped) timer = setTimeout(() => void look(), wait);
  };
  timer = setTimeout(() => void look(), wait);
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  };
}

/** Looks for an update while the setting says so. Call once, in the app root. */
export function followUpdateChecks(): void {
  if (!UPDATES) return;
  effect(() => (looking() ? startUpdateChecks() : undefined));
}

/** How the window stood before a restart into an update. */
export type WindowKept = "shown" | "away";

/**
 * How the window stood before the restart into the update this run follows:
 * `null` at any other start. Read once; the note is used up.
 */
export async function windowBeforeUpdate(): Promise<WindowKept | null> {
  try {
    const kept = await Storage.getItem(WINDOW);
    if (kept !== "shown" && kept !== "away") return null;
    await Storage.removeItem(WINDOW);
    return kept;
  } catch (error) {
    console.warn("update: not read", error);
    return null;
  }
}

/**
 * Restarts the app with the update that waits, if one does. The update was
 * unpacked when it was found: the end of this run puts it in place, and the
 * run that follows comes back with the window as it stood. Asked for by the
 * person, the app goes after a short wait where something still holds the
 * files; that wait is shown (`restartAsked`), and a second press meanwhile
 * asks for nothing twice. Where the app was not started again after the
 * wait, the ask is over: it can be made again.
 */
export async function restartToUpdate(): Promise<void> {
  const { kind, version } = updateState();
  if (!UPDATES || updateState().phase !== "ready" || kind === null || version === null || restartAsked()) return;
  restartAsked.set(true);
  try {
    await startAgain(kind, version, patience.asked, false);
  } finally {
    if (!restarting()) restartAsked.set(false);
  }
}

/** Opens where a version is got by hand. */
export async function getUpdate(): Promise<void> {
  try {
    await openUrl(updateState().url ?? `${REPO}/releases`);
  } catch (error) {
    console.warn("link:", error);
  }
}
