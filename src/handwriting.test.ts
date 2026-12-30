import { describe, expect, it } from "vitest";
import { SIDE } from "./digits";
import { shift, toPixels, type Point } from "./handwriting";

const line = (...points: [number, number][]): Point[] => points.map(([x, y]) => ({ x, y }));
const stick = [line([0.5, 0.2], [0.5, 0.8])];

function centre(pixels: Float32Array): [number, number] {
  let [sum, x, y] = [0, 0, 0];
  pixels.forEach((shade, index) => {
    sum += shade;
    x += shade * ((index % SIDE) + 0.5);
    y += shade * (Math.floor(index / SIDE) + 0.5);
  });
  return [x / sum, y / sum];
}

describe("handwriting", () => {
  it("makes the same picture of a small digit in a corner and a big one in the middle", () => {
    const small = toPixels([line([0.1, 0.1], [0.1, 0.25], [0.2, 0.25])])!;
    const big = toPixels([line([0.2, 0.1], [0.2, 0.7], [0.6, 0.7])])!;
    small.forEach((shade, index) => expect(shade).toBeCloseTo(big[index]!, 3));
  });

  it("puts the weight in the middle", () => {
    const [x, y] = centre(toPixels([line([0.2, 0.1], [0.2, 0.7], [0.6, 0.7])])!);
    expect(x).toBeCloseTo(SIDE / 2, 1);
    expect(y).toBeCloseTo(SIDE / 2, 1);
  });

  it("scales to ten of the fourteen rows", () => {
    const pixels = toPixels(stick)!;
    const rows = Array.from({ length: SIDE }, (_, y) => pixels.slice(y * SIDE, (y + 1) * SIDE));
    expect(rows.filter((row) => row.some((shade) => shade > 0.2))).toHaveLength(10);
  });

  it("ignores nothing, a tap and a tiny scratch", () => {
    expect(toPixels([])).toBeNull();
    expect(toPixels([line([0.5, 0.5])])).toBeNull();
    expect(toPixels([line([0.5, 0.5], [0.52, 0.5])])).toBeNull();
  });

  it("shifts a digit and drops what falls out", () => {
    const pixels = toPixels(stick)!;
    expect(shift(shift(pixels, 1, -1), -1, 1)).toEqual(pixels);
    expect(shift(pixels, SIDE, 0).every((shade) => shade === 0)).toBe(true);
  });
});
