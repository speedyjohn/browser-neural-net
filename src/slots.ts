import type { Digit } from "./digits";
import { createPlate, digitPlate, paint } from "./plate";

export interface Item {
  digit: Digit;
  caption: string;
}

/**
 * A row of small digits to pick from. A digit keeps its place for as long as it is in the list, so it can't
 * run away from the mouse.
 */
export class Slots {
  onPick: (digit: Digit) => void = () => {};
  private readonly slots: {
    button: HTMLButtonElement;
    plate: HTMLCanvasElement;
    caption: Text;
    item: Item | undefined;
  }[];

  constructor(element: HTMLElement, count: number) {
    this.slots = Array.from({ length: count }, () => {
      const button = Object.assign(document.createElement("button"), { type: "button" });
      const [plate, caption] = [createPlate(), new Text()];
      const slot: (typeof this.slots)[number] = { button, plate, caption, item: undefined };
      button.append(plate, caption);
      button.addEventListener("click", () => this.onPick(slot.item!.digit));
      element.append(button);
      return slot;
    });
  }

  /** For a list about something else, where the old places mean nothing. */
  clear(): void {
    for (const slot of this.slots) slot.item = undefined;
  }

  show(items: Item[]): void {
    const waiting = new Map(items.map((item) => [item.digit, item]));
    const kept = this.slots.map(({ item }) => {
      const same = item && waiting.get(item.digit);
      if (same) waiting.delete(same.digit);
      return same;
    });
    const rest = waiting.values();
    this.slots.forEach((slot, index) => {
      const item = kept[index] ?? rest.next().value;
      slot.button.hidden = !item;
      if (item) {
        if (item.digit !== slot.item?.digit) paint(slot.plate, digitPlate(item.digit.pixels));
        slot.caption.data = item.caption;
      }
      slot.item = item;
    });
  }
}
