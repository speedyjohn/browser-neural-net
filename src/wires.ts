import { ANSWERS } from "./digits";
import { vote, type Neuron } from "./explain";
import type { Network } from "./network";
import { AGAINST, css, fit, INK } from "./plate";

const QUIET = 0.1;
const THICKEST = 5;

interface Spot {
  x: number;
  y: number;
}

/** The lines between the paper, the hidden neurons and the answers. */
export class Wires {
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly paper: HTMLElement,
  ) {}

  /** `volume` says how loud every hidden neuron is right now, from 0 to 1. */
  draw(
    network: Network,
    volume: number[],
    hidden: HTMLElement[],
    answers: HTMLElement[],
    picked: Neuron | null,
  ): void {
    const context = fit(this.canvas);
    const origin = this.canvas.getBoundingClientRect();
    const paper = this.paper.getBoundingClientRect();
    const plates = hidden.map((element) => element.getBoundingClientRect());
    const rows = answers.map((element) => element.getBoundingClientRect());
    const isUpright = plates[0]!.top > paper.bottom;
    const start = (box: DOMRect, part = 0.5): Spot =>
      isUpright
        ? { x: box.left + box.width * part - origin.left, y: box.bottom - origin.top }
        : { x: box.right - origin.left, y: box.top + box.height * part - origin.top };
    const end = (box: DOMRect): Spot =>
      isUpright
        ? { x: box.left + box.width / 2 - origin.left, y: box.top - origin.top }
        : { x: box.left - origin.left, y: box.top + box.height / 2 - origin.top };
    const line = (from: Spot, to: Spot, strength: number) => {
      const loud = Math.min(1, Math.abs(strength));
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      context.strokeStyle = css(strength < 0 ? AGAINST : INK, QUIET + loud * 0.75);
      context.lineWidth = 0.75 + loud * (THICKEST - 0.75);
      context.beginPath();
      context.moveTo(from.x, from.y);
      if (isUpright) context.bezierCurveTo(from.x, middle.y, to.x, middle.y, to.x, to.y);
      else context.bezierCurveTo(middle.x, from.y, middle.x, to.y, to.x, to.y);
      context.stroke();
    };

    const isShown = (layer: Neuron["layer"], index: number) =>
      picked?.layer !== layer || picked.index === index;
    // From one end of the paper to the other in the order of the plates, so the lines don't cross at the start.
    const order = [...plates.keys()].sort((one, other) => {
      const [first, second] = [end(plates[one]!), end(plates[other]!)];
      return isUpright ? first.x - second.x || first.y - second.y : first.y - second.y || first.x - second.x;
    });
    order.forEach((neuron, place) => {
      if (isShown("hidden", neuron)) {
        line(start(paper, (place + 0.5) / order.length), end(plates[neuron]!), volume[neuron]!);
      }
    });

    const votes = hidden.map((_, neuron) =>
      Array.from({ length: ANSWERS }, (_, answer) => vote(network, neuron, answer) * volume[neuron]!),
    );
    const loudest = Math.max(1e-6, ...votes.flat().map(Math.abs));
    votes.forEach((row, neuron) => {
      if (!isShown("hidden", neuron)) return;
      row.forEach((strength, answer) => {
        // The square keeps the many weak votes quiet.
        const share = strength / loudest;
        if (isShown("answer", answer))
          line(start(plates[neuron]!), end(rows[answer]!), share * Math.abs(share));
      });
    });
  }
}
