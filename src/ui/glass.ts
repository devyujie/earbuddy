import { token, type ViewStyle } from "nsh";
import { FROST_FULL, settings } from "../state/settings";
import { GLASS } from "./material";

/**
 * The interface's material on nsh. Windows frosts the whole window (the system's
 * Acrylic, behind everything the app draws); these add what the design layers on
 * top: a thin tint, a line of light at the edge, half a pixel of outline and
 * a small drop. Nothing here blurs per view: the material already did, and a
 * blur per control would cost the GPU for what it shows.
 *
 * Without the material (Windows 10) the same views are flat sheets with a
 * hairline: the design's other mode.
 */

/** The panes whose frost the transparency setting tunes: the window's own tint, the sidebar and the paper. */
export type Pane = "glass" | "sidebar-glass" | "pane";

/** `color` with as much of its transparency kept as `keep` says (1: as it is; less, and more of what is behind shows through). */
export function thinned(color: string, keep: number): string {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!hex) return color;
  const alpha = Math.round((hex[2] ? parseInt(hex[2], 16) : 255) * Math.max(0, Math.min(1, keep)));
  return `#${hex[1]}${alpha.toString(16).padStart(2, "0")}`;
}

/** A pane's tint as its token names it, keeping the frost the setting says of it (all of it at 100 percent). */
export function frost(pane: Pane): string | undefined {
  const color = token(pane);
  return color === undefined ? color : thinned(color, settings().frost / FROST_FULL);
}

/** A control's corner, in points: a pill over glass, six on paper alone. (A style, where a class of the component's own would win over a class of the app's.) */
export const CONTROL_RADIUS = GLASS ? 999 : 6;

/** A filled control's shape: a pill over glass, six points on paper alone. */
export const PILL_CLASS = GLASS ? "rounded-full" : "rounded-md";

/** A field's shape and boundary: the pill, and on paper alone a hairline. */
export const FIELD_CLASS = GLASS ? "rounded-full" : "rounded-md border border-input";

/** The tint of a field: a button, a control's track, a drop-down. */
export function fieldStyle(): ViewStyle {
  if (!GLASS) return { backgroundColor: token("field-solid"), borderRadius: CONTROL_RADIUS, borderColor: token("input") };
  return {
    backgroundColor: token("field-glass"),
    borderRadius: CONTROL_RADIUS,
    boxShadow: `inset 0 4px 10px ${token("field-inner")}, inset 0 0.5px 0 ${token("rim")}, 0 0 0 0.5px ${token("field-outline")}, 1.5px 0 0 -0.5px ${token("field-shade")}, -1.5px 0 0 -0.5px ${token("field-shade")}, 0 1px 3px ${token("drop")}`,
  };
}

/** The one filled action on a page: ink in the light, dark grey with a bright edge in the dark. */
export function filledStyle(): ViewStyle {
  return GLASS
    ? { backgroundColor: token("fill"), borderRadius: CONTROL_RADIUS, boxShadow: `inset 0 0 0 0.5px ${token("fill-edge")}, inset 0 0.5px 0 ${token("fill-halo")}, 0 1px 3px ${token("drop")}` }
    : { backgroundColor: token("fill"), borderRadius: CONTROL_RADIUS };
}

/** The tokens of the two lines a pane of glass has: its outline, and the light along its top. */
type EdgeToken = "edge" | "edge-strong" | "lens-edge";
type RimToken = "rim" | "";

/** The edges of a pane of glass (`strong` is its outline token, `rim` the light along its top); `""` flat. */
export function paneEdge(strong: EdgeToken, rim: RimToken = ""): string {
  if (!GLASS) return "";
  return `inset 0 0 0 0.5px ${token(strong)}, ${rim ? `inset 0 1px 0 ${token("rim")}, ` : ""}0 1px 3px ${token("drop")}`;
}

/** A small card on the pane, as the lens under the page shown is: the same tint, with its two lines and its drop. Nothing flat. */
export function lensStyle(): ViewStyle {
  if (!GLASS) return {};
  return { backgroundColor: token("lens"), boxShadow: paneEdge("lens-edge", "rim") };
}

/** The boundary of a control on paper alone: a hairline's color and nothing over glass. */
export function fieldBorder(): ViewStyle {
  return GLASS ? {} : { borderWidth: 1, borderColor: token("input") };
}
