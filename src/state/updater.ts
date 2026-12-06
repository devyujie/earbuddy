import { Storage, appInfo, computed, effect, openUrl, signal } from "nsh";
import { System } from "earbuddy-native";
import { checkForUpdate, downloadUpdate, installAndRestart, installOnQuit, type AppUpdate, type UpdateCheckOptions, type UpdateProgress } from "nsh/updater";
import { zh } from "../lib/i18n";
import { UPDATES } from "../lib/features";
import { REPO } from "../lib/repo";
import { mainShown } from "./app";
import { settings } from "./settings";

/**
 * The app's update. A look is taken at the start of a run and again while
 * the app runs; a newer version that can be installed from here is
 * downloaded right away and waits for the end of the run, which puts it in
 * place. The sidebar and the settings page read `updateState` for what to
 * say.
 */

/** What the runtime does for an update. */
export interface UpdatePort {
  /** Asks the source in `nsh.json` for a newer version. */
  check(options?: UpdateCheckOptions | null): Promise<AppUpdate | null>;
  /** Downloads what the last check found, telling `onProgress` as bytes arrive. */
  download(onProgress?: ((progress: UpdateProgress) => void) | null): Promise<void>;
  /** Has what was downloaded put in place when the app quits. */
  installOnQuit(): Promise<void>;
  /** Has it put in place now, and starts the app again. */
  installAndRestart(): Promise<void>;
}

/**
 * The runtime's updater. The flow goes through it, so a test puts its own
 * here before one starts.
 */
export const runtime: UpdatePort = { check: checkForUpdate, download: downloadUpdate, installOnQuit, installAndRestart };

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

const NONE: UpdateState = { phase: "idle", version: null, url: null, received: 0, total: null, failed: null };

/** Where the update stands. */
export const updateState = signal<UpdateState>(NONE);

/** Milliseconds after the start before the first look, with the window and the tray up. */
const START_DELAY_MS = 2000;

/** Milliseconds at the least between two words of a download's progress. */
const PROGRESS_MS = 100;

/** Milliseconds between two looks while the app runs. */
const AGAIN_MS = 6 * 60 * 60 * 1000;

/** Whether the setting has the app look for an update. */
const looking = computed(() => settings().checkUpdates);

/**
 * Set just before a restart into an update, with how the window stood: the
 * run that follows comes back the same way, whatever the settings would have
 * it do at a start.
 */
const WINDOW = "earbuddy.updateWindow.v1";

/**
 * The version the app had when it last restarted on its own to update. A run
 * that finds its own version here did not come out of that restart: the
 * update then waits for the run to end, and is never restarted for again.
 */
const LEFT = "earbuddy.updateLeft.v1";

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
 * `asked` is the person's check, from the settings page: it is shown while
 * it looks, and it says when the app is the newest version or the source
 * does not answer. A look nobody asked for says nothing until there is an
 * update, and leaves what was said before when it gets no answer.
 */
export async function checkForUpdates(asked: boolean): Promise<Answer> {
  if (!UPDATES || busy()) return "answered";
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
  if (answer === null) {
    updateState.set(asked ? { ...NONE, phase: "current" } : NONE);
    return "answered";
  }
  const found: AppUpdate = answer;
  if (!found.canInstall) {
    updateState.set({ ...NONE, phase: "manual", version: found.version, url: found.url });
    return "answered";
  }
  const at = (patch: Partial<UpdateState>): UpdateState => ({ ...NONE, version: found.version, ...patch });
  updateState.set(at({ phase: "downloading" }));
  try {
    // The interface is told often enough to see the bar move, not as often as the bytes come; the last byte always is.
    let told = 0;
    await runtime.download((progress) => {
      const now = Date.now();
      if (progress.total && progress.received < progress.total && now - told < PROGRESS_MS) return;
      told = now;
      updateState.set(at({ phase: "downloading", received: progress.received, total: progress.total ?? null }));
    });
  } catch (error) {
    console.warn("update: not downloaded", error);
    updateState.set(at({ phase: "failed", failed: "download" }));
    return "answered";
  }
  try {
    // Unpacked and checked now; from here the run's end, or a restart, puts it in place.
    await runtime.installOnQuit();
  } catch (error) {
    console.warn("update: not readied", error);
    updateState.set(at({ phase: "failed", failed: "install", url: `${REPO}/releases` }));
    return "answered";
  }
  updateState.set(at({ phase: "ready" }));
  // With the window away there is nothing to interrupt: the change is made at once, and the app comes back as it was.
  if (mainShown() === false) await restartWithUpdate(true);
  return "answered";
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

/** Restarts the app with the update that waits, if one does. */
export async function restartToUpdate(): Promise<void> {
  if (!UPDATES || updateState().phase !== "ready") return;
  await restartWithUpdate(false);
}

/**
 * Replaces the app with the update and starts it again.
 *
 * `own` is the restart the app decided on, with the window away. Such a run
 * leaves the version it had: a run that finds its own version there did not
 * come out of that restart, and never restarts for the same update again.
 * Every restart leaves how the window stood, for the run that follows.
 */
async function restartWithUpdate(own: boolean): Promise<void> {
  const version = appInfo().version ?? "unknown";
  const failed: UpdateState = { ...updateState(), phase: "failed", failed: "install", url: `${REPO}/releases` };
  try {
    if (own) {
      if ((await Storage.getItem(LEFT)) === version) return;
      await Storage.setItem(LEFT, version);
    }
    await Storage.setItem(WINDOW, !own && mainShown() === true ? "shown" : "away");
  } catch (error) {
    console.warn("update: not kept", error);
    return;
  }
  try {
    // Settles only when the app stays: otherwise this run ends here.
    await runtime.installAndRestart();
  } catch (error) {
    console.warn("update: not installed", error);
    updateState.set(failed);
    if (own) Storage.removeItem(LEFT).catch((error: unknown) => console.warn("update: not kept", error));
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
