// `nsh test` runs this file in a headless runner: how the usage heatmap is
// laid out in the width it has, read back out of the numbers the grid is
// drawn from. Its squares stood in no window wider than about 1400 points
// until 2026-12-10: the gap went to the plot as a share of a square, and
// once the squares were farther apart than they were wide that share passed
// one, where a band scale makes a band narrower than nothing.
import { expect, test } from "nsh/test";
import { LEAST_GAP, shape, WEEK_LABEL } from "./heatmap";

/** The widths a page of the home page takes, from a window too narrow for its least to one wider than any screen. */
const WIDTHS = Array.from({ length: 200 }, (_, at) => 120 + at * 16);

/** Whether two numbers say the same length: laid out in points, they may differ in the last of their decimals. */
const same = (one: number, other: number): boolean => Math.abs(one - other) < 1e-6;

test("the gap is a share of a square's step, under one however wide the page is", () => {
  let apart = 0;
  for (const room of WIDTHS) {
    for (const named of [false, true]) {
      const laid = shape(room, named);
      // What the page leaves between the squares, and no more: a band scale makes a step of the square and the gap, and takes from it the share the gap is.
      expect(laid.inner).toBeGreaterThan(0);
      expect(laid.inner).toBeLessThan(1);
      expect(same(laid.inner * (laid.cell + laid.between), laid.between)).toBe(true);
      // Nine weeks at the least and fifty-three at the most; a square from eight to thirteen points, with three between at the least.
      expect(laid.weeks).toBeGreaterThanOrEqual(9);
      expect(laid.weeks).toBeLessThanOrEqual(53);
      expect(laid.cell).toBeGreaterThanOrEqual(8);
      expect(laid.cell).toBeLessThanOrEqual(13);
      expect(laid.between).toBeGreaterThanOrEqual(LEAST_GAP);
      // The width and the height are the squares' with the gaps.
      expect(same(laid.width, laid.weeks * laid.cell + (laid.weeks - 1) * laid.between)).toBe(true);
      expect(laid.height).toBe(7 * laid.cell + 6 * laid.between);
      if (laid.between >= laid.cell) apart += 1;
    }
  }
  // Among them is the width that drew nothing: a maximized window, where the squares stand farther apart than they are wide.
  expect(apart).toBeGreaterThan(100);
});

test("the grid is as wide as the page wherever the weeks fit, and wider gaps take the rest", () => {
  // In a window of the usual width: fifty-three weeks of thirteen-point squares, the page's width to the last point (the weekday column stands before them).
  const usual = shape(900, true);
  expect(usual.weeks).toBe(53);
  expect(usual.cell).toBe(13);
  expect(same(usual.width, 900 - WEEK_LABEL - LEAST_GAP)).toBe(true);
  // In a window too narrow for the least weeks to have their squares at their largest: nine weeks, eight points each, the least room between them.
  const narrow = shape(120, true);
  expect(narrow.weeks).toBe(9);
  expect(narrow.cell).toBe(8);
  expect(narrow.between).toBe(LEAST_GAP);
  // In a maximized one: the same squares, farther apart; a square is still a square, and the gap is most of a step.
  const wide = shape(1800, true);
  expect(wide.weeks).toBe(53);
  expect(wide.cell).toBe(13);
  expect(wide.between).toBeGreaterThan(wide.cell);
  expect(wide.inner).toBeGreaterThan(0.5);
  expect(wide.inner).toBeLessThan(1);
  expect(same(wide.width, 1800 - WEEK_LABEL - LEAST_GAP)).toBe(true);
});
