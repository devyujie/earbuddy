import { signal } from "nsh";
import type { WindowRef } from "nsh/desktop";

export type Page = "home" | "devices" | "settings" | "about";

/** The page the main window shows; the tray's menu changes it too. */
export const page = signal<Page>("home");

/** Whether the window shows its licences over the page (the about page's link opens it). */
export const licencesShown = signal(false);

/**
 * Whether the main window is on. `false` while the app sits in the tray:
 * the window is kept, only out of sight. `null` while there is none at all:
 * until the settings say how the app starts, and after the platform closed
 * one ([`dropMainWindow`]), which nothing here asks for.
 *
 * Until 2026-12-11 `false` closed the window: each opening made a new one
 * and laid its whole content out again, which came up grey for a moment
 * before the page did. Now the window is made once and shown as it stands.
 */
export const mainShown = signal<boolean | null>(null);

/** The main window's handle, as long as its window exists, shown or out of sight. */
let mainWindow: WindowRef | null = null;

/**
 * `<Window ref>` of the main window calls this with its handle, each time
 * a window is made.
 *
 * One made to stay out of sight (the app starts in the tray, or comes back
 * from an update with the window away) is hidden here, in the batch that
 * opens it: nsh opens a window unseen and shows it once its first frame is
 * drawn, and a `hide()` asked before that keeps it unseen.
 */
export function bindMainWindow(node: WindowRef): void {
  mainWindow = node;
  if (mainShown() === false) node.hide();
}

/**
 * Shows the main window on `next` and brings it to the front.
 *
 * The window kept already (out of sight, behind another, or minimized) is
 * shown and focused as it stands: its pages are where they were left, and
 * nothing of them is made or laid out again. With no window yet (the
 * settings have not said how the app starts), `mainShown` opens one, which
 * takes the focus as it opens.
 */
export function showMain(next: Page = page()): void {
  if (page() !== next) page.set(next);
  const made = mainWindow;
  mainShown.set(true);
  made?.focus();
}

/**
 * Hides the main window; the app keeps running in the tray. The window is
 * kept as it stands (its pages, where it was and how it was sized), and
 * draws nothing meanwhile: nsh shows no frame of a window out of sight.
 */
export function hideMain(): void {
  mainShown.set(false);
  mainWindow?.hide();
}

/**
 * The platform closed the main window, which nothing here asks for (the
 * close button hides it, and the app never calls `close()`). There is no
 * window from then on, as at a start, until the next showing makes another.
 */
export function dropMainWindow(): void {
  mainWindow = null;
  mainShown.set(null);
}
