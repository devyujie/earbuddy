import { signal } from "nsh";
import { Window, type WindowRef } from "nsh/desktop";
import { System } from "earbuddy-native";

export type Page = "home" | "devices" | "settings" | "about";

/** The page the main window shows; the tray's menu changes it too. */
export const page = signal<Page>("home");

/** Whether the window shows its licences over the page (the about page's link opens it). */
export const licencesShown = signal(false);

/** Whether the main window is on; `null` until the settings say how to start. */
export const mainShown = signal<boolean | null>(null);

/** The main window's handle, as long as its window is open. */
let mainWindow: WindowRef | null = null;
/** Deferred foreground check timer for newly opened windows (cleared on hide). */
let raiseRetry: ReturnType<typeof setTimeout> | undefined;

/** Calls native Win32 foreground raise on real desktop runs (no-op in headless tests). */
function raiseNative(): void {
  try {
    if (System.windowsBuild() > 0) System.bringToFront();
  } catch {
    // Headless tests or environments without the native window helper.
  }
}

/** `<Window ref>` of the main window calls this with its handle, at each opening. */
export function bindMainWindow(node: WindowRef): void {
  mainWindow = node;
}

/** Brings the main window to the front, when it is open. */
export function focusMain(): void {
  (mainWindow ?? Window.get("main"))?.focus();
  raiseNative();
  if (raiseRetry !== undefined) clearTimeout(raiseRetry);
  // A window opened asynchronously from a tray click may finish showing a frame later;
  // confirm foreground once after 60 ms (no-op if already foreground).
  raiseRetry = setTimeout(() => {
    raiseRetry = undefined;
    if (mainShown() === true) raiseNative();
  }, 60);
}

/**
 * Shows the main window on `next` and brings it to the front.
 *
 * Open already (behind another window, or minimized), it comes to the front
 * now. Closed, it opens on `mainShown`, and the platform's word that it
 * opened (`onOpenChange`) brings it to the front then: the handle of a
 * closed window asks nothing.
 */
export function showMain(next: Page = page()): void {
  if (page() !== next) page.set(next);
  if (mainShown() === true) focusMain();
  mainShown.set(true);
}

/** Hides the main window; the app keeps running in the tray. */
export function hideMain(): void {
  if (raiseRetry !== undefined) {
    clearTimeout(raiseRetry);
    raiseRetry = undefined;
  }
  mainShown.set(false);
  // The window closes on that, and its handle goes with it.
  mainWindow = null;
}
