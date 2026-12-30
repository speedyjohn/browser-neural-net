import { ANSWERS } from "./digits";
import { wanted, type Neuron } from "./explain";
import type { Habit } from "./exam";
import type { Network, Thought } from "./network";
import { createPlate, loudestOf, paint, wantedPlate } from "./plate";

/** Weights smaller than this part of the biggest one in the network look as faint as they are. */
const FAINTEST = 0.4;

/** The buttons for all hidden neurons and answers. */
export class Neurons {
  onPick: (neuron: Neuron) => void = () => {};
  hidden: HTMLButtonElement[] = [];
  readonly answers: HTMLButtonElement[];

  constructor(
    private readonly layer: HTMLElement,
    column: HTMLElement,
  ) {
    this.answers = Array.from({ length: ANSWERS }, (_, index) => {
      const button = this.button({ layer: "answer", index });
      button.innerHTML = `<b>${index}</b><i></i><span></span>`;
      return button;
    });
    column.append(...this.answers);
  }

  rebuild(size: number): void {
    this.hidden = Array.from({ length: size }, (_, index) => {
      const button = this.button({ layer: "hidden", index });
      button.append(createPlate(), document.createElement("i"));
      return button;
    });
    this.layer.dataset.size = String(size);
    this.layer.replaceChildren(...this.hidden);
  }

  mark(picked: Neuron | null): void {
    const press = (buttons: HTMLElement[], layer: Neuron["layer"]) =>
      buttons.forEach((button, index) =>
        button.setAttribute("aria-pressed", String(picked?.layer === layer && picked.index === index)),
      );
    press(this.hidden, "hidden");
    press(this.answers, "answer");
  }

  showWeights(network: Network, thought: Thought, habits: Habit[]): void {
    const pictures = this.hidden.map((_, index) => wanted(network, { layer: "hidden", index }, thought));
    const faintest = Math.max(...pictures.map(loudestOf)) * FAINTEST;
    this.hidden.forEach((button, index) => {
      const picture = pictures[index]!;
      paint(button.querySelector("canvas")!, wantedPlate(picture, Math.max(faintest, loudestOf(picture))));
      const isOff = network.isOff[index]!;
      button.classList.toggle("is-off", isOff);
      const state = isOff ? ", off" : habits[index]!.fires ? "" : ", never fires";
      button.setAttribute("aria-label", `Hidden neuron ${index + 1}${state}`);
    });
  }

  /** `volume` and `chances` go from 0 to 1, `said` is the answer that wins. */
  showSignal(volume: number[], chances: number[], said: number): void {
    this.hidden.forEach((button, index) => button.style.setProperty("--level", volume[index]!.toFixed(3)));
    this.answers.forEach((button, index) => {
      const percent = `${Math.round(chances[index]! * 100)}%`;
      button.style.setProperty("--level", chances[index]!.toFixed(3));
      button.classList.toggle("is-top", index === said);
      const label = button.querySelector("span")!;
      if (label.textContent !== percent) {
        label.textContent = percent;
        button.setAttribute("aria-label", `Answer ${index}, ${percent}`);
      }
    });
  }

  private button(neuron: Neuron): HTMLButtonElement {
    const button = Object.assign(document.createElement("button"), { type: "button" });
    button.addEventListener("click", () => this.onPick(neuron));
    return button;
  }
}
