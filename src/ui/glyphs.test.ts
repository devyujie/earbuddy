// `nsh test` runs this file in a headless runner: the ring a charge is drawn
// as, and the marks of the earbuds, read back out of the image sources they become.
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

/** The path data of a mark's every outline. */
function outlines(mark: GlyphName): string[] {
  return svg(glyphSrc(mark, "#shape", 36)).match(/ d="[^"]+"/g) ?? [];
}

test("every mark is drawn in one color, hollow by the even-odd rule", () => {
  for (const mark of ["buds", "bud-left", "bud-right"] as const) {
    const drawing = svg(glyphSrc(mark, "#shape", 36));
    expect(drawing).toContain('width="36" height="36"');
    expect(drawing).not.toContain("<circle");
    expect(drawing).not.toContain("<ellipse");
    for (const path of drawing.match(/<path [^>]+>/g) ?? []) {
      expect(path).toContain('fill-rule="evenodd"');
      expect(path).toContain('fill="#shape"');
    }
  }
});

test("the left and the right earbud are the two of the pair, each alone in the middle of its box", () => {
  const [left, right] = outlines("buds");
  expect(outlines("bud-left")).toEqual([left]);
  expect(outlines("bud-right")).toEqual([right]);
  // An earbud holds one half of the 15 by 15 box, so the box is moved half a box to set it in the middle.
  expect(svg(glyphSrc("buds", "#s", 24))).toContain('viewBox="0 0 15 15"');
  expect(svg(glyphSrc("bud-left", "#s", 24))).toContain('viewBox="-4 0 15 15"');
  expect(svg(glyphSrc("bud-right", "#s", 24))).toContain('viewBox="4 0 15 15"');
});

test("an earbud's touch spot is a hollow, the way teenyicons draws it", () => {
  const [left] = outlines("bud-left");
  expect(left).toContain("M4 4H2V3H4V4Z");
});
