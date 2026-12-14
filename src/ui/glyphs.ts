/**
 * The marks of the earbuds, and the ring a charge is drawn as.
 * The earbuds are one icon from Noun Project (whose it is in
 * THIRD_PARTY_NOTICES.md), a filled shape that takes one color, with what is
 * hollow in it showing what's behind. The icon has one earbud at the upper
 * left and the other at the lower right: each is shown alone for its side.
 * The outlines are the icon's own, as absolute commands rounded to two decimals.
 */

import { LEFT, RIGHT, type Drawing } from "../lib/marks";

/** The marks: one earbud of each side, or the two together. */
export type GlyphName = "buds" | "bud-left" | "bud-right";

/** The two earbuds as the icon has them, one beside the other. */
const BUDS: Drawing = { view: "3.04 2.07 93.67 93.67", paths: [...LEFT.paths, ...RIGHT.paths] };

/** The drawing of `name`. */
function drawing(name: GlyphName): Drawing {
  switch (name) {
    case "bud-left":
      return LEFT;
    case "bud-right":
      return RIGHT;
    default:
      return BUDS;
  }
}

/** Bounded cache of encoded earbud glyph SVGs (the vector paths are large). */
const GLYPH_CACHE = new Map<string, string>();
const MAX_GLYPH_CACHE = 64;

/** A mark as an image source, `size` points square, drawn in `color`. */
export function glyphSrc(name: GlyphName, color: string, size: number): string {
  const key = `${name}|${color}|${size}`;
  const hit = GLYPH_CACHE.get(key);
  if (hit !== undefined) return hit;
  const { view, paths } = drawing(name);
  const body = paths.map((d) => `<path fill-rule="evenodd" fill="${color}" d="${d}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${view}">${body}</svg>`;
  const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (GLYPH_CACHE.size >= MAX_GLYPH_CACHE) GLYPH_CACHE.clear();
  GLYPH_CACHE.set(key, uri);
  return uri;
}

/**
 * A ring's track, and its arc: `breadth` wide, its top left corner at (`x`,
 * `y`) in the image, and an arc in another color from the top, clockwise,
 * for `share` of the way round (0 to 1). Its ends are round, as the
 * flyout's are.
 */
function ringAt(x: number, y: number, side: number, breadth: number, track: string, arc: string, share: number): string {
  const radius = (side - breadth) / 2;
  const middle = side / 2 + x;
  const centre = side / 2 + y;
  const circle = (color: string) => `<circle cx="${middle}" cy="${centre}" r="${radius}" fill="none" stroke="${color}" stroke-width="${breadth}"/>`;
  let body = circle(track);
  const part = Math.max(0, Math.min(1, share));
  if (part >= 0.995) {
    body += circle(arc);
  } else if (part > 0.004) {
    // From twelve o'clock, clockwise. SVG's angles run counter-clockwise from three o'clock, so the sweep is negative.
    const start = 90;
    const end = 90 - 360 * part;
    const at = (degrees: number) => `${(middle + radius * Math.cos((degrees * Math.PI) / 180)).toFixed(2)} ${(centre - radius * Math.sin((degrees * Math.PI) / 180)).toFixed(2)}`;
    body += `<path d="M ${at(start)} A ${radius} ${radius} 0 ${part > 0.5 ? 1 : 0} 1 ${at(end)}" fill="none" stroke="${arc}" stroke-width="${breadth}" stroke-linecap="round"/>`;
  }
  return body;
}

/** An SVG image `width` by `height`, as the source an `<Image>` takes. */
const image = (body: string, width: number, height: number): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

/**
 * A ring `side` points across with a band `breadth` wide: a full track, and
 * an arc in another color from the top, clockwise, for `share` of the way
 * round (0 to 1). Its ends are round, as the flyout's are.
 */
export function ringSrc(side: number, breadth: number, track: string, arc: string, share: number): string {
  return image(ringAt(0, 0, side, breadth, track, arc, share), side, side);
}
