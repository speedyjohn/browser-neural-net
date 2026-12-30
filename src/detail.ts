import type { Digit } from "./digits";
import { sides, wanted, type Neuron } from "./explain";
import type { Thought } from "./network";
import { paint, wantedPlate } from "./plate";
import { Slots, type Item } from "./slots";
import type { Training } from "./training";

const MOST_SLOTS = 24;

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** The part under the network: what a picked neuron does, or what the whole network still gets wrong. */
export class Detail {
  private readonly slots = new Slots(byId("slots"), MOST_SLOTS);
  private readonly portrait = byId<HTMLCanvasElement>("portrait");
  private readonly title = document.querySelector("#about h2")!;
  private readonly text = document.querySelector("#about p")!;
  private readonly off = byId("switch");
  private readonly close = byId("close");

  constructor(actions: { onPick: (digit: Digit) => void; onSwitch: () => void; onClose: () => void }) {
    this.slots.onPick = actions.onPick;
    this.off.addEventListener("click", actions.onSwitch);
    this.close.addEventListener("click", actions.onClose);
  }

  /** Call it when another neuron is picked, before the next `show`. */
  turn(picked: Neuron | null): void {
    this.slots.clear();
    this.portrait.hidden = this.close.hidden = !picked;
    this.off.hidden = picked?.layer !== "hidden";
  }

  show(training: Training, thought: Thought, picked: Neuron | null): void {
    if (picked) paint(this.portrait, wantedPlate(wanted(training.network, picked, thought)));
    const [title, text, items] =
      picked === null
        ? describeMistakes(training)
        : picked.layer === "hidden"
          ? describeHidden(training, picked.index)
          : describeAnswer(training, picked.index);
    this.title.textContent = title;
    this.text.textContent = text;
    this.slots.show(items);
    if (picked?.layer === "hidden") {
      this.off.textContent = training.network.isOff[picked.index] ? "Switch on" : "Switch off";
    }
  }
}

type Description = [title: string, text: string, items: Item[]];

function describeMistakes({ exam }: Training): Description {
  return [
    `${exam.mistakes.length} still wrong`,
    "The real digit, then what it says. Pick one.",
    exam.mistakes.map(({ digit, said }) => ({ digit, caption: `${digit.answer} › ${said}` })),
  ];
}

function describeHidden({ network, exam }: Training, index: number): Description {
  const title = `Hidden neuron ${index + 1}`;
  const { fires, favourites } = exam.habits[index]!;
  if (network.isOff[index]) return [title, "It is off. The others have to do without it.", []];
  if (!fires) return [title, "It is silent for every digit, so it can't learn anything more.", []];
  const { pro, contra } = sides(network, index);
  const opinion = [
    pro.length ? `for ${list(pro)}` : "",
    contra.length ? `against ${list(contra)}` : "",
  ].filter(Boolean);
  return [
    title,
    `Speaks ${opinion.join(", ")}. Fires for ${percent(fires)} of all digits, for these the most.`,
    favourites.map((digit) => ({ digit, caption: String(digit.answer) })),
  ];
}

function describeAnswer({ exam, examDigits }: Training, index: number): Description {
  const all = examDigits.filter(({ answer }) => answer === index).length;
  const missed = exam.mistakes.filter(({ digit }) => digit.answer === index);
  const taken = exam.mistakes.filter(({ said }) => said === index);
  return [
    `Answer ${index}`,
    `Finds ${all - missed.length} of ${all}, and takes ${taken.length} other digits for it.`,
    [...missed, ...taken].map(({ digit, said }) => ({ digit, caption: `${digit.answer} › ${said}` })),
  ];
}

const percent = (part: number) => `${Math.max(1, Math.round(part * 100))}%`;

function list(numbers: number[]): string {
  return numbers.length > 1 ? `${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}` : String(numbers[0]);
}
