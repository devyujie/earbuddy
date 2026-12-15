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

/** One digit's drawing: stroked, 8 tall and as wide as `wide`, written with its left and top edges at 0. */
interface Digit {
  d: string;
  wide: number;
}

/**
 * The digits 0 to 9 as Tabler Icons draws its small numbers (MIT, see
 * THIRD_PARTY_NOTICES.md), toward no fill and round-ended strokes of 2.
 */
const DIGITS: Record<string, Digit> = {
  "0": { d: "M0 2v4a2 2 0 1 0 4 0v-4a2 2 0 1 0 -4 0", wide: 4 },
  "1": { d: "M0 0h1v8", wide: 1 },
  "2": { d: "M0 0h3a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3", wide: 4 },
  "3": { d: "M0 0h2.5a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1 -1.5 1.5h-1.5h1.5a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1 -1.5 1.5h-2.5", wide: 4 },
  "4": { d: "M0 0v3a1 1 0 0 0 1 1h3M4 0v8", wide: 4 },
  "5": { d: "M0 7a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3v-4h4", wide: 4 },
  "6": { d: "M4 1a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v6a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3", wide: 4 },
  "7": { d: "M0 0h4l-2 8", wide: 4 },
  "8": { d: "M2 4h-1a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1", wide: 4 },
  "9": { d: "M0 7a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-6a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3", wide: 4 },
};

/** How far one digit stands from the next. */
const DIGIT_GAP = 4;

/**
 * How wide the numbers of one, two and three digits are taken to be when
 * their size is chosen: every number of as many digits is drawn the same
 * size, so that the charge does not seem to change typeface from 9 to 10,
 * from 19 to 20, nor from 99 to 100.
 */
const DIGIT_WIDTH: readonly number[] = [8, 12, 17];

/** The most, of the box's 16, that a number's strokes may cover. */
const INK = 14.6;

/**
 * The charge as a number (8, 80, 100), standing in the middle of the box,
 * as tall as two digits have room to be.
 */
function numberSvg(level: number, color: string): string {
  const digits = [...String(Math.round(level))];
  const glyphs = digits.map((digit) => DIGITS[digit]);
  const wide = glyphs.reduce((sum, glyph) => sum + glyph.wide, 0) + DIGIT_GAP * (glyphs.length - 1);
  // Strokes of 2 reach a unit past the drawing on every side.
  const scale = Math.min(1.4, INK / (DIGIT_WIDTH[Math.min(digits.length, DIGIT_WIDTH.length) - 1] + 2));
  let at = 0;
  const paths = glyphs
    .map((glyph) => {
      const left = at;
      at += glyph.wide + DIGIT_GAP;
      return `<path d="${glyph.d}" transform="translate(${left} 0)"/>`;
    })
    .join("");
  const left = (SIDE - wide * scale) / 2;
  const top = (SIDE - 10 * scale) / 2 + scale;
  return `<g transform="translate(${left.toFixed(2)} ${top.toFixed(2)}) scale(${scale.toFixed(3)})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g>`;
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
 * `faint` is for a device that is not there to ask.
 */
function earbudSvg(color: string, faint: boolean): string {
  const opacity = faint ? ' fill-opacity="0.45"' : "";
  const body = LEFT.paths.map((d) => `<path fill-rule="evenodd" fill="${color}"${opacity} d="${d}"/>`).join("");
  return `<g transform="${earbudTransform(WHOLE_TILE)}">${body}</g>`;
}

/** The icon as SVG: the tray's, and what the app's views show larger. */
export function trayIconSvg(input: TrayIconInput): string {
  const { color, state } = input;
  let body: string;
  switch (state) {
    case "level":
      body = input.level === null ? "" : input.mode === "percent" ? numberSvg(input.level, color) : input.mode === "bar" ? batterySvg(input.level, color) : signalSvg(input.level, color);
      break;
    // Connected, and nothing to count: the earbud as the icon draws it for a device that is away, in the green that says connected.
    case "unknown":
      body = earbudSvg(color, false);
      break;
    // Paired and away; nothing paired, or nothing read yet.
    default:
      body = earbudSvg(color, true);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="0 0 ${SIDE} ${SIDE}">${body}</svg>`;
}

/** Bounded cache of encoded tray SVG data URIs (used heavily by SettingsPage's TrayPreview and Segmented controls). */
const TRAY_SVG_CACHE = new Map<string, string>();
const MAX_TRAY_SVG_CACHE = 128;

/** The icon as an SVG data URI, which `<Image src>` shows in its colors. */
export function traySvg(input: TrayIconInput): string {
  const key = `${input.mode}|${input.state}|${input.level ?? ""}|${input.color}`;
  const hit = TRAY_SVG_CACHE.get(key);
  if (hit !== undefined) return hit;
  const uri = `data:image/svg+xml,${encodeURIComponent(trayIconSvg(input))}`;
  if (TRAY_SVG_CACHE.size >= MAX_TRAY_SVG_CACHE) TRAY_SVG_CACHE.clear();
  TRAY_SVG_CACHE.set(key, uri);
  return uri;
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
