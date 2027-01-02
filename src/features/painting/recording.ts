import { validTool } from "./presets";
import type { Tool, Point } from "./materials";
import { Sheet } from "./sheet";
import type { Painting } from "./library";

export type Sample = Point & { clock: number };
export type Trace = {
  points: Sample[];
  tool: Tool;
  scale: number;
  seed: number;
  dry: boolean;
};
export type Recording = { base: Blob | "paper" | "example"; lines: Blob[] };
export const maxProject = 128 * 1024 * 1024;
// Keep each stroke immutable so IndexedDB can share existing blobs between saves.
export class Recorder {
  private current: Trace | null = null;
  private undone: Blob[] = [];
  private readonly prior: number;
  private log: Recording | undefined;
  constructor(
    private initial: ImageData | "example" | undefined,
    recording?: Recording,
  ) {
    this.log = recording;
    this.prior = recording?.lines.length ?? 0;
  }
  get recording() {
    return this.log;
  }
  start(tool: Tool, scale: number, seed: number) {
    if (!this.log) {
      let base: Recording["base"] = "paper";
      if (this.initial === "example") base = "example";
      else if (this.initial) {
        // Snapshot legacy pixels without PNG encoding on pointer-down.
        base = new Blob([this.initial.data.slice()], {
          type: "application/x-rgba",
        });
      }
      this.log = { base, lines: [] };
    }
    this.current = {
      tool,
      scale,
      seed,
      dry: this.log.lines.length === this.prior,
      points: [],
    };
  }
  sample(pt: Point) {
    const sample = { ...pt, clock: performance.now() };
    this.current?.points.push(sample);
    return sample;
  }
  finish() {
    if (!this.current || !this.log) return;
    this.log.lines.push(new Blob([JSON.stringify(this.current), "\n"]));
    this.undone = [];
    this.current = null;
  }
  history(forward: boolean) {
    if (!this.log) return;
    const [from, to] = forward
      ? ([this.undone, this.log.lines] as const)
      : ([this.log.lines, this.undone] as const);
    const line = from.pop();
    if (line) to.push(line);
  }
}
async function initialImage(base: Blob, width: number, height: number) {
  return new ImageData(
    new Uint8ClampedArray(await base.arrayBuffer()),
    width,
    height,
  );
}
export async function pack(width: number, height: number, log?: Recording) {
  if (!log?.lines.length) return { parts: [], meta: {} };
  let start = log.base;
  if (start instanceof Blob && start.type === "application/x-rgba") {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    c.getContext("2d")!.putImageData(
      await initialImage(start, width, height),
      0,
      0,
    );
    start = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) =>
        b ? resolve(b) : reject(Error("Recording base encoding failed")),
      ),
    );
    c.width = 0;
  }
  const base = start instanceof Blob ? start.size : start;
  const data = new Blob([
    ...(start instanceof Blob ? [start] : []),
    ...log.lines,
  ]);
  if (data.size > maxProject) throw Error("Project too large");
  // Check the exact bytes a future import will see, including stroke separators.
  // Keep this work off the pointer and autosave paths.
  await readRecording(data, base, width, height);
  return { parts: [data], meta: { base } };
}
export function parseLine(line: string): Trace {
  const t: Trace = JSON.parse(line);
  if (
    !validTool(t.tool) ||
    typeof t.dry !== "boolean" ||
    !Number.isSafeInteger(t.seed) ||
    !Number.isFinite(t.scale) ||
    t.scale < 0.00001 ||
    t.scale > 10000 ||
    !Array.isArray(t.points) ||
    !t.points.length ||
    !t.points.every(
      (p) =>
        [p.x, p.y, p.t, p.clock].every(Number.isFinite) &&
        Math.max(Math.abs(p.x), Math.abs(p.y)) < 100000 &&
        (p.pressure === null ||
          (Number.isFinite(p.pressure) && p.pressure >= 0 && p.pressure <= 1)),
    )
  )
    throw Error("Invalid recorded stroke");
  return t;
}
async function readRecording(
  data: Blob,
  base: unknown,
  w: number,
  h: number,
  onLine?: (line: string) => void,
): Promise<Recording["base"]> {
  let initial: Recording["base"];
  if (base === "example" || base === "paper") initial = base;
  else {
    if (
      typeof base !== "number" ||
      !Number.isSafeInteger(base) ||
      base < 24 ||
      base >= data.size
    )
      throw Error();
    initial = data.slice(0, base, "image/png");
    const header = new DataView(await initial.slice(0, 24).arrayBuffer());
    if (
      header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(16) !== w ||
      header.getUint32(20) !== h
    )
      throw Error();
    // A valid header can still hide a truncated or unreadable starting image.
    const image = await createImageBitmap(initial);
    image.close();
    data = data.slice(base);
  }
  const text = await data.text();
  if (!text.endsWith("\n")) throw Error("Incomplete recording");
  let offset = 0;
  while (offset < text.length) {
    const end = text.indexOf("\n", offset);
    const line = text.slice(offset, end);
    parseLine(line);
    onLine?.(line);
    offset = end + 1;
  }
  return initial;
}
export async function unpack(
  data: Blob,
  base: unknown,
  w: number,
  h: number,
): Promise<Recording> {
  const lines: Blob[] = [];
  const initial = await readRecording(data, base, w, h, (line) =>
    lines.push(new Blob([line, "\n"])),
  );
  return { base: initial, lines };
}

export async function replay(
  canvas: HTMLCanvasElement,
  info: Painting,
  recording: Recording,
  frame: (progress: number) => Promise<void>,
  signal: AbortSignal,
) {
  canvas.width = info.width;
  canvas.height = info.height;
  let start: ImageData | "example" | undefined;
  if (
    recording.base instanceof Blob &&
    recording.base.type === "application/x-rgba"
  ) {
    start = await initialImage(recording.base, info.width, info.height);
  } else if (recording.base instanceof Blob) {
    const image = await createImageBitmap(recording.base);
    const ctx = canvas.getContext("2d", {
      alpha: false,
      willReadFrequently: true,
    })!;
    ctx.drawImage(image, 0, 0);
    image.close();
    start = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } else if (recording.base === "example") start = "example";
  const sheet = new Sheet(canvas, info.dark, info.width, info.height, start);
  sheet.show();
  await frame(0);
  const count = recording.lines.length;
  for (const [i, line] of recording.lines.entries()) {
    signal.throwIfAborted();
    const t = parseLine(await line.text());
    if (t.dry) sheet.dry();
    sheet.start(t.points[0]!, t.tool, t.scale, t.seed);
    const batch = Math.max(
      1,
      Math.ceil(t.points.length / Math.max(1, Math.floor(180 / count))),
    );
    for (let j = 1; j < t.points.length; j++) {
      signal.throwIfAborted();
      sheet.move(t.points[j]!);
      if (j % batch === 0 && j < t.points.length - 1) {
        sheet.flush();
        await frame((i + j / t.points.length) / count);
      }
    }
    sheet.end(false);
    await frame((i + 1) / count);
  }
}
