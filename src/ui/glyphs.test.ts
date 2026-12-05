// `nsh test` runs this file in a headless runner: the ring a charge is drawn
// as, and the marks of the earbuds and the charging case, read back out of
// the image sources they become.
import { expect, test } from "nsh/test";
import { glyphSrc, ringSrc, type GlyphName } from "./glyphs";

/** An image source's SVG. */
function svg(source: string): string {
  const prefix = "data:image/svg+xml,";
  expect(source.startsWith(prefix)).toBe(true);
  return decodeURIComponent(source.slice(prefix.length));
}

test("an arc starts at twelve o'clock and runs clockwise", () => {
  const drawing = svg(ringSrc(88, 8, "#track", "#arc", 0.25));
  // The band is 8 wide in a ring 88 across, so the line runs 40 from the center (44, 44).
  expect(drawing).toContain('d="M 44.00 4.00 A 40 40 0 0 1 84.00 44.00"');
  expect(drawing).toContain('stroke="#arc" stroke-width="8" stroke-linecap="round"');
});

test("an arc longer than half way round turns by the long side", () => {
  expect(svg(ringSrc(88, 8, "#track", "#arc", 0.8))).toMatch(/A 40 40 0 1 1 /);
});

test("a full charge is a whole circle, an empty one only the track", () => {
  const full = svg(ringSrc(88, 8, "#track", "#arc", 1));
  expect(full.match(/<circle /g)?.length).toBe(2);
  expect(full).not.toContain("<path");

  const empty = svg(ringSrc(88, 8, "#track", "#arc", 0));
  expect(empty.match(/<circle /g)?.length).toBe(1);
  expect(empty).not.toContain("#arc");
});

test("a share outside 0 to 1 is held at the nearer end", () => {
  expect(svg(ringSrc(88, 8, "#t", "#a", 1.4))).toContain("#a");
  expect(svg(ringSrc(88, 8, "#t", "#a", 1.4))).not.toContain("<path");
  expect(svg(ringSrc(88, 8, "#t", "#a", -0.2))).not.toContain("#a");
});

test("the track is whole whatever the charge", () => {
  expect(svg(ringSrc(100, 10, "rgba(0,0,0,0.1)", "#arc", 0.5))).toContain(
    '<circle cx="50" cy="50" r="45" fill="none" stroke="rgba(0,0,0,0.1)" stroke-width="10"/>',
  );
});

const MARKS: readonly GlyphName[] = ["buds", "bud-left", "bud-right", "case"];

/** The paths of a mark: the `d` of each, in their order. */
function outlines(mark: GlyphName): string[] {
  return [...svg(glyphSrc(mark, "#shape", 40)).matchAll(/<path [^>]* d="([^"]+)"/g)].map((match) => match[1]);
}

/** A mark's viewBox as its four numbers. */
function box(mark: GlyphName): number[] {
  const view = svg(glyphSrc(mark, "#shape", 40)).match(/ viewBox="([^"]+)"/)?.[1] ?? "";
  return view.split(" ").map(Number);
}

/** How many closed outlines a path is made of. Each one begins with an M. */
function outlinesIn(d: string): number {
  return d.match(/M/g)?.length ?? 0;
}

test("every mark is one color in a square box, its hollows by the even-odd rule", () => {
  for (const mark of MARKS) {
    const drawing = svg(glyphSrc(mark, "#shape", 40));
    expect(drawing).toContain('width="40" height="40"');
    expect(drawing).not.toContain("<circle");
    const [x, y, width, height] = box(mark);
    expect(width).toBe(height);
    expect(width > 0).toBe(true);
    expect(x).not.toBe(NaN);
    expect(y).not.toBe(NaN);
    // Absolute commands alone, each written out: what the renderer of nsh reads for sure.
    const paths = outlines(mark);
    expect(paths.length > 0).toBe(true);
    for (const path of drawing.match(/<path [^>]+>/g) ?? []) {
      expect(path).toContain('fill-rule="evenodd"');
      expect(path).toContain('fill="#shape"');
    }
    for (const d of paths) expect(d).toMatch(/^[MLCZ][MLCZ0-9. -]*Z$/);
  }
});

test("each earbud is alone in the middle of its own square, and the pair fills a wider one", () => {
  // The boxes were measured off the icons: an earbud is tall, the case wide, the pair wider still.
  expect(box("bud-left")).toEqual([-4.5, 10.59, 59.44, 59.44]);
  expect(box("bud-right")).toEqual([44.79, 27.75, 59.47, 59.47]);
  expect(box("buds")).toEqual([3.04, 2.07, 93.67, 93.67]);
  expect(box("case")).toEqual([1.32, 1.32, 97.36, 97.36]);
});

test("the pair is the left earbud's paths and then the right's", () => {
  const left = outlines("bud-left");
  const right = outlines("bud-right");
  expect(left.length).toBe(3);
  expect(right.length).toBe(3);
  expect(outlines("buds")).toEqual([...left, ...right]);
});

test("what is hollow in a mark is an outline within the path that holds it", () => {
  // The stem is solid; the dome holds its sensor; the ear's tip, its vent; the case's body, its light.
  const [stem, dome, tip] = outlines("bud-left");
  expect(outlinesIn(stem)).toBe(1);
  expect(outlinesIn(dome)).toBe(2);
  expect(outlinesIn(tip)).toBe(2);
  const [lid, body] = outlines("case");
  expect(outlinesIn(lid)).toBe(1);
  expect(outlinesIn(body)).toBe(2);
});
