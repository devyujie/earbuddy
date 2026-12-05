/**
 * The marks of the earbuds, and the ring a charge is drawn as. The earbuds
 * are teenyicons' `airpods`, which is one earbud beside the other: one of
 * them alone is the left or the right. Each is a filled shape that takes one
 * color, with its touch spot a hollow, so what is behind shows through.
 */

/** The marks: one earbud of each side, or the two together. */
export type GlyphName = "buds" | "bud-left" | "bud-right";

/** teenyicons' two earbuds (`airpods`, filled), the left one and the right, in a 15 by 15 box. */
const EARBUDS = {
  left: "M7 3.50001C7 1.60628 5.34025 0.141084 3.46115 0.375972L3.14071 0.416027C2.59386 0.484383 2.07432 0.694263 1.63344 1.02492L0 2.25001V4.75001L1.63344 5.97509C2.07432 6.30575 2.59386 6.51563 3.14071 6.58399L3.46115 6.62404C3.64326 6.64681 3.82332 6.6536 4 6.64559V15H7V3.50001ZM4 4H2V3H4V4Z",
  right: "M8 3.50001C8 1.60628 9.65975 0.141084 11.5389 0.375972L11.8593 0.416027C12.4061 0.484383 12.9257 0.694263 13.3666 1.02492L15 2.25001V4.75001L13.3666 5.97509C12.9257 6.30575 12.4061 6.51563 11.8593 6.58399L11.5389 6.62404C11.3567 6.64681 11.1767 6.6536 11 6.64559V15H8V3.50001ZM11 4H13V3H11V4Z",
} as const;

/** What a mark is drawn in: its viewBox, and what stands in it. */
interface Drawing {
  view: string;
  body: string;
}

/** An earbud filled in `fill`: `which` alone, put in the middle of the box. */
function earbud(which: keyof typeof EARBUDS, fill: string): Drawing {
  // An earbud holds half the box, so the box is moved a half to have that half in its middle.
  return {
    view: `${which === "left" ? -4 : 4} 0 15 15`,
    body: `<path fill-rule="evenodd" fill="${fill}" d="${EARBUDS[which]}"/>`,
  };
}

/** The drawing of `name`, in `fill`. */
function drawing(name: GlyphName, fill: string): Drawing {
  const rule = 'fill-rule="evenodd"';
  switch (name) {
    case "buds":
      return { view: "0 0 15 15", body: `<path ${rule} fill="${fill}" d="${EARBUDS.left}"/><path ${rule} fill="${fill}" d="${EARBUDS.right}"/>` };
    case "bud-left":
      return earbud("left", fill);
    default:
      return earbud("right", fill);
  }
}

/** A mark as an image source, `size` points square. */
export function glyphSrc(name: GlyphName, color: string, size: number): string {
  const { view, body } = drawing(name, color);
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
