import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/newsreader";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import { Curve, type Run } from "./curve";
import { Detail } from "./detail";
import { ANSWERS, loadDigits, PIXELS, type Digit } from "./digits";
import { wanted, type Neuron } from "./explain";
import { toPixels } from "./handwriting";
import { strongest } from "./network";
import { Neurons } from "./neurons";
import { Pad } from "./pad";
import { digitPlate, effectPlate } from "./plate";
import { Random } from "./random";
import { BATCH, Training } from "./training";
import { Wires } from "./wires";

const EXAM_DIGITS = 1000;
/** Milliseconds between two batches, or between two digits when they come one by one. */
const PACE = { single: 1400, normal: 25, fast: 0 };
/** Milliseconds of a frame that may go into learning, the rest is for drawing. */
const BUDGET = 10;
/** How long a digit from the book stays on the paper while the network learns from hundreds more. */
const STAY = 900;
/** The part of the way to a new signal that the lines go in one frame. */
const EASE = 0.2;
const SETTLED = 0.002;
/** Networks that have seen less than this are not worth a grey line. */
const SHORTEST_RUN = 300;

/** What lies on the paper. Nobody knows the answer of a drawn digit. */
interface Sheet {
  source: "book" | "exam" | "drawn";
  pixels: Float32Array;
  answer: number | null;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const radios = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];

const pause = byId<HTMLButtonElement>("pause");
const clear = byId("clear");
const teach = byId("teach");
const seen = byId("seen");

const isCalm = matchMedia("(prefers-reduced-motion: reduce)");
const random = new Random(Date.now());
const own: Digit[] = [];
const pad = new Pad(byId<HTMLCanvasElement>("pad"));
const neurons = new Neurons(byId("hidden"), byId("answers"));
const wires = new Wires(byId<HTMLCanvasElement>("wires"), byId("pad"));
const curve = new Curve(byId<HTMLCanvasElement>("curve"));

let book: Digit[] = [];
let examDigits: Digit[] = [];
let training: Training;
let runs: Run[] = [];
let sheet: Sheet = { source: "book", pixels: new Float32Array(PIXELS), answer: null };
let picked: Neuron | null = null;
let pace: keyof typeof PACE = "normal";
let isPaused = false;
let isStale = true;
let volume: number[] = [];
let chances: number[] = Array<number>(ANSWERS).fill(0);
let owed = 0;
let last = 0;
let shownSince = 0;

const detail = new Detail({
  onPick: (digit) => lay({ source: "exam", ...digit }),
  onSwitch: () => {
    training.toggle(picked!.index);
    refresh();
  },
  onClose: () => pick(null),
});

const isLearning = () => !isPaused && !training.isOver;

/** Puts a digit on the paper. */
function lay(next: Sheet): void {
  sheet = next;
  shownSince = performance.now();
  pad.finish();
  refresh();
}

function layFromBook(): void {
  lay({ source: "book", ...training.next });
}

function pick(neuron: Neuron | null): void {
  picked = neuron?.layer === picked?.layer && neuron?.index === picked?.index ? null : neuron;
  neurons.mark(picked);
  detail.turn(picked);
  refresh();
}

function start(size: number): void {
  if (training?.seen >= SHORTEST_RUN) {
    const { network, history } = training;
    runs = [...runs.filter((run) => run.size !== network.size), { size: network.size, history }];
  }
  training = new Training(size, book, examDigits, random, own);
  volume = Array<number>(size).fill(0);
  neurons.rebuild(size);
  pick(null);
}

/** Brings everything but the signal up to date. */
function refresh(): void {
  const { network, exam, history } = training;
  const thought = network.think(sheet.pixels);
  neurons.showWeights(network, thought, exam.habits);
  pad.show(picked ? effectPlate(sheet.pixels, wanted(network, picked, thought)) : digitPlate(sheet.pixels));
  detail.show(training, thought, picked);
  curve.show([...runs.filter((run) => run.size !== network.size), { size: network.size, history }]);
  document.querySelector("#score output")!.textContent = `${(exam.score * 100).toFixed(1)}%`;
  seen.textContent = training.isOver
    ? "It has seen every digit in the book ten times and stops here."
    : `Learned from ${training.seen.toLocaleString("en")} digits so far.`;
  pause.textContent = training.isOver ? "Finished" : isPaused ? "Learn" : "Pause";
  pause.disabled = training.isOver;
  const isDrawn = sheet.source === "drawn";
  clear.hidden = sheet.source === "book";
  teach.hidden = !isDrawn;
  byId("shown").textContent = describeSheet(strongest(thought.answers));
  isStale = true;
}

function describeSheet(said: number): string {
  const { source, answer } = sheet;
  const name = `${answer === 8 ? "An" : "A"} ${answer}`;
  if (source === "drawn") {
    return answer === null ? "Yours. What is it?" : `Your ${answer} is in the book now.`;
  }
  if (source === "exam") return `${name} it never learned from.`;
  if (pace === "single" && isLearning()) {
    return said === answer
      ? `${name} from the book, and it is right.`
      : `${name} from the book, not a ${said}.`;
  }
  return `${name} from the book.`;
}

function learn(milliseconds: number): void {
  const wait = PACE[pace];
  owed = wait ? owed + milliseconds / wait : Infinity;
  const deadline = performance.now() + BUDGET;
  const before = training.seen;
  while (owed >= 1 && !training.isOver && performance.now() < deadline) {
    training.step(pace === "single" ? 1 : BATCH);
    owed--;
  }
  // A slow computer learns slower instead of trying to catch up.
  if (owed >= 1) owed = 0;
  if (training.seen === before) return;
  refresh();
  const isDue = pace === "single" || (!isCalm.matches && performance.now() - shownSince > STAY);
  if (sheet.source === "book" && !pad.isDrawing && isDue) layFromBook();
}

/** Moves the lines and bars a little towards what the network says now. */
function showSignal(): void {
  const { network, exam } = training;
  const { hidden, answers } = network.think(sheet.pixels);
  const goal = [...hidden].map((voice, neuron) => Math.min(1, voice / (exam.habits[neuron]!.loudest || 1)));
  const ease = isCalm.matches ? 1 : EASE;
  let rest = 0;
  const approach = (from: number[], to: ArrayLike<number>) =>
    from.map((value, index) => {
      rest = Math.max(rest, Math.abs(to[index]! - value));
      return value + (to[index]! - value) * ease;
    });
  volume = approach(volume, goal);
  chances = approach(chances, answers);
  const said = strongest(answers);
  neurons.showSignal(volume, chances, said);
  wires.draw(network, volume, neurons.hidden, neurons.answers, picked);
  byId("says").textContent = answers[said]! > 0.5 ? `It says ${said}` : `Maybe ${said}`;
  isStale = rest * (1 - ease) > SETTLED;
}

function frame(now: number): void {
  if (isLearning()) learn(Math.min(now - last, 100));
  if (isStale) showSignal();
  last = now;
  requestAnimationFrame(frame);
}

function setPaused(paused: boolean): void {
  isPaused = paused;
  refresh();
}

function teachAnswer(answer: number): void {
  const { pixels } = sheet;
  training.teach({ pixels, answer });
  sheet = { source: "drawn", pixels, answer };
  refresh();
}

function connect(): void {
  pad.onDraw = (lines) => {
    const pixels = toPixels(lines);
    if (!pixels) return;
    sheet = { source: "drawn", pixels, answer: null };
    refresh();
  };
  pad.onFinish = refresh;
  neurons.onPick = pick;

  for (let answer = 0; answer < ANSWERS; answer++) {
    const button = Object.assign(document.createElement("button"), {
      type: "button",
      textContent: String(answer),
    });
    button.addEventListener("click", () => teachAnswer(answer));
    teach.append(button);
  }

  clear.addEventListener("click", () => layFromBook());
  pause.addEventListener("click", () => setPaused(!isPaused));
  byId("restart").addEventListener("click", () => start(training.network.size));
  for (const input of radios("size")) input.addEventListener("change", () => start(Number(input.value)));
  for (const input of radios("speed")) {
    input.addEventListener("change", () => {
      pace = input.value as keyof typeof PACE;
      owed = 0;
      if (sheet.source === "book") layFromBook();
      else refresh();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape" && picked) pick(null);
    else if (event.key === "Escape") layFromBook();
    else if (event.key === " " && !(event.target instanceof HTMLButtonElement) && !training.isOver) {
      setPaused(!isPaused);
    } else if (/^\d$/.test(event.key)) {
      const same = examDigits.filter(({ answer }) => answer === Number(event.key));
      lay({ source: "exam", ...same[random.below(same.length)]! });
    } else return;
    event.preventDefault();
  });
  document.addEventListener("click", (event) => {
    // After a click with the mouse the space bar should pause, not press the button again.
    if (event.detail > 0 && event.target instanceof HTMLElement) event.target.closest("button")?.blur();
  });
  new ResizeObserver(() => (isStale = true)).observe(document.querySelector("main")!);
}

const digits = await loadDigits(`${import.meta.env.BASE_URL}digits.bin`).catch(() => null);
if (digits) {
  examDigits = digits.slice(0, EXAM_DIGITS);
  book = digits.slice(EXAM_DIGITS);
  start(Number(radios("size").find(({ checked }) => checked)!.value));
  layFromBook();
  connect();
  requestAnimationFrame((now) => {
    last = now;
    frame(now);
  });
} else {
  byId("shown").textContent = "The digits did not arrive. Reload the page to try again.";
}
