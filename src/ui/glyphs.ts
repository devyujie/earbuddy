/**
 * The marks of the earbuds, the charging case, and the ring a charge is drawn as.
 * The earbuds and the case are two icons from Noun Project (whose they are is in
 * THIRD_PARTY_NOTICES.md), each a filled shape that takes one color, with what is
 * hollow in it showing what is behind. The earbuds' icon has one earbud at the
 * upper left and the other at the lower right: each is shown alone for its side.
 * The outlines are the icons' own, as absolute commands rounded to two decimals.
 */

import { CASE, LEFT, RIGHT, type Drawing } from "../lib/marks";

/** The marks: one earbud of each side, the two together, or the charging case. */
export type GlyphName = "buds" | "bud-left" | "bud-right" | "case";

/** The two earbuds as the icon has them, one beside the other. */
const BUDS: Drawing = { view: "3.04 2.07 93.67 93.67", paths: [...LEFT.paths, ...RIGHT.paths] };

/** The drawing of `name`. */
function drawing(name: GlyphName): Drawing {
  switch (name) {
    case "bud-left":
      return LEFT;
    case "bud-right":
      return RIGHT;
    case "case":
      return CASE;
    default:
      return BUDS;
  }
}

/** A mark as an image source, `size` points square, drawn in `color`. */
export function glyphSrc(name: GlyphName, color: string, size: number): string {
  const { view, paths } = drawing(name);
  const body = paths.map((d) => `<path fill-rule="evenodd" fill="${color}" d="${d}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * A ring `side` points across with a band `breadth` wide: a full track, and
 * an arc in another color from the top, clockwise, for `share` of the way
 * round (0 to 1). Its ends are round, as the flyout's are.
 */
export function ringSrc(side: number, breadth: number, track: string, arc: string, share: number): string {
  const radius = (side - breadth) / 2;
  const middle = side / 2;
  const circle = (color: string) => `<circle cx="${middle}" cy="${middle}" r="${radius}" fill="none" stroke="${color}" stroke-width="${breadth}"/>`;
  let body = circle(track);
  const part = Math.max(0, Math.min(1, share));
  if (part >= 0.995) {
    body += circle(arc);
  } else if (part > 0.004) {
    // From twelve o'clock, clockwise. SVG's angles run counter-clockwise from three o'clock, so the sweep is negative.
    const start = 90;
    const end = 90 - 360 * part;
    const at = (degrees: number) => `${(middle + radius * Math.cos((degrees * Math.PI) / 180)).toFixed(2)} ${(middle - radius * Math.sin((degrees * Math.PI) / 180)).toFixed(2)}`;
    body += `<path d="M ${at(start)} A ${radius} ${radius} 0 ${part > 0.5 ? 1 : 0} 1 ${at(end)}" fill="none" stroke="${arc}" stroke-width="${breadth}" stroke-linecap="round"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
