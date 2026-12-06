import { cleanup, computed, effect, signal, Storage } from "nsh";
import { Application, Tray } from "nsh/desktop";
import { Bluetooth, Taskbar } from "earbuddy-native";
import { s } from "../lib/i18n";
import { trayBitmap } from "../lib/trayIcons";
import { showMain } from "../state/app";
import { batteryText, monitor, trayColor } from "../state/monitor";
import { settings } from "../state/settings";
import { restartToUpdate, updateState } from "../state/updater";

/** Whether the system opens the app at login; `null` where it cannot say (run from `nsh run`). */
export const launchAtLogin = signal<boolean | null>(null);

/** The update that waits for a restart, once one does; `null` otherwise, and so unchanged while a download is told of. */
const updateReady = computed(() => {
  const update = updateState();
  return update.phase === "ready" ? { version: update.version } : null;
});

/** Asks the system, to show its setting. */
export async function checkLaunchAtLogin(): Promise<void> {
  try {
    launchAtLogin.set(await Application.launchAtLogin());
  } catch {
    launchAtLogin.set(null);
  }
}

/** Turns opening at login on or off, as the user asked. */
export async function setLaunchAtLogin(enabled: boolean): Promise<void> {
  try {
    await Application.setLaunchAtLogin(enabled);
    launchAtLogin.set(enabled);
  } catch (error) {
    console.warn("launchAtLogin:", error);
    launchAtLogin.set(null);
  }
}

/** Reads the devices again now; a failure is said in the log. */
export async function refreshDevices(): Promise<void> {
  try {
    await Bluetooth.refresh();
  } catch (error) {
    console.warn("refresh:", error);
  }
}

/**
 * Shows the tray's icon, which is the app most of the time it runs, and
 * draws it again whenever the charge, the settings (the style it shows the
 * charge in) or the taskbar's theme changes. A click opens the window, and
 * the menu of the right click is here. Call it once, in the app root
 * (outside the window, which may stay closed): its effect lives as long as
 * the app.
 */
export function startTray(): void {
  effect(() => {
    const config = settings();
    const status = monitor.tray();
    const atLogin = launchAtLogin();
    const said = status.state === "level" && status.device ? `${status.device.name} · ${batteryText(status.device)}` : status.tooltip || s("appName");
    // With an update waiting, a restart is what puts it in place; the menu says so. (Only that is followed here, not the download's progress, so the icon is not redrawn for it.)
    const waiting = updateReady();
    Tray.set({
      icon: trayBitmap({ mode: config.trayMode, level: status.level, state: status.state, color: trayColor(status, config, monitor.taskbarLight()) }),
      // The taskbar keeps the first text an icon came with as its name in its own settings,
      // so until there is a reading there is the app's name and nothing an early moment could get wrong.
      tooltip: (status.tooltip ? `${s("appName")} · ${status.tooltip}` : s("appName")).slice(0, 127),
      onClick: () => showMain(),
      menu: [
        { label: s("home"), onSelect: () => showMain("home") },
        { label: s("devices"), onSelect: () => showMain("devices") },
        { label: s("settings"), onSelect: () => showMain("settings") },
        { type: "separator" },
        { label: said, disabled: true },
        { label: s("refresh"), onSelect: () => void refreshDevices() },
        { type: "separator" },
        { label: s("openAtLogin"), checked: atLogin === true, disabled: atLogin === null, onSelect: () => void setLaunchAtLogin(atLogin !== true) },
        { label: waiting ? s("updateRestartVersion", { version: waiting.version ?? "" }) : s("restart"), onSelect: () => void (waiting ? restartToUpdate() : Application.restart()) },
        { type: "separator" },
        { label: s("quit"), onSelect: () => Application.quit() },
      ],
    });
    // Each time the icon is drawn is a chance to ask as well.
    if (shown === false) askToShowNow();
  });
  cleanup(askToShow());
}

/**
 * What says the icon once had its place on the taskbar settled: the path of
 * the copy of the app that had it, as the taskbar knows it. The taskbar
 * tells a copy in another folder (a portable one) from an installed one,
 * so each has this asked for it.
 */
const PLACED = "earbuddy.trayPlaced.v1";

/** Seconds before asking the taskbar again, each time twice as long, then every five minutes. */
const ASK_AGAIN = [1, 2, 4, 8, 16, 32, 64, 128, 300];

/** Whether the taskbar shows the icon and needs no asking: `null` until the storage has said. */
let shown: boolean | null = null;

/**
 * Asks the taskbar to keep its icon out of its hidden icons, until it has.
 * Windows puts there the icon of a program nobody has sorted yet, where a
 * charge shows nobody anything. Explorer keeps a note per program that
 * says where its icon goes, and moves an icon at once when its note
 * changes; it writes a program's note once, a moment after the program's
 * icon first shows, so the first asks find nothing to change. This asks
 * again, ever more rarely, until it does. Once the note is made, never
 * again: where the person moves the icon after that (Settings >
 * Personalization > Taskbar) is theirs to say.
 *
 * Returns what stops the asking, for the app root's cleanup.
 */
function askToShow(): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const wait = (seconds: number) =>
    new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        timer = null;
        resolve();
      }, seconds * 1000);
    });
  void (async () => {
    shown = await placed();
    for (let waits = 0; !stopped && !askToShowNow(); waits++) {
      await wait(ASK_AGAIN[Math.min(waits, ASK_AGAIN.length - 1)]);
    }
  })();
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  };
}

/** Asks the taskbar once: whether the icon is shown there from now on. */
function askToShowNow(): boolean {
  if (shown === true) return true;
  // Until the storage has said whether this was settled, asking could undo what the person chose.
  if (shown === null || Taskbar.promote() === "unknown") return false;
  shown = true;
  void Storage.setItem(PLACED, Taskbar.program()).catch((error) => console.warn("tray: place not remembered", error));
  return true;
}

/** Whether this copy of the app once had its icon's place on the taskbar settled. */
async function placed(): Promise<boolean> {
  try {
    return (await Storage.getItem(PLACED)) === Taskbar.program();
  } catch {
    return false;
  }
}
