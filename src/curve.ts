import { css, AGAINST, fit, INK } from "./plate";
import { LAST, type Mark } from "./training";

export interface Run {
  size: number;
  history: Mark[];
}

const FIRST = 10;
const TICKS = [FIRST, 100, 1_000, 10_000];
const LEVELS = [0, 0.5, 1];
const ROOM = { left: 44, right: 34, top: 12, bottom: 26 };
const LINE = 15;
const FONT = "13px 'IBM Plex Mono', monospace";

/** Right answers against digits seen. Older networks stay in grey to compare. */
export class Curve {
  private runs: Run[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    new ResizeObserver(() => this.draw()).observe(canvas);
    void document.fonts.load(FONT).then(() => this.draw());
  }

  /** The last run is the one that is learning now. */
  show(runs: Run[]): void {
    this.runs = runs;
    this.draw();
  }

  private draw(): void {
    const context = fit(this.canvas);
    const right = this.canvas.clientWidth - ROOM.right;
    const bottom = this.canvas.clientHeight - ROOM.bottom;
    // Most of the learning happens at the start, so every step to the right is ten times more digits.
    const toX = (seen: number) =>
      ROOM.left + (Math.log(Math.max(1, seen / FIRST)) / Math.log(LAST / FIRST)) * (right - ROOM.left);
    const toY = (score: number) => bottom - score * (bottom - ROOM.top);

    context.font = FONT;
    context.textBaseline = "middle";
    for (const level of LEVELS) {
      context.fillStyle = css(INK, level ? 0.16 : 0.7);
      context.fillRect(ROOM.left, Math.round(toY(level)), right - ROOM.left, 1);
      context.fillStyle = css(INK, 0.72);
      context.textAlign = "right";
      context.fillText(`${level * 100}%`, ROOM.left - 8, toY(level));
    }
    for (const tick of TICKS) {
      context.textAlign = tick === FIRST ? "left" : "center";
      context.fillText(tick.toLocaleString("en"), toX(tick), bottom + 15);
    }

    const labels = this.runs.map(({ size, history }, index) => {
      const isNow = index === this.runs.length - 1;
      context.strokeStyle = isNow ? css(AGAINST) : css(INK, 0.35);
      context.lineWidth = isNow ? 2 : 1.25;
      context.beginPath();
      for (const { seen, score } of history) context.lineTo(toX(seen), toY(score));
      context.stroke();
      const end = history.at(-1)!;
      return { size, isNow, x: toX(end.seen) + 7, y: toY(end.score) };
    });
    context.textAlign = "left";
    let lowest = -Infinity;
    for (const { size, isNow, x, y } of labels.sort((one, other) => one.y - other.y)) {
      lowest = Math.max(y, lowest + LINE);
      context.fillStyle = isNow ? css(AGAINST) : css(INK, 0.72);
      context.fillText(String(size), x, lowest);
    }
  }
}
