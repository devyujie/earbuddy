/**
 * The tray's icon, drawn for what it says: the charge as a number, a battery
 * or signal bars; the earbud of the home page's rings when there is no
 * charge to show.
 *
 * Everything is vector shapes, with no text: Windows draws the icon at 16 to
 * 32 pixels following its scale, and a shape kept as vectors stays crisp and
 * the same whatever fonts the machine has.
 *
 * The taskbar takes it as a bitmap (`trayBitmap`): it paints the SVG as a
 * template in one color of its own, which would lose the red of a low
 * charge. The app's own views show the SVG itself (`traySvg`).
 */

import { Taskbar } from "earbuddy-native";

import { LEFT, RING_TILE, WHOLE_TILE, earbudTransform } from "./marks";

export type TrayMode = "percent" | "bar" | "signal";

/** What the icon has to say. */
export type TrayState =
  /** Connected, and its charge is known. */
  | "level"
  /** Connected, but it reports no battery. */
  | "unknown"
  /** Paired, but not connected. */
  | "away"
  /** No device to show. */
  | "none"
  /** Nothing is read yet, as in the moment after the app started. */
  | "waiting";

export interface TrayIconInput {
  mode: TrayMode;
  /** The charge, 0 to 100; `null` unless `state` is `"level"`. */
  level: number | null;
  state: TrayState;
  /** The drawing color: the taskbar's, or one that warns. */
  color: string;
}

/** The size the shapes are laid out in, and drawn at whatever the taskbar scales them to. */
const SIDE = 16;

/** The digits 0 to 9 in a 5 by 9 box, as strokes (no fill). */
const DIGITS: Record<string, string> = {
  "0": "M2.5.8C4.1.8 4.2 2.5 4.2 4.5S4.1 8.2 2.5 8.2.8 6.5.8 4.5.9.8 2.5.8Z",
  "1": "M1.1 2.7 3.3.8V8.2M1.5 8.2h3.6",
  "2": "M.9 2.5C.9 1.4 1.7.8 2.6.8c1 0 1.7.6 1.7 1.5C4.3 3.4 3.6 4.2 2.6 5.1L.7 8.1h3.7",
  "3": "M.9 2.3C.9 1.3 1.7.8 2.6.8 3.6.8 4.3 1.3 4.3 2.3 4.3 3.3 3.5 3.9 2.5 3.9M2.5 3.9C3.7 3.9 4.4 4.7 4.4 5.9 4.4 7.2 3.6 8.2 2.5 8.2 1.6 8.2.8 7.7.8 6.8",
  "4": "M3.7 8.2V.8L.7 6H5",
  "5": "M4.1.9H1.2L1 4.2C1.4 3.9 1.9 3.8 2.5 3.8 3.6 3.8 4.4 4.6 4.4 5.9 4.4 7.3 3.6 8.2 2.5 8.2 1.6 8.2.9 7.7.8 6.9",
  "6": "M4.1 1.4C3.7 1 3.3.8 2.7.8 1.3.8.8 2.3.8 4.6.8 6.9 1.5 8.2 2.7 8.2 3.7 8.2 4.4 7.4 4.4 6.2 4.4 5 3.7 4.2 2.7 4.2 1.9 4.2 1.2 4.6.9 5.3",
  "7": "M.6.9H4.5L2 8.2",
  "8": "M2.6.8C1.5.8.9 1.4.9 2.3.9 3.2 1.5 3.8 2.6 3.8 3.7 3.8 4.3 3.2 4.3 2.3 4.3 1.4 3.7.8 2.6.8ZM2.6 3.8C1.4 3.8.7 4.6.7 6 .7 7.4 1.4 8.2 2.6 8.2 3.8 8.2 4.5 7.4 4.5 6 4.5 4.6 3.8 3.8 2.6 3.8Z",
  "9": "M1 7.6C1.4 8 1.9 8.2 2.5 8.2 3.9 8.2 4.4 6.7 4.4 4.4 4.4 2.1 3.7.8 2.5.8 1.5.8.8 1.6.8 2.8.8 4 1.5 4.8 2.5 4.8 3.3 4.8 4 4.4 4.3 3.7",
};

/** A glyph's width in its own box. */
const DIGIT = 5;
/**
 * How the digits are drawn, by how many there are: how wide, how tall, the
 * gap between two and how heavy the stroke. One and two stand as tall as
 * the box has room for; three are squeezed narrow to fit (as a condensed
 * face) rather than all shrunk to a size that reads as nothing at 16 pixels.
 */
const DIGIT_SHAPE: readonly (readonly [wide: number, tall: number, gap: number, stroke: number])[] = [
  [1.34, 1.36, 0, 2],
  [1.22, 1.36, 0.8, 1.9],
  [0.92, 1.22, 1.3, 1.6],
];
/** What a digit's strokes span of the 9 its glyph is laid out in. */
const INK_TOP = 0.8;
const INK_HEIGHT = 7.4;

/** The charge as a number (8, 80, 100), standing large in the middle of the box. */
function numberSvg(level: number, color: string): string {
  const digits = [...String(Math.round(level))];
  const [wide, tall, gap, stroke] = DIGIT_SHAPE[Math.min(digits.length, DIGIT_SHAPE.length) - 1];
  const width = (digits.length * DIGIT + (digits.length - 1) * gap) * wide;
  const glyphs = digits.map((digit, at) => `<path d="${DIGITS[digit]}" transform="translate(${(at * (DIGIT + gap)).toFixed(2)} 0)"/>`).join("");
  const left = (SIDE - width) / 2;
  const top = (SIDE - INK_HEIGHT * tall) / 2 - INK_TOP * tall;
  return `<g transform="translate(${left.toFixed(2)} ${top.toFixed(2)}) scale(${wide} ${tall})" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${glyphs}</g>`;
}

/** The charge as a battery lying on its side: an outline, its fill, and the terminal. */
function batterySvg(level: number, color: string): string {
  const fill = Math.max(0, Math.min(100, level)) / 100;
  return (
    `<rect x="1" y="4.25" width="12.2" height="7.5" rx="2.2" fill="none" stroke="${color}" stroke-width="1.4"/>` +
    `<rect x="13.9" y="6.4" width="1.6" height="3.2" rx="0.8" fill="${color}"/>` +
    (fill > 0 ? `<rect x="2.45" y="5.7" width="${Math.max(1.5, fill * 9.3).toFixed(2)}" height="4.6" rx="1.1" fill="${color}"/>` : "")
  );
}

/** Four bars, each a quarter of the charge: lit up to it, faint beyond. */
function signalSvg(level: number, color: string): string {
  const lit = level <= 0 ? 0 : Math.min(4, Math.ceil(level / 25));
  const heights = [5, 8, 11, 14];
  return heights
    .map((height, at) => `<rect x="${(1.2 + at * 3.5).toFixed(1)}" y="${(14.6 - height).toFixed(1)}" width="2.5" height="${height}" rx="1.25" fill="${color}" fill-opacity="${at < lit ? 1 : 0.22}"/>`)
    .join("");
}

/**
 * The earbud: the icon when there is no charge to show, the one the home
 * page's rings have (Noun Project's, `marks.ts`), settled in the tile whole.
 * `dot` is a small ring at its upper right, for a device that is connected
 * and says nothing (the earbud then stands in what is left of the tile);
 * `faint` is for one that is not there to ask.
 */
function earbudSvg(color: string, faint: boolean, dot: boolean): string {
  const opacity = faint ? ' fill-opacity="0.45"' : "";
  const body = LEFT.paths.map((d) => `<path fill-rule="evenodd" fill="${color}"${opacity} d="${d}"/>`).join("");
  return (
    `<g transform="${earbudTransform(dot ? RING_TILE : WHOLE_TILE)}">${body}</g>` +
    (dot ? `<circle cx="13.3" cy="3.6" r="1.9" fill="none" stroke="${color}" stroke-width="1.2"/>` : "")
  );
}

/** The icon as SVG: the tray's, and what the app's views show larger. */
export function trayIconSvg(input: TrayIconInput): string {
  const { color, state } = input;
  let body: string;
  switch (state) {
    case "level":
      body = input.level === null ? "" : input.mode === "percent" ? numberSvg(input.level, color) : input.mode === "bar" ? batterySvg(input.level, color) : signalSvg(input.level, color);
      break;
    // Connected, and nothing to count: the earbud, with a ring that says a question is open.
    case "unknown":
      body = earbudSvg(color, false, true);
      break;
    // Paired and away.
    case "away":
      body = earbudSvg(color, true, false);
      break;
    // Nothing paired, or nothing read yet.
    default:
      body = earbudSvg(color, true, false);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="0 0 ${SIDE} ${SIDE}">${body}</svg>`;
}

/** The icon as an SVG data URI, which `<Image src>` shows in its colors. */
export function traySvg(input: TrayIconInput): string {
  return `data:image/svg+xml,${encodeURIComponent(trayIconSvg(input))}`;
}

/**
 * The icon as the taskbar keeps its colors: the same drawing as a PNG of
 * `side` pixels (the taskbar's own size for an icon), which `Tray.set({ icon })`
 * takes. Falls back to the SVG, in the taskbar's one color, where it cannot
 * be drawn.
 */
export function trayBitmap(input: TrayIconInput, side: number = Taskbar.iconSide()): string {
  try {
    return Taskbar.png(trayIconSvg(input), side);
  } catch (error) {
    console.warn("tray icon:", error);
    return traySvg(input);
  }
}
