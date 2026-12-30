import { ANSWERS, PIXELS, SIDE, type Digit } from "./digits";
import type { Random } from "./random";

const MOMENTUM = 0.9;
/** Pulls every weight a little towards zero, so the ones nobody needs fade away. */
const DECAY = 0.001;
/** Pulls every pixel weight towards its neighbours. Without it the neurons work as well but look like noise. */
const SMOOTHING = 0.02;

/** What every neuron says about one digit. */
export interface Thought {
  hidden: Float32Array;
  /** Adds up to 1. */
  answers: Float32Array;
}

/**
 * 196 pixels, one layer of hidden neurons and ten answers.
 * A hidden neuron stays silent (0) until its sum is above zero.
 */
export class Network {
  /** Row by row: the pixels of hidden neuron 0, then of neuron 1 and so on. */
  readonly input: Float32Array;
  readonly inputBias: Float32Array;
  /** Row by row: what every hidden neuron tells answer 0, then answer 1 and so on. */
  readonly output: Float32Array;
  readonly outputBias: Float32Array;
  readonly isOff: boolean[];

  private readonly speeds: Map<Float32Array, Float32Array>;
  private readonly slopes: Map<Float32Array, Float32Array>;

  constructor(
    readonly size: number,
    random: Random,
  ) {
    const noise = (length: number, spread: number) =>
      Float32Array.from({ length }, () => random.normal() * spread);
    this.input = noise(size * PIXELS, 0.03);
    // A start above zero, because a neuron that is silent for every digit can never learn.
    this.inputBias = new Float32Array(size).fill(0.3);
    this.output = noise(size * ANSWERS, 0.3);
    this.outputBias = new Float32Array(ANSWERS);
    this.isOff = Array<boolean>(size).fill(false);
    const all = [this.input, this.inputBias, this.output, this.outputBias];
    this.speeds = new Map(all.map((weights) => [weights, new Float32Array(weights.length)]));
    this.slopes = new Map(all.map((weights) => [weights, new Float32Array(weights.length)]));
  }

  think(pixels: Float32Array): Thought {
    const { size, input, output } = this;
    const hidden = new Float32Array(size);
    for (let neuron = 0; neuron < size; neuron++) {
      if (this.isOff[neuron]) continue;
      let sum = this.inputBias[neuron]!;
      const row = neuron * PIXELS;
      for (let pixel = 0; pixel < PIXELS; pixel++) sum += input[row + pixel]! * pixels[pixel]!;
      hidden[neuron] = Math.max(0, sum);
    }
    const answers = new Float32Array(ANSWERS);
    for (let answer = 0; answer < ANSWERS; answer++) {
      let sum = this.outputBias[answer]!;
      for (let neuron = 0; neuron < size; neuron++) sum += output[answer * size + neuron]! * hidden[neuron]!;
      answers[answer] = sum;
    }
    softmax(answers);
    return { hidden, answers };
  }

  /** One step of learning: guess, compare with the right answers, move every weight a little downhill. */
  learn(batch: Digit[], rate: number): void {
    for (const digit of batch) this.addSlopes(digit);
    this.addRoughness(batch.length);
    for (const [weights, slope] of this.slopes) {
      const speed = this.speeds.get(weights)!;
      const isBias = weights === this.inputBias || weights === this.outputBias;
      for (let index = 0; index < weights.length; index++) {
        const pull = isBias ? 0 : DECAY * weights[index]!;
        speed[index] = MOMENTUM * speed[index]! - rate * (slope[index]! / batch.length + pull);
        weights[index]! += speed[index]!;
      }
      slope.fill(0);
    }
  }

  /** Backpropagation: how much each weight is to blame for the mistake on this digit. */
  private addSlopes({ pixels, answer: right }: Digit): void {
    const { size, input, inputBias, output, outputBias, slopes } = this;
    const { hidden, answers } = this.think(pixels);
    const blame = new Float32Array(size);
    for (let answer = 0; answer < ANSWERS; answer++) {
      const error = answers[answer]! - (answer === right ? 1 : 0);
      slopes.get(outputBias)![answer]! += error;
      for (let neuron = 0; neuron < size; neuron++) {
        const weight = answer * size + neuron;
        slopes.get(output)![weight]! += error * hidden[neuron]!;
        blame[neuron]! += error * output[weight]!;
      }
    }
    const inputSlope = slopes.get(input)!;
    for (let neuron = 0; neuron < size; neuron++) {
      if (hidden[neuron] === 0) continue;
      const share = blame[neuron]!;
      slopes.get(inputBias)![neuron]! += share;
      const row = neuron * PIXELS;
      for (let pixel = 0; pixel < PIXELS; pixel++) inputSlope[row + pixel]! += share * pixels[pixel]!;
    }
  }

  private addRoughness(times: number): void {
    const { input } = this;
    const slope = this.slopes.get(input)!;
    for (let index = 0; index < input.length; index++) {
      const x = index % SIDE;
      const y = Math.floor((index % PIXELS) / SIDE);
      const around =
        (x > 0 ? input[index - 1]! : 0) +
        (x < SIDE - 1 ? input[index + 1]! : 0) +
        (y > 0 ? input[index - SIDE]! : 0) +
        (y < SIDE - 1 ? input[index + SIDE]! : 0);
      slope[index]! += times * SMOOTHING * (input[index]! - around / 4);
    }
  }
}

function softmax(values: Float32Array): void {
  const top = Math.max(...values);
  let sum = 0;
  for (let index = 0; index < values.length; index++) sum += values[index] = Math.exp(values[index]! - top);
  for (let index = 0; index < values.length; index++) values[index]! /= sum;
}

/** The answer with the highest number. */
export function strongest(answers: Float32Array): number {
  return answers.indexOf(Math.max(...answers));
}
