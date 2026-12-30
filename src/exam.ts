import type { Digit } from "./digits";
import { strongest, type Network } from "./network";

export interface Mistake {
  digit: Digit;
  said: number;
}

/** What one hidden neuron did during the exam. */
export interface Habit {
  /** Part of the digits it was not silent for. */
  fires: number;
  loudest: number;
  /** The digits that excite it most, the loudest first. */
  favourites: Digit[];
}

export interface Exam {
  /** From 0 to 1. */
  score: number;
  mistakes: Mistake[];
  habits: Habit[];
}

const FAVOURITES = 40;

/** Shows the network digits it never learns from. */
export function examine(network: Network, digits: Digit[]): Exam {
  const mistakes: Mistake[] = [];
  const voices = Array.from({ length: network.size }, () => new Float32Array(digits.length));
  digits.forEach((digit, index) => {
    const { hidden, answers } = network.think(digit.pixels);
    const said = strongest(answers);
    if (said !== digit.answer) mistakes.push({ digit, said });
    hidden.forEach((voice, neuron) => (voices[neuron]![index] = voice));
  });
  return {
    score: 1 - mistakes.length / digits.length,
    mistakes,
    habits: voices.map((voice) => habit(voice, digits)),
  };
}

function habit(voice: Float32Array, digits: Digit[]): Habit {
  const heard = [...voice.keys()].filter((index) => voice[index]! > 0);
  heard.sort((one, other) => voice[other]! - voice[one]!);
  return {
    fires: heard.length / digits.length,
    loudest: heard.length ? voice[heard[0]!]! : 0,
    favourites: heard.slice(0, FAVOURITES).map((index) => digits[index]!),
  };
}
