import { cleanup, computed, effect, signal, Storage } from "nsh";
import { Application, Tray } from "nsh/desktop";
import { Taskbar } from "earbuddy-native";
import { s } from "../lib/i18n";
import { trayBitmap, type TrayIconInput } from "../lib/trayIcons";
import { showMain } from "../state/app";
import { batteryText, monitor, refreshDevices, trayColor } from "../state/monitor";
import { chosen, DEFAULT_SETTINGS } from "../state/settings";
import { restartToUpdate, updateState } from "../state/updater";

/** Whether the system opens the app at login; `null` where it cannot say (run from `nsh run`). */
export const launchAtLogin = signal<boolean | null>(null);

/** The update that waits for a restart, once one does; `null` otherwise, and so unchanged while a download is told of. */
const updateReady = computed(() => {
  const update = updateState();
  return update.phase === "ready" ? { version: update.version } : null;
});

/** Monotonic generation so out-of-order async login-item reads/writes never overwrite a newer result. */
let launchEpoch = 0;

/** Asks the system, to show its setting. */
export async function checkLaunchAtLogin(): Promise<void> {
  const gen = ++launchEpoch;
  try {
    const enabled = await Application.launchAtLogin();
    if (gen === launchEpoch) launchAtLogin.set(enabled);
  } catch {
    if (gen === launchEpoch) launchAtLogin.set(null);
  }
}

/** Turns opening at login on or off, as the user asked. */
export async function setLaunchAtLogin(enabled: boolean): Promise<void> {
  const gen = ++launchEpoch;
  try {
    await Application.setLaunchAtLogin(enabled);
    if (gen === launchEpoch) launchAtLogin.set(enabled);
  } catch (error) {
    console.warn("launchAtLogin:", error);
    if (gen === launchEpoch) launchAtLogin.set(null);
  }
}

/**
 * Shows the tray's icon, which is the app most of the time it runs, and
 * draws it again whenever the charge, the settings (the style it shows the
 * charge in) or the taskbar's theme changes. A click opens the window, and
 * the menu of the right click is here: each page of the window, then the
 * state of what the tray follows, a fresh reading, and how the app runs.
 * Call it once, in the app root
 * (outside the window, which may stay closed): its effect lives as long as
 * the app.
 *
 * The taskbar is told again only as what it shows changes: a reading that
 * moved no charge leaves the icon as it is, and a setting that changed
 * neither the icon nor a word of the menu does not reach the taskbar.
 */
export function startTray(): void {
  // The icon as the taskbar has it now, with what it was drawn from: drawn again only where that changed (a reading that found the devices different reaches here with every charge as it was).
  let drawn: { from: string; icon: string } | null = null;
  const icon = computed(() => {
    const mode = chosen.trayMode();
    const lowThreshold = chosen.lowThreshold();
    const status = monitor.tray();
    const input: TrayIconInput = { mode, level: status.level, state: status.state, color: trayColor(status, { ...DEFAULT_SETTINGS, lowThreshold }, monitor.taskbarLight()) };
    // The taskbar's own size for an icon is read each time: a scale of the display changed since is drawn at its next change.
    const side = Taskbar.iconSide();
    const from = `${input.mode}|${input.state}|${input.level}|${input.color}|${side}`;
    if (drawn?.from === from) return drawn.icon;
    const made = trayBitmap(input, side);
    drawn = { from, icon: made };
    return made;
  });
  // What the taskbar was told last, as one text: the same again needs no telling.
  let told = "";
  effect(() => {
    const status = monitor.tray();
    const atLogin = launchAtLogin();
    const said = status.state === "level" && status.device ? `${status.device.name} · ${batteryText(status.device)}` : status.tooltip || s("appName");
    // With an update waiting, a restart is what puts it in place; the menu says so. (Only that is followed here, not the download's progress, so the icon is not redrawn for it.)
    const waiting = updateReady();
    const picture = icon();
    // The taskbar keeps the first text an icon came with as its name in its own settings,
    // so until there is a reading there is the app's name and nothing an early moment could get wrong.
    const tooltip = (status.tooltip ? `${s("appName")} · ${status.tooltip}` : s("appName")).slice(0, 127);
    // The icon, the words and the two states the menu shows: what the taskbar has to hear, as one text to tell it by.
    const next = [
      picture,
      tooltip,
      s("home"),
      s("devices"),
      s("settings"),
      s("about"),
      said,
      s("refresh"),
      // 2 where Windows cannot say of starting at login (the menu's word is greyed out), 1 where it is on, 0 where off.
      atLogin === null ? 2 : atLogin ? 1 : 0,
      waiting === null ? s("restart") : s("updateRestartVersion", { version: waiting.version ?? "" }),
      s("quit"),
    ].join("\u{1F}");
    if (next === told) return;
    Tray.set({
      icon: picture,
      tooltip,
      onClick: () => showMain(),
      menu: [
        { label: s("home"), onSelect: () => showMain("home") },
        { label: s("devices"), onSelect: () => showMain("devices") },
        { label: s("settings"), onSelect: () => showMain("settings") },
        { label: s("about"), onSelect: () => showMain("about") },
        { type: "separator" },
        { label: said, disabled: true },
        { label: s("refresh"), onSelect: () => void refreshDevices() },
        { type: "separator" },
        { label: s("openAtLogin"), checked: atLogin === true, disabled: atLogin === null, onSelect: () => void setLaunchAtLogin(atLogin !== true) },
        {
          label: waiting ? s("updateRestartVersion", { version: waiting.version ?? "" }) : s("restart"),
          onSelect: () => void (waiting ? restartToUpdate() : Application.restart()),
        },
        { type: "separator" },
        { label: s("quit"), onSelect: () => Application.quit() },
      ],
    });
    told = next;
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
 * The asking is `Taskbar.promote()`, in its own time: reading what the
 * taskbar has noted of every program there is takes longer than a frame,
 * and nothing of the app waits on it. It is asked from here alone, on this
 * clock of its own, and never as the icon is drawn again: a reading or a
 * setting that has the icon drawn says nothing of where it goes.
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
    for (let waits = 0; !stopped && !(await askToShowNow()); waits++) {
      await wait(ASK_AGAIN[Math.min(waits, ASK_AGAIN.length - 1)]);
    }
  })();
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  };
}

/** Asks the taskbar once: whether the icon is shown there from now on. */
async function askToShowNow(): Promise<boolean> {
  if (shown === true) return true;
  // Until the storage has said whether this was settled, asking could undo what the person chose.
  if (shown === null) return false;
  try {
    if ((await Taskbar.promote()) === "unknown") return false;
  } catch (error) {
    console.warn("tray: not asked", error);
    return false;
  }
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
