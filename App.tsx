import { cleanup, mount, Notifications } from "nsh";
import { Application, Window } from "nsh/desktop";
import { bindMainWindow, focusMain, hideMain, mainShown, showMain } from "./src/state/app";
import { followAppearance } from "./src/state/appearance";
import { checkNotifyPermission, startMonitor, watchLowBattery } from "./src/state/monitor";
import { firstRun, loadSettings, settings } from "./src/state/settings";
import { loadUsage, saveUsage, startUsage } from "./src/state/usage";
import { followUpdateChecks, windowBeforeUpdate } from "./src/state/updater";
import { followUpdateNotices } from "./src/ui/Update";
import { Shell } from "./src/ui/Shell";
import { GLASS } from "./src/ui/material";
import { checkLaunchAtLogin, setLaunchAtLogin, startTray } from "./src/ui/TrayLayer";

/**
 * The app: a tray icon that says the earbuds' charge, and a window that is
 * shown when wanted. Its close button hides it (or ends the app, as the
 * setting says); the tray's Quit (or `Application.quit()`) ends the app.
 */
function App() {
  Application.setQuitMode("explicit");
  const shown = () => mainShown() === true;

  startTray();
  startMonitor();
  watchLowBattery();
  followAppearance();
  followUpdateChecks();
  followUpdateNotices();
  void checkNotifyPermission();
  // The window waits for the settings, which say whether it opens at all.
  void loadSettings().then(async () => {
    // A first run turns launching at login on (Windows keeps the setting); later starts only read what Windows has.
    // Picking one branch here prevents `checkLaunchAtLogin()` from racing and overwriting `setLaunchAtLogin(true)`'s result.
    void (firstRun() ? setLaunchAtLogin(true) : checkLaunchAtLogin());
    // After a restart into an update the app comes back as it stood, the window shown or away; any other start follows the setting.
    const kept = await windowBeforeUpdate();
    if (mainShown() === null) mainShown.set(kept === null ? settings().showOnStart : kept === "shown");
  });
  // The record of use is read once, then kept as the earbuds are used, and saved as the app quits.
  void loadUsage().then(() => startUsage());
  cleanup(Application.on("quit", () => saveUsage()));

  // Launching the app again, or the system asking for it, brings its window.
  cleanup(Application.on("reopen", () => showMain()));
  cleanup(Application.on("secondInstance", () => showMain()));
  try {
    cleanup(Notifications.on("press", () => showMain()));
  } catch {
    // Where notifications are not granted, none can be pressed.
  }

  return (
    <Window
      ref={bindMainWindow}
      id="main"
      title="EarBuddy"
      titleBar={{ style: "hidden", height: 44 }}
      defaultSize={{ width: 1040, height: 720 }}
      minSize={{ width: 900, height: 620 }}
      defaultPosition="center"
      open={shown()}
      closeOnPress={false}
      onClosePress={closeMain}
      onOpenChange={(event) => {
        if (event.open) focusMain();
        else hideMain();
      }}
      resizable
      // Where Windows can frost a window, the app draws on that; elsewhere the window is opaque and flat.
      transparent={GLASS}
      backdrop={GLASS ? "popover" : "none"}
    >
      <Shell />
    </Window>
  );
}

mount(App);

/** The window was asked to close: it goes and the app stays in the tray, or the app ends, as the setting says. */
function closeMain(): void {
  if (settings().closeAction === "quit") Application.quit();
  else hideMain();
}
