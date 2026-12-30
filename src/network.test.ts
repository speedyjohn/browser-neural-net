import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANSWERS, PIXELS, SIDE, unpack, type Digit } from "./digits";
import { sides, wanted } from "./explain";
import { Network, strongest } from "./network";
import { Random } from "./random";
import { LAST, Training } from "./training";

const digits = unpack(readFileSync("public/digits.bin"));
const book = digits.slice(0, 5000);
const examDigits = digits.slice(5000);

const loss = (network: Network, { pixels, answer }: Digit) =>
  -Math.log(network.think(pixels).answers[answer]!);

describe("digits", () => {
  it("are 6000, with every answer about as often", () => {
    expect(digits).toHaveLength(6000);
    for (let answer = 0; answer < ANSWERS; answer++) {
      expect(digits.filter((digit) => digit.answer === answer).length).toBeGreaterThan(450);
    }
  });

  it("are refused when the file is cut off", () => {
    expect(() => unpack(new Uint8Array(0))).toThrow();
    expect(() => unpack(new Uint8Array(100))).toThrow();
  });
});

describe("network", () => {
  it("gives answers that add up to 1", () => {
    const { answers } = new Network(8, new Random(1)).think(digits[0]!.pixels);
    expect(answers.reduce((sum, answer) => sum + answer)).toBeCloseTo(1);
  });

  it("moves its weights in the direction that measured slopes ask for", () => {
    const digit = digits[3]!;
    const pixel = digit.pixels.findIndex((shade) => shade > 0.9);
    const learner = new Network(8, new Random(2));
    const nudged = new Network(8, new Random(2));
    const before = learner.output[5]!;
    const beforeInput = learner.input[2 * PIXELS + pixel]!;
    const slope = (weights: "input" | "output", index: number) => {
      const start = nudged[weights][index]!;
      nudged[weights][index] = start + 0.01;
      const higher = loss(nudged, digit);
      nudged[weights][index] = start - 0.01;
      const lower = loss(nudged, digit);
      nudged[weights][index] = start;
      return (higher - lower) / 0.02;
    };
    learner.learn([digit], 1);
    expect(before - learner.output[5]!).toBeCloseTo(slope("output", 5), 2);
    expect(beforeInput - learner.input[2 * PIXELS + pixel]!).toBeCloseTo(
      slope("input", 2 * PIXELS + pixel),
      2,
    );
  });

  it("keeps a neuron silent when it is off", () => {
    const network = new Network(4, new Random(1));
    network.isOff[2] = true;
    const before = network.input.slice(2 * PIXELS, 3 * PIXELS);
    expect(network.think(digits[0]!.pixels).hidden[2]).toBe(0);
    network.learn(book.slice(0, 10), 0.03);
    // Only the pull towards zero is left.
    before.forEach((weight, pixel) => expect(network.input[2 * PIXELS + pixel]).toBeCloseTo(weight, 2));
  });
});

describe("training", () => {
  const training = new Training(16, book, examDigits, new Random(7));
  while (!training.isOver) training.step();

  it("starts with guessing and ends with reading", () => {
    expect(training.history[0]!.score).toBeLessThan(0.3);
    expect(training.exam.score).toBeGreaterThan(0.88);
    expect(training.history.at(-1)!.seen).toBe(LAST);
  });

  it("learns more with more neurons", () => {
    const small = new Training(4, book, examDigits, new Random(7));
    while (!small.isOver) small.step();
    expect(small.exam.score).toBeLessThan(training.exam.score);
  });

  it("explains exactly what a pixel does to an answer", () => {
    const { network } = training;
    const { pixels } = examDigits[0]!;
    const lead = (picture: Float32Array) => {
      const { answers } = network.think(picture);
      return Math.log(answers[4]! / answers[9]!);
    };
    const thought = network.think(pixels);
    const four = wanted(network, { layer: "answer", index: 4 }, thought);
    const nine = wanted(network, { layer: "answer", index: 9 }, thought);
    const pixel = 7 * SIDE + 7;
    const darker = Float32Array.from(pixels);
    darker[pixel]! += 0.01;
    expect((lead(darker) - lead(pixels)) / 0.01).toBeCloseTo(four[pixel]! - nine[pixel]!, 2);
  });

  it("names the answers a neuron speaks for", () => {
    const { pro, contra } = sides(training.network, 0);
    expect(pro.length + contra.length).toBeGreaterThan(0);
    expect(pro.some((answer) => contra.includes(answer))).toBe(false);
  });

  it("can be taught new digits without forgetting the others", () => {
    const before = training.exam.score;
    for (const { digit } of training.exam.mistakes.slice(0, 5)) {
      training.teach(digit);
      expect(strongest(training.network.think(digit.pixels).answers)).toBe(digit.answer);
    }
    expect(training.exam.score).toBeGreaterThan(before - 0.05);
  });

  it("gets worse without half of its neurons", () => {
    const before = training.exam.score;
    for (let neuron = 0; neuron < 8; neuron++) training.toggle(neuron);
    expect(training.exam.score).toBeLessThan(before - 0.1);
  });
});
