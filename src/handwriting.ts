import { PIXELS, SIDE } from "./digits";

export interface Point {
  x: number;
  y: number;
}

/** The digits were scaled to 20 of 28 pixels before they were halved, so a drawing has to be too. */
const FINE = SIDE * 2;
const LONGEST = 20;
/** Half the width of a line, in fine pixels. */
const PEN = 1.4;
/** A drawing smaller than this part of the pad is a tap by accident. */
const SMALLEST = 0.08;

/** Turns lines (from 0 to 1 on the pad) into the pixels the network expects. Null if there is too little. */
export function toPixels(lines: Point[][]): Float32Array | null {
  const points = lines.flat();
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const longest = Math.max(right - left, bottom - top);
  if (!(longest >= SMALLEST)) return null;

  const scale = (LONGEST - 2 * PEN) / longest;
  const place = (dx: number, dy: number) =>
    lines.map((line) => line.map(({ x, y }) => ({ x: (x - left) * scale + dx, y: (y - top) * scale + dy })));
  const middle = (FINE - LONGEST) / 2 + PEN;
  const draft = ink(place(middle, middle));

  // The digits are centred by their weight and not by their edges.
  let [sum, sumX, sumY] = [0, 0, 0];
  draft.forEach((shade, index) => {
    sum += shade;
    sumX += shade * ((index % FINE) + 0.5);
    sumY += shade * (Math.floor(index / FINE) + 0.5);
  });
  const fine = ink(place(middle + FINE / 2 - sumX / sum, middle + FINE / 2 - sumY / sum));
  return halve(fine);
}

/** Moves a digit by whole pixels. What leaves the picture is gone. */
export function shift(pixels: Float32Array, dx: number, dy: number): Float32Array {
  return pixels.map((_, index) => {
    const x = (index % SIDE) - dx;
    const y = Math.floor(index / SIDE) - dy;
    return x < 0 || y < 0 || x >= SIDE || y >= SIDE ? 0 : pixels[y * SIDE + x]!;
  });
}

function ink(lines: Point[][]): Float32Array {
  const picture = new Float32Array(FINE * FINE);
  const reach = PEN + 0.5;
  for (const line of lines) {
    line.forEach((end, index) => {
      const start = line[Math.max(0, index - 1)]!;
      const lastX = Math.min(FINE - 1, Math.max(start.x, end.x) + reach);
      const lastY = Math.min(FINE - 1, Math.max(start.y, end.y) + reach);
      for (let y = Math.max(0, Math.floor(Math.min(start.y, end.y) - reach)); y <= lastY; y++) {
        for (let x = Math.max(0, Math.floor(Math.min(start.x, end.x) - reach)); x <= lastX; x++) {
          const shade = Math.min(1, reach - distance({ x: x + 0.5, y: y + 0.5 }, start, end));
          const place = y * FINE + x;
          picture[place] = Math.max(picture[place]!, shade);
        }
      }
    });
  }
  return picture;
}

function distance(point: Point, start: Point, end: Point): number {
  const [dx, dy] = [end.x - start.x, end.y - start.y];
  const length = dx * dx + dy * dy;
  const along = length ? ((point.x - start.x) * dx + (point.y - start.y) * dy) / length : 0;
  const nearest = Math.min(1, Math.max(0, along));
  return Math.hypot(point.x - start.x - nearest * dx, point.y - start.y - nearest * dy);
}

function halve(fine: Float32Array): Float32Array {
  return Float32Array.from({ length: PIXELS }, (_, index) => {
    const corner = Math.floor(index / SIDE) * 2 * FINE + (index % SIDE) * 2;
    return (fine[corner]! + fine[corner + 1]! + fine[corner + FINE]! + fine[corner + FINE + 1]!) / 4;
  });
}
