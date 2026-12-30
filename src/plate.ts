import { PIXELS, SIDE } from "./digits";

type Colour = readonly [number, number, number];

export const SHEET: Colour = [230, 234, 238];
export const INK: Colour = [3, 11, 18];
export const AGAINST: Colour = [139, 0, 86];
const FAINT: Colour = [187, 194, 201];

export const css = ([red, green, blue]: Colour, alpha = 1) => `rgb(${red} ${green} ${blue} / ${alpha})`;

export type Plate = Colour[];

const mix = (from: Colour, to: Colour, part: number): Colour => [
  from[0] + (to[0] - from[0]) * part,
  from[1] + (to[1] - from[1]) * part,
  from[2] + (to[2] - from[2]) * part,
];

/** A digit as ink on paper. */
export function digitPlate(pixels: Float32Array): Plate {
  return Array.from(pixels, (shade) => mix(SHEET, INK, shade));
}

/** What a neuron wants to see: ink for "a line here", magenta for "no line here". */
export function wantedPlate(wanted: Float32Array, loudest = loudestOf(wanted)): Plate {
  return Array.from(wanted, (weight) =>
    mix(SHEET, weight > 0 ? INK : AGAINST, Math.min(1, Math.abs(weight) / loudest)),
  );
}

/** The same digit, every pixel in the colour of what it does to a neuron. */
export function effectPlate(pixels: Float32Array, wanted: Float32Array): Plate {
  const effects = wanted.map((weight, index) => weight * pixels[index]!);
  const loudest = loudestOf(effects);
  return Array.from(effects, (effect, index) => {
    const base = mix(SHEET, FAINT, pixels[index]!);
    return mix(base, effect > 0 ? INK : AGAINST, Math.min(1, Math.abs(effect) / loudest));
  });
}

export function loudestOf(values: Float32Array): number {
  return values.reduce((most, value) => Math.max(most, Math.abs(value)), 1e-6);
}

/** Puts a plate on a canvas of 14 x 14 pixels, the style sheet makes it bigger. */
export function paint(canvas: HTMLCanvasElement, plate: Plate): void {
  const image = new ImageData(SIDE, SIDE);
  for (let index = 0; index < PIXELS; index++) image.data.set([...plate[index]!, 255], index * 4);
  canvas.getContext("2d")!.putImageData(image, 0, 0);
}

export function createPlate(): HTMLCanvasElement {
  return Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
}

/** Fits the pixels of a canvas to its size on the screen. */
export function fit(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const width = Math.round(canvas.clientWidth * devicePixelRatio);
  const height = Math.round(canvas.clientHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const context = canvas.getContext("2d")!;
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  return context;
}
