/**
 * What this build of the app has in it. Each is one line to change to take
 * the thing out whole: nothing of it shows, and nothing of it runs.
 */

/**
 * The app's update: looking for a newer version and putting it in place,
 * which is the "更新" section of the settings and the sidebar's block above
 * what the tray follows. Off, neither is there and the app never asks. (A
 * Release still carries what an app that has the feature updates from; to
 * stop that too, take `updater` out of `nsh.json`.)
 */
export const UPDATES: boolean = true;
