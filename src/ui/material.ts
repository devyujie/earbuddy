import { System } from "earbuddy-native";

/**
 * The window's material. Windows 11 22H2 and later can frost a window (the
 * system's Acrylic, drawn behind everything the app draws); earlier systems
 * get the same layout in flat colors, which is the design's other mode.
 */

/** Windows 11 22H2, the first whose window manager draws a system backdrop (Mica and Acrylic). */
const FIRST_WITH_MATERIAL = 22621;

/** Whether the window is frosted glass (`true`) or flat (`false`). Read once; it does not change while the app runs. */
export const GLASS = System.windowsBuild() >= FIRST_WITH_MATERIAL;

/** The two curves the interface moves on. */
export const CURVES = {
  /** A thing sliding to its place: fast out, a small overshoot, settled. */
  slide: "cubic-bezier(0.34, 1.28, 0.64, 1)",
  /** A thing arriving: quick, then easing to a stop. */
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

/** Smooth crossfade timings: the leaving page clears cleanly while the destination rises into place without feeling jittery. */
export const FADE_OUT_MS = 100;
export const FADE_IN_MS = 200;
