export const SIDE = 14;
export const PIXELS = SIDE * SIDE;
export const ANSWERS = 10;

const RECORD = 1 + PIXELS / 2;
const LEVELS = 15;

export interface Digit {
  /** From 0 (paper) to 1 (ink), row by row. */
  pixels: Float32Array;
  answer: number;
}

/** Reads the file that tools/pack_digits.py makes. */
export function unpack(bytes: Uint8Array): Digit[] {
  if (bytes.length === 0 || bytes.length % RECORD) throw new Error("The file with the digits is damaged");
  const digits: Digit[] = [];
  for (let start = 0; start < bytes.length; start += RECORD) {
    const pixels = new Float32Array(PIXELS);
    for (let index = 0; index < PIXELS; index++) {
      const pair = bytes[start + 1 + (index >> 1)]!;
      pixels[index] = (index % 2 ? pair & 15 : pair >> 4) / LEVELS;
    }
    digits.push({ pixels, answer: bytes[start]! });
  }
  return digits;
}

export async function loadDigits(url: string): Promise<Digit[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The digits did not arrive (${response.status})`);
  return unpack(new Uint8Array(await response.arrayBuffer()));
}
