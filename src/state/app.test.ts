// `nsh test` runs this file in a headless runner: the main window's state,
// as the tray and the navigation leave it.
import { expect, test } from "nsh/test";
import { hideMain, mainShown, page, showMain } from "./app";

test("a hidden main window is shown again, on the page that asked for it", () => {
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
