// `nsh test` runs this file in a headless runner: the earbud the tray shows
// when there is no charge to show, read back out of the SVG it is drawn as,
// the tile it is set in, and the numbers a charge is drawn as.
import { expect, test } from "nsh/test";
import { LEFT, LEFT_INK, RING_TILE, WHOLE_TILE, earbudTransform, type Tile } from "./marks";
import { trayIconSvg, type TrayState } from "./trayIcons";

/** An icon with nothing to count, in one color, whatever its state. */
function icon(state: TrayState): string {
  return trayIconSvg({ mode: "percent", level: null, state, color: "#ink" });
}

/** The outlines drawn in an icon, each path's `d`, in their order. */
function outlines(drawing: string): string[] {
  return [...drawing.matchAll(/<path [^>]*?\bd="([^"]+)"/g)].map((match) => match[1]);
}

/** The charge as a number, in the same color. */
function number(level: number): string {
  return trayIconSvg({ mode: "percent", level, state: "level", color: "#ink" });
}

test("the tray's earbud is the one the home page's rings have, hollows and all", () => {
  // The Noun Project earbud's paths as `marks.ts` keeps them, not a drawing of the app's own.
  for (const state of ["unknown", "away"] as const) {
    expect(outlines(icon(state))).toEqual([...LEFT.paths]);
    expect(icon(state).match(/fill-rule="evenodd"/g)?.length).toBe(3);
  }
});

test("connected and saying nothing: the earbud as the icon draws it for a device that is away, at its whole color", () => {
  // The same drawing as for one that is away; the color alone (the tray's green, `trayColor`) says connected.
  const drawing = icon("unknown");
  expect(drawing).toContain('transform="translate(1.210 -2.851) scale(0.26918)"');
  expect(drawing).not.toContain("fill-opacity");
  expect(drawing).not.toContain("<circle");
});

test("paired and away, or nothing to show: the earbud whole in the tile, faint", () => {
  // None of the three has the ring, and all of them are drawn at less than their color.
  for (const state of ["away", "none", "waiting"] as const) {
    const drawing = icon(state);
    expect(drawing).toContain('transform="translate(1.210 -2.851) scale(0.26918)"');
    expect(drawing.match(/fill-opacity="0.45"/g)?.length).toBe(3);
    expect(drawing).not.toContain("<circle");
  }
});

test("a charge is a number, a battery or bars, never an earbud", () => {
  // What stands for a charge is strokes and rectangles; the earbud's curves are nowhere in them.
  const level = (mode: "percent" | "bar" | "signal") => trayIconSvg({ mode, level: 62, state: "level", color: "#ink" });
  for (const mode of ["percent", "bar", "signal"] as const) {
    expect(level(mode)).not.toContain(LEFT.paths[0]);
    expect(level(mode)).not.toContain("<circle");
  }
  expect(level("bar")).toContain("<rect");
  expect(level("signal").match(/<rect /g)?.length).toBe(4);
});

test("a number is drawn with the digits of Tabler Icons, stroked and round-ended", () => {
  const EIGHT = "M2 4h-1a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1";
  const ZERO = "M0 2v4a2 2 0 1 0 4 0v-4a2 2 0 1 0 -4 0";
  // "80": the 8 stands four ahead of the 0, as in Tabler's own number.
  expect(outlines(number(80))).toEqual([EIGHT, ZERO]);
  expect(number(80)).toContain(`<path d="${ZERO}" transform="translate(8 0)"/>`);
  expect(outlines(number(7))).toEqual(["M0 0h4l-2 8"]);
  // The 4 is one path of two strokes.
  expect(outlines(number(4))).toEqual(["M0 0v3a1 1 0 0 0 1 1h3M4 0v8"]);
  expect(number(62)).toContain('fill="none" stroke="#ink" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
});

/** Where a number is written in the box of 16: its scale, where its strokes begin at the top, and where its middle lies across. */
function box(level: number): { scale: number; top: number; middle: number } {
  const [, left, top, scale] = number(level).match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)"/) ?? [];
  const digits = [...String(level)];
  // A digit is 4 wide, the 1 alone 1; four stand between two.
  const wide = digits.reduce((sum, digit) => sum + (digit === "1" ? 1 : 4), 0) + 4 * (digits.length - 1);
  return { scale: Number(scale), top: Number(top) - Number(scale), middle: Number(left) + (wide * Number(scale)) / 2 };
}

test("a number stands in the middle of the box, and is one size for as many digits as it has", () => {
  // Near enough: a hundredth of a point.
  const near = (value: number, wanted: number) => expect(Math.abs(value - wanted) < 0.01).toBe(true);
  for (const level of [7, 10, 62, 100]) {
    const { scale, top, middle } = box(level);
    near(middle, 8);
    // As much room above its strokes as below: 10 tall at its scale, in the 16 of the box.
    near(top, 16 - (top + 10 * scale));
  }
  // Two digits are as tall as the box has room for side by side, the same from 10 to 99; one alone is larger; three are squeezed.
  expect(box(10).scale).toBe(box(99).scale);
  near(box(62).scale, 14.6 / 14);
  near(box(7).scale, 1.4);
  near(box(100).scale, 14.6 / 19);
});

test("the earbud is set in a tile as large as it comes, in its middle", () => {
  const place = (tile: Tile): number[] =>
    earbudTransform(tile).match(/^translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)$/)?.slice(1).map(Number) ?? [];
  for (const tile of [WHOLE_TILE, RING_TILE]) {
    const [x, y, scale] = place(tile);
    const wide = (LEFT_INK.maxX - LEFT_INK.minX) * scale;
    const tall = (LEFT_INK.maxY - LEFT_INK.minY) * scale;
    // An earbud is taller than it is wide: it is the height that fills the tile, never more.
    expect(wide <= tile.w).toBe(true);
    expect(Math.abs(tall - tile.h) < 0.01).toBe(true);
    // The same room on the left as on the right, above as below.
    expect(Math.abs(x + LEFT_INK.minX * scale - (tile.x + (tile.w - wide) / 2)) < 0.001).toBe(true);
    expect(Math.abs(y + LEFT_INK.minY * scale - (tile.y + (tile.h - tall) / 2)) < 0.001).toBe(true);
  }
});
