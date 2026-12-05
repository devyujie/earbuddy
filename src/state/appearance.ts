import { effect, reduceMotion, setColorScheme } from "nsh";
import { settings } from "./settings";

/**
 * Whether things move as they change: the app's own setting, and the
 * system's word on motion (Windows' "Animation effects", which `reduceMotion`
 * reports). Off, every change is where it ends.
 */
export function motion(): boolean {
  try {
    return settings().animate && !reduceMotion();
  } catch {
    return settings().animate;
  }
}

/**
 * Shows the app in the appearance the settings name, and follows a change
 * of it. Call once, in the app root.
 */
export function followAppearance(): void {
  effect(() => {
    try {
      setColorScheme(settings().appearance);
    } catch (error) {
      console.warn("appearance:", error);
    }
  });
}
