import { SIDE } from "./digits";
import type { Point } from "./handwriting";
import { css, digitPlate, fit, INK, type Plate } from "./plate";

/** A pause this long (in milliseconds) means that the digit is finished. */
const FINISHED = 1000;
const PEN_WIDTH = 0.085;
const EMPTY = digitPlate(new Float32Array(SIDE * SIDE));

/** A sheet of 14 x 14 squares. Shows what the network gets, or the lines while somebody draws. */
export class Pad {
  onDraw: (lines: Point[][]) => void = () => {};
  onFinish: () => void = () => {};
  private lines: Point[][] = [];
  private plate: Plate = EMPTY;
  private pointer: number | null = null;
  private timer = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    new ResizeObserver(() => this.draw()).observe(canvas);
    canvas.addEventListener("pointerdown", (event) => this.start(event));
    canvas.addEventListener("pointermove", (event) => this.move(event));
    for (const end of ["pointerup", "pointercancel"] as const) {
      canvas.addEventListener(end, (event) => this.stop(event));
    }
  }

  get isDrawing(): boolean {
    return this.lines.length > 0;
  }

  /** Waits with the picture while somebody draws. */
  show(plate: Plate): void {
    this.plate = plate;
    if (!this.isDrawing) this.draw();
  }

  /** Forgets the lines, the squares take their place. */
  finish(): void {
    clearTimeout(this.timer);
    this.pointer = null;
    this.lines = [];
    this.draw();
  }

  private start(event: PointerEvent): void {
    if (this.pointer !== null || event.button !== 0) return;
    clearTimeout(this.timer);
    this.pointer = event.pointerId;
    this.canvas.setPointerCapture(event.pointerId);
    this.lines.push([this.place(event)]);
    this.draw();
  }

  private move(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    const events = event.getCoalescedEvents?.() ?? [];
    this.lines.at(-1)!.push(...(events.length ? events : [event]).map((each) => this.place(each)));
    this.draw();
    this.onDraw(this.lines);
  }

  private stop(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.pointer = null;
    this.timer = window.setTimeout(() => {
      this.finish();
      this.onFinish();
    }, FINISHED);
  }

  private place(event: PointerEvent): Point {
    const box = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  }

  private draw(): void {
    const context = fit(this.canvas);
    const size = this.canvas.clientWidth;
    const plate = this.isDrawing ? EMPTY : this.plate;
    // Whole pixels, otherwise the gaps between the squares have different widths.
    const edge = (index: number) => Math.round((index * size * devicePixelRatio) / SIDE) / devicePixelRatio;
    plate.forEach((colour, index) => {
      const [column, row] = [index % SIDE, Math.floor(index / SIDE)];
      context.fillStyle = css(colour);
      context.fillRect(
        edge(column),
        edge(row),
        edge(column + 1) - edge(column) - 1,
        edge(row + 1) - edge(row) - 1,
      );
    });
    Object.assign(context, { lineWidth: PEN_WIDTH * size, lineCap: "round", lineJoin: "round" });
    context.strokeStyle = css(INK);
    for (const line of this.lines) {
      context.beginPath();
      context.moveTo(line[0]!.x * size, line[0]!.y * size);
      for (const { x, y } of line) context.lineTo(x * size, y * size);
      context.stroke();
    }
  }
}
