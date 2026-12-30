import { ANSWERS, PIXELS } from "./digits";
import type { Network, Thought } from "./network";

export interface Neuron {
  layer: "hidden" | "answer";
  index: number;
}

/**
 * How much every pixel counts for a neuron, for or against.
 *
 * A hidden neuron always wants the same picture. An answer doesn't: the silent neurons have no say, so its
 * picture depends on the digit. For that digit it is exact, because without the silent ones only sums are left.
 */
export function wanted(network: Network, { layer, index }: Neuron, { hidden }: Thought): Float32Array {
  const { size, input } = network;
  if (layer === "hidden") return input.slice(index * PIXELS, (index + 1) * PIXELS);
  const picture = new Float32Array(PIXELS);
  for (let neuron = 0; neuron < size; neuron++) {
    if (hidden[neuron] === 0) continue;
    const share = vote(network, neuron, index);
    for (let pixel = 0; pixel < PIXELS; pixel++) picture[pixel]! += share * input[neuron * PIXELS + pixel]!;
  }
  return picture;
}

/** How much a hidden neuron speaks for one answer, compared with what it says for the others on average. */
export function vote(network: Network, neuron: number, answer: number): number {
  const { size, output } = network;
  let sum = 0;
  for (let other = 0; other < ANSWERS; other++) sum += output[other * size + neuron]!;
  return output[answer * size + neuron]! - sum / ANSWERS;
}

/** The answers a hidden neuron speaks for and against, the strongest first. */
export function sides(network: Network, neuron: number): { pro: number[]; contra: number[] } {
  const votes = Array.from({ length: ANSWERS }, (_, answer) => ({
    answer,
    vote: vote(network, neuron, answer),
  }));
  const loud = Math.max(...votes.map(({ vote }) => Math.abs(vote))) / 2;
  const pick = (sign: number) =>
    votes
      .filter(({ vote }) => vote * sign > loud)
      .sort((one, other) => (other.vote - one.vote) * sign)
      .slice(0, 3)
      .map(({ answer }) => answer);
  return { pro: pick(1), contra: pick(-1) };
}
