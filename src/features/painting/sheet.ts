import { Stroke } from "./brush";
import { smoothPoint } from "./input";
import { landscape } from "./example";
import { paper, materials, type Point, type Tool } from "./materials";
import { PathBrush } from "./path";
export type Region = { x: number; y: number; w: number; h: number };

type Patch = {
  left: number;
  top: number;
  width: number;
  data: Uint32Array;
  wet: Float32Array;
};

export class Sheet {
  readonly pixels: ImageData;
  private base: ImageData;
  private grain: Int8Array;
  private coverage: Uint8Array;
  private buffer: Uint32Array;
  private previous: Uint32Array;
  private wet: Float32Array;
  private previousWet: Float32Array;
  private undo: Patch[] = [];
  private redo: Patch[] = [];
  private brush: Stroke | null = null;
  private path: PathBrush | null = null;
  private seed = 90;
  private frame = 0;
  private smooth: {
    last: Point;
    target: Point;
    amount: number;
    scale: number;
  } | null = null;
  private ctx: CanvasRenderingContext2D;
  constructor(
    canvas: HTMLCanvasElement,
    dark: boolean,
    width: number,
    height: number,
    initial?: ImageData | "example",
  ) {
    this.ctx = canvas.getContext("2d", {
      alpha: false,
      willReadFrequently: true,
    })!;
    const { image, grain } = paper(width, height, dark);
    this.base = image;
    this.grain = grain;
    this.coverage = new Uint8Array(width * height);
    this.pixels =
      initial instanceof ImageData
        ? initial
        : new ImageData(new Uint8ClampedArray(image.data), width, height);
    this.buffer = new Uint32Array(this.pixels.data.buffer);
    if (initial === "example") landscape(this.pixels, grain);
    this.previous = this.buffer.slice();
    this.wet = new Float32Array(width * height);
    this.previousWet = this.wet.slice();
  }
  get state() {
    return { undo: this.undo.length > 0, redo: this.redo.length > 0 };
  }
  get paper() {
    return this.base;
  }
  show() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.ctx.putImageData(this.pixels, 0, 0);
  }
  get nextSeed() {
    return this.seed + 1;
  }
  dry() {
    this.wet.fill(0);
    this.previousWet.fill(0);
  }
  flush() {
    if (this.brush) this.show();
  }
  start(point: Point, tool: Tool, scale: number, seed = this.nextSeed) {
    this.seed = seed;
    this.smooth =
      tool.smoothing && !tool.erase && !tool.blend
        ? { last: point, target: point, amount: tool.smoothing, scale }
        : null;
    if (
      !tool.erase &&
      !tool.blend &&
      materials[tool.medium].engine === "path"
    ) {
      this.path = new PathBrush(this.ctx, tool, point, scale, seed);
      return;
    }
    this.brush = new Stroke(
      {
        base: this.base,
        pixels: this.pixels,
        coverage: this.coverage,
        grain: this.grain,
        wet: this.wet,
        previousWet: this.previousWet,
        previous: new Uint8ClampedArray(this.previous.buffer),
      },
      tool,
      point,
      scale,
      seed,
    );
    this.move(point);
  }
  move(point: Point) {
    if (this.smooth) {
      const s = this.smooth;
      s.target = point;
      point = s.last = smoothPoint(s.last, point, s.amount, s.scale);
    }
    if (this.path) {
      this.path.add(point);
      return;
    }
    if (!this.brush) return;
    this.brush.add(point);
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        if (!this.brush) return;
        const { left, top, right, bottom } = this.brush.dirty;
        if (right > left && bottom > top)
          this.ctx.putImageData(
            this.pixels,
            0,
            0,
            left,
            top,
            right - left,
            bottom - top,
          );
        this.brush.dirty = {
          left: Infinity,
          top: Infinity,
          right: 0,
          bottom: 0,
        };
      });
  }
  end(keepHistory = true) {
    if (this.smooth) {
      const { target } = this.smooth;
      this.smooth = null;
      this.move(target);
    }
    if (this.path) {
      const { x, y, w, h } = this.path.finish();
      this.path = null;
      if (w <= 0 || h <= 0) return;
      const data = new Uint32Array(
        this.ctx.getImageData(x, y, w, h).data.buffer,
      );
      for (let row = 0; row < h; row++)
        this.buffer.set(
          data.subarray(row * w, (row + 1) * w),
          (row + y) * this.pixels.width + x,
        );
      return this.commit(x, y, w, h, keepHistory, true);
    }
    if (!this.brush) return;
    this.brush.finish();
    const { left, top, right, bottom } = this.brush;
    this.brush = null;
    if (right > left && bottom > top)
      return this.commit(left, top, right - left, bottom - top, keepHistory);
  }
  // Save only the changed rectangle. Swap its contents in place for redo.
  private commit(
    left: number,
    top: number,
    width: number,
    height: number,
    keepHistory: boolean,
    path = false,
  ) {
    const patch = keepHistory
      ? {
          left,
          top,
          width,
          data: new Uint32Array(width * height),
          wet: new Float32Array(width * height),
        }
      : null;
    let changed = false;
    for (let y = 0; y < height; y++) {
      const start = (top + y) * this.pixels.width + left;
      for (let x = 0; x < width; x++) {
        const j = start + x;
        if (this.previous[j] !== this.buffer[j]) {
          changed = true;
          if (path) this.wet[j] = 0;
        } else this.wet[j] = this.previousWet[j]!;
        if (patch) {
          patch.wet[y * width + x] = this.previousWet[j]!;
          patch.data[y * width + x] = this.previous[j]!;
        }
        this.previousWet[j] = this.wet[j]!;
        this.previous[j] = this.buffer[j]!;
      }
    }
    if (changed && patch) {
      this.redo = [];
      this.undo.push(patch);
      const cost = (patch: Patch) =>
        patch.data.byteLength + patch.wet.byteLength;
      let bytes = this.undo.reduce((sum, p) => sum + cost(p), 0);
      while (bytes > 64 * 1024 * 1024 || this.undo.length > 100)
        bytes -= cost(this.undo.shift()!);
    }
    this.show();
    return changed ? { x: left, y: top, w: width, h: height } : undefined;
  }
  history(forward = false) {
    const patch = (forward ? this.redo : this.undo).pop();
    if (!patch) return;
    const { data, width, left, top } = patch;
    for (let i = 0; i < data.length; i++) {
      const index =
        (top + Math.floor(i / width)) * this.pixels.width + left + (i % width);
      const tmp = this.buffer[index]!;
      const moisture = this.wet[index]!;
      this.previousWet[index] = this.wet[index] = patch.wet[i]!;
      patch.wet[i] = moisture;
      this.previous[index] = this.buffer[index] = data[i]!;
      data[i] = tmp;
    }
    (forward ? this.undo : this.redo).push(patch);
    this.show();
    return { x: left, y: top, w: width, h: data.length / width };
  }
}
