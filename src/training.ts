import type { Digit } from "./digits";
import { examine, type Exam } from "./exam";
import { shift } from "./handwriting";
import { Network } from "./network";
import type { Random } from "./random";

/** After this many digits (every one ten times) there is hardly anything left to learn. */
export const LAST = 50_000;
export const BATCH = 10;

const RATE = 0.02;
const LAST_RATE = 0.002;
/** The next exam comes when the network has seen this much more, so the curve gets even steps. */
const EXAM_EVERY = 1.04;

const LESSON_RATE = 0.005;
const LONGEST_LESSON = 100;
/** A lesson ends when the network is this sure of the new digit. */
const UNDERSTOOD = 0.7;
/** Batches after a lesson that repair what it did to the other digits. */
const REVISION = 100;

export interface Mark {
  seen: number;
  score: number;
}

/** One network on its way from noise to something that can read. */
export class Training {
  readonly network: Network;
  readonly history: Mark[] = [];
  seen = 0;
  exam!: Exam;
  private order: Digit[] = [];
  private nextExam = 0;

  constructor(
    size: number,
    private readonly book: Digit[],
    readonly examDigits: Digit[],
    private readonly random: Random,
    /** What the owner has taught. It is shared, so a new network learns it too. */
    private readonly own: Digit[] = [],
  ) {
    this.network = new Network(size, random);
    this.takeExam();
  }

  get isOver(): boolean {
    return this.seen >= LAST;
  }

  /** The digit it learns from next. */
  get next(): Digit {
    if (!this.order.length) this.order = this.random.shuffled(this.book);
    return this.order.at(-1)!;
  }

  step(size = BATCH): void {
    const batch = this.take(size);
    if (this.own.length && size > 1)
      batch[0] = vary(this.own[this.random.below(this.own.length)]!, this.random);
    this.network.learn(batch, this.rate);
    this.seen += size;
    if (this.seen >= this.nextExam || this.isOver) this.takeExam();
  }

  /** A short lesson about one digit, mixed with ordinary ones. */
  teach(digit: Digit): void {
    this.own.push(digit);
    const learn = (rate: number) =>
      this.network.learn([vary(digit, this.random), ...this.take(BATCH - 1)], rate);
    const isUnderstood = () => this.network.think(digit.pixels).answers[digit.answer]! > UNDERSTOOD;
    for (let count = 0; count < LONGEST_LESSON && !isUnderstood(); count++) learn(LESSON_RATE);
    for (let count = 0; count < REVISION; count++) learn(LAST_RATE);
    this.takeExam();
  }

  toggle(neuron: number): void {
    this.network.isOff[neuron] = !this.network.isOff[neuron];
    this.takeExam();
  }

  private get rate(): number {
    return RATE + (LAST_RATE - RATE) * Math.min(1, this.seen / LAST);
  }

  private takeExam(): void {
    this.exam = examine(this.network, this.examDigits);
    if (this.history.at(-1)?.seen === this.seen) this.history.pop();
    this.history.push({ seen: this.seen, score: this.exam.score });
    this.nextExam = this.seen * EXAM_EVERY;
  }

  private take(count: number): Digit[] {
    if (this.order.length < count) this.order = this.random.shuffled(this.book);
    return this.order.splice(-count);
  }
}

function vary({ pixels, answer }: Digit, random: Random): Digit {
  return { pixels: shift(pixels, random.below(3) - 1, random.below(3) - 1), answer };
}
