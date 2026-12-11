// `nsh test` runs this file in a headless runner: the main window's state,
// as the tray and the navigation leave it, and what it asks of the window.
import { expect, test } from "nsh/test";
import type { WindowRef } from "nsh/desktop";
import { bindMainWindow, dropMainWindow, hideMain, mainShown, page, showMain } from "./app";

/**
 * A main window as the state asks of it: what it was told, in order. Only
 * the four of a `WindowRef`'s methods that show, hide, bring forward or
 * close it are the state's to call.
 */
type StandIn = WindowRef & { told: string[] };

function standIn(): StandIn {
  const told: string[] = [];
  const hear = (what: string) => (): void => void told.push(what);
  return { told, show: hear("show"), hide: hear("hide"), focus: hear("focus"), close: hear("close") } as unknown as StandIn;
}

test("a hidden main window is shown again, on the page that asked for it", () => {
  // Each test finds the state as a start does, with no window yet.
  mainShown.set(null);
  hideMain();
  expect(mainShown()).toBe(false);
  showMain("settings");
  expect(mainShown()).toBe(true);
  expect(page()).toBe("settings");
  // Shown already, another ask keeps it on the page it names.
  showMain("home");
  expect(mainShown()).toBe(true);
  expect(page()).toBe("home");
  hideMain();
  expect(mainShown()).toBe(false);
});

test("a window made to stay away is hidden as it is made, and shown again as it stands", () => {
  // As the setting has it: the app starts in the tray. (A restart into an update with the window away comes here too.)
  mainShown.set(false);
  const main = standIn();
  bindMainWindow(main);
  expect(main.told).toEqual(["hide"]);
  expect(mainShown()).toBe(false);

  // One word does both: nsh's `focus()` shows a window out of sight.
  showMain("settings");
  expect(main.told).toEqual(["hide", "focus"]);
  expect(mainShown()).toBe(true);
  expect(page()).toBe("settings");
});

test("the close button hides the window and keeps it: nothing closes it, and it is shown again, not made again", () => {
  mainShown.set(true);
  const main = standIn();
  // Made to be shown: nothing is asked of it, nsh shows it as it opens.
  bindMainWindow(main);
  expect(main.told).toEqual([]);

  hideMain();
  expect(main.told).toEqual(["hide"]);
  expect(mainShown()).toBe(false);
  showMain();
  expect(main.told).toEqual(["hide", "focus"]);
  expect(mainShown()).toBe(true);
  // Shown already (behind another window, or minimized too): brought to the front.
  showMain("about");
  expect(main.told).toEqual(["hide", "focus", "focus"]);
  expect(main.told).not.toContain("close");
});

test("a window the platform closed is asked of no more: the next showing makes another, shown", () => {
  mainShown.set(true);
  const first = standIn();
  bindMainWindow(first);
  // Nothing in the app asks for a close; should the platform close the window all the same, there is none from then on.
  dropMainWindow();
  expect(mainShown()).toBe(null);
  showMain();
  expect(mainShown()).toBe(true);
  expect(first.told).toEqual([]);
  const second = standIn();
  bindMainWindow(second);
  expect(second.told).toEqual([]);
});
