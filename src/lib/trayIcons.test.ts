// `nsh test` runs this file in a headless runner: the earbud the tray shows
// when there is no charge to show, read back out of the SVG it is drawn as,
// and the tile it is set in.
import { expect, test } from "nsh/test";
import { LEFT, LEFT_INK, RING_TILE, WHOLE_TILE, earbudTransform, type Tile } from "./marks";
import { trayIconSvg, type TrayState } from "./trayIcons";

/** An icon with nothing to count, in one color, whatever its state. */
function icon(state: TrayState): string {
  return trayIconSvg({ mode: "percent", level: null, state, color: "#ink" });
}

/** The outlines drawn in an icon, each path's `d`, in their order. */
function outlines(drawing: string): string[] {
  return [...drawing.matchAll(/<path [^>]* d="([^"]+)"/g)].map((match) => match[1]);
}

test("the tray's earbud is the one the home page's rings have, hollows and all", () => {
  // The Noun Project earbud's paths as `marks.ts` keeps them, not a drawing of the app's own.
  for (const state of ["unknown", "away"] as const) {
    expect(outlines(icon(state))).toEqual([...LEFT.paths]);
    expect(icon(state).match(/fill-rule="evenodd"/g)?.length).toBe(3);
  }
});

test("connected and saying nothing: the earbud in the corner, and a ring that says a question is open", () => {
  const drawing = icon("unknown");
  expect(drawing).toContain('transform="translate(0.068 -0.680) scale(0.21534)"');
  expect(drawing).toContain('<circle cx="13.3" cy="3.6" r="1.9" fill="none" stroke="#ink" stroke-width="1.2"/>');
  expect(drawing).not.toContain("fill-opacity");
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

test("a charge is still a number, a battery or bars, never an earbud", () => {
  // What stands for a charge is strokes and rectangles; the earbud's curves are nowhere in them.
  const level = (mode: "percent" | "bar" | "signal") => trayIconSvg({ mode, level: 62, state: "level", color: "#ink" });
  for (const mode of ["percent", "bar", "signal"] as const) {
    expect(level(mode)).not.toContain(LEFT.paths[0]);
    expect(level(mode)).not.toContain("<circle");
  }
  expect(level("bar")).toContain("<rect");
  expect(level("signal").match(/<rect /g)?.length).toBe(4);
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
