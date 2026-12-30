import { clamp, randomSource, type Tool, type Point } from "./materials";
import { value } from "./brushSettings";
export type Vertex = Point & { radius: number };
// Keep a fixed distance between stamps, independent of how often the device samples the pointer.
export class Tip {
  private rand: () => number;
  private next = 0;
  private gap: number;
  private cos: number;
  private sin: number;
  private aspect: number;
  private softness: number;
  private travel = 0;
  constructor(
    private tool: Tool,
    private diameter: number,
    seed: number,
  ) {
    this.rand = randomSource(seed);
    this.gap = Math.max(0.8, (diameter * value(tool, "spacing")) / 100);
    const radians = (value(tool, "angle") * Math.PI) / 180;
    this.cos = Math.cos(radians);
    this.sin = Math.sin(radians);
    this.aspect = value(tool, "squash") / 100;
    this.softness = value(tool, "softness") / 100;
  }
  stamp(
    a: Vertex,
    b: Vertex,
    length: number,
    emit: (point: Vertex, interval: number) => void,
  ) {
    const offset = value(this.tool, "scatter") * 0.01,
      variation = value(this.tool, "variation") * 0.009;
    const taper = this.diameter * value(this.tool, "taper") * 0.04;
    while (this.next <= length) {
      const f = length ? this.next / length : 0,
        distance = this.travel + this.next;
      const scale = taper ? clamp(0.08 + distance / taper) : 1;
      const radius = Math.max(
        0.65,
        (a.radius + (b.radius - a.radius) * f) *
          scale *
          (1 - variation * this.rand()),
      );
      const angle = this.rand() * Math.PI * 2,
        r = Math.sqrt(this.rand()) * offset * this.diameter;
      emit(
        {
          ...b,
          x: a.x + (b.x - a.x) * f + r * Math.cos(angle),
          y: a.y + (b.y - a.y) * f + r * Math.sin(angle),
          radius,
        },
        distance ? this.gap : 0,
      );
      this.next += this.gap;
    }
    this.next -= length;
    this.travel += length;
  }
  coverage(x: number, y: number, r: number) {
    const u = x * this.cos + y * this.sin,
      v = (y * this.cos - x * this.sin) / this.aspect;
    const square = this.tool.tip === "Square" || this.tool.tip === "Chisel";
    const d = square
      ? Math.max(Math.abs(u), Math.abs(v))
      : Math.sqrt(u * u + v * v);
    const edge = clamp((r - d + 0.5) / Math.max(1, this.softness * r));
    if (this.tool.tip === "Bristle")
      return edge * (0.64 + 0.36 * Math.sin(v * 2.4 + Math.sin(v * 0.75)));
    return edge;
  }
}
