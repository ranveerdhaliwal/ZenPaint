import { Color, mix as mixPigments } from "spectral.js";
import { Tip, type Vertex } from "./tip";
import { value } from "./brushSettings";
import { Pigment } from "./pigment";
import {
  clamp,
  dynamics,
  randomSource,
  type Point,
  type Tool,
} from "./materials";

type Surface = {
  pixels: ImageData;
  base: ImageData;
  grain: Int8Array;
  coverage: Uint8Array;
  wet: Float32Array;
  previousWet: Float32Array;
  previous: Uint8ClampedArray;
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Sweep a continuous cross-section. Keep peak coverage per stroke so the
// paint doesn't form a string of beads when input events arrive slowly.
export class Stroke {
  private pigment = new Pigment();
  private hairs = new Float32Array(512);
  private tone = new Float32Array(512);
  private rgb: number[];
  private load: number[];
  private water: number;
  private carrying = 0;
  private deposit = 0;
  private clock: number | undefined;
  private last: Vertex;
  private speed = 0;
  private distance = 0;
  private direction = 0;
  private diameter: number;
  private phase: number;
  private tip?: Tip;
  left = Infinity;
  top = Infinity;
  right = 0;
  bottom = 0;
  dirty = { left: Infinity, top: Infinity, right: 0, bottom: 0 };

  constructor(
    private surface: Surface,
    private tool: Tool,
    point: Point,
    private scale: number,
    seed: number,
  ) {
    this.clock = point.clock;
    this.diameter = tool.size * scale;
    if (tool.tip && !tool.erase && !tool.blend)
      this.tip = new Tip(tool, this.diameter, seed);
    const rand = randomSource(seed);
    this.phase = rand() * 6.28;
    const color = parseInt(tool.color.slice(1), 16);
    this.rgb = [color >> 16, (color >> 8) & 255, color & 255];
    this.load = this.rgb;
    this.water = tool.erase ? 0 : tool.blend ? 1 : value(tool, "wetness") / 100;
    let bundle = 0;
    for (let i = 0; i < this.hairs.length; i++) {
      if (i % 12 === 0) bundle = rand();
      this.hairs[i] = rand() * 0.53 + bundle * 0.47;
      this.tone[i] = (rand() - 0.5) * 15 + (bundle - 0.5) * 10;
    }
    surface.coverage.fill(0);
    this.last = {
      ...point,
      radius:
        this.radius(point) *
        (tool.erase || tool.blend
          ? 1
          : tool.medium === "ink" || tool.medium === "fountain"
            ? 0.22
            : tool.medium === "scratch"
              ? 0.52
              : 0.94),
    };
    if (this.tip) this.stamps(this.last, this.last, 0);
    else this.sweep(this.last, this.last, 0);
  }
  private stamps(a: Vertex, b: Vertex, length: number) {
    this.tip!.stamp(a, b, length, (point, interval) =>
      this.sweep(point, point, 0, interval),
    );
  }
  private radius(p: Point) {
    return Math.max(
      0.65,
      this.diameter * 0.5 * dynamics(this.tool, this.speed, p.pressure),
    );
  }
  add(p: Point) {
    this.clock = p.clock;
    const a = this.last,
      length = Math.hypot(p.x - a.x, p.y - a.y);
    if (
      length <
      Math.max(0.35, Math.min(this.scale * 0.85, this.diameter * 0.022))
    )
      return;
    const speed = length / this.scale / Math.max(1, p.t - a.t);
    this.speed = mix(
      this.speed,
      Math.min(speed, 3),
      1 - Math.exp(-length / (this.scale * 10)),
    );
    const b = {
      ...p,
      radius: mix(
        a.radius,
        this.radius(p),
        1 - Math.exp(-length / (this.diameter * 0.38 + 1)),
      ),
    };
    if (this.tip) {
      this.stamps(a, b, length);
      this.last = b;
      return;
    }
    // Sample the surface at brush-scale intervals even when pointer events are sparse.
    const count = this.water
      ? Math.min(512, Math.ceil(length / Math.max(3, this.diameter * 0.22)))
      : 1;
    let prev = a;
    for (let i = 1; i <= count; i++) {
      const t = i / count,
        next =
          i === count
            ? b
            : {
                ...b,
                x: mix(a.x, b.x, t),
                y: mix(a.y, b.y, t),
                radius: mix(a.radius, b.radius, t),
              };
      this.sweep(prev, next, length / count);
      prev = next;
    }
    this.last = b;
    this.distance += length;
    this.direction = Math.atan2(b.y - a.y, b.x - a.x);
  }
  finish() {
    if (this.tool.blend) return;
    if (this.distance === 0 && this.tool.medium === "ink" && !this.tool.erase) {
      const drop = { ...this.last, radius: this.radius(this.last) * 0.75 };
      this.sweep(drop, drop, 0);
      return;
    }
    if (
      this.tool.erase ||
      this.distance < this.diameter * 0.45 ||
      !["ink", "scratch", "fountain"].includes(this.tool.medium)
    )
      return;
    const a = this.last;
    const tail = Math.min(
      this.diameter * (this.tool.medium === "scratch" ? 0.44 : 1.1),
      a.radius * (1.8 + this.speed * 2.6),
    );
    this.sweep(
      a,
      {
        ...a,
        x: a.x + Math.cos(this.direction) * tail,
        y: a.y + Math.sin(this.direction) * tail,
        radius: 0.24,
      },
      tail,
    );
  }
  // Wetness records the time at which the pigment will stop transferring.
  // Read the pre-stroke surface so the brush never picks up its own new marks.
  private collect(p: Vertex, length: number) {
    const {
      previous,
      previousWet,
      base,
      pixels: { width, height },
    } = this.surface;
    const now = this.clock ?? performance.now(),
      smudge = this.tool.blend;
    let weight = 0;
    const color = [0, 0, 0];
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const x = Math.floor(p.x + i * p.radius * 0.47),
          y = Math.floor(p.y + j * p.radius * 0.47);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const k = y * width + x,
          wet = clamp((previousWet[k]! - now) / 25000);
        const strength = smudge ? 1 : wet;
        if (!strength) continue;
        if (
          smudge &&
          [0, 1, 2].every(
            (c) => Math.abs(previous[4 * k + c]! - base.data[4 * k + c]!) < 3,
          )
        )
          continue;
        weight += strength;
        for (let c = 0; c < 3; c++)
          color[c] = color[c]! + previous[4 * k + c]! * strength;
      }
    const contact = clamp(weight / 6);
    this.deposit = now + 25000 * this.water;
    const sample = color.map((v) => Math.round(v / (weight || 1)));
    if (smudge) {
      if (!weight) {
        // Clean paper gradually strips the paint from a blending tip.
        this.carrying *= Math.exp(-length / (this.diameter * 0.62));
        if (this.carrying < 0.01) this.carrying = 0;
        return;
      }
      if (!this.carrying) {
        this.load = sample;
        this.carrying = 1;
        return;
      }
      this.carrying = Math.max(contact, this.carrying);
      const f = 1 - Math.exp(-length / (this.diameter * 1.15));
      this.load = mixPigments(
        [new Color(this.load), 1 - f],
        [new Color(sample), f],
      ).sRGB;
    } else {
      const ratio = contact * this.water * 0.72;
      const target = ratio
        ? mixPigments(
            [new Color(this.rgb), 1 - ratio],
            [new Color(sample), ratio],
          ).sRGB
        : this.rgb;
      const f = length
        ? 1 - Math.exp(-length / (this.diameter * (ratio ? 0.24 : 0.9)))
        : 1;
      this.load = target.map((v, c) => mix(this.load[c]!, v, f));
    }
  }
  private sweep(a: Vertex, b: Vertex, length: number, interval = length) {
    const { pixels, base, grain, coverage } = this.surface;
    const { width: w, height: h, data: out } = pixels;
    const { medium, erase } = this.tool;
    const gouache = medium === "gouache",
      ink = medium === "ink";
    const reach = this.tip ? 1.42 : 1.19;
    const r = Math.max(a.radius, b.radius) * reach + 2;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - r)),
      x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x) + r));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - r)),
      y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y) + r));
    if (x1 <= x0 || y1 <= y0) return;
    this.left = Math.min(this.left, x0);
    this.top = Math.min(this.top, y0);
    this.right = Math.max(this.right, x1);
    this.bottom = Math.max(this.bottom, y1);
    const dirty = this.dirty;
    dirty.left = Math.min(dirty.left, x0);
    dirty.top = Math.min(dirty.top, y0);
    dirty.right = Math.max(dirty.right, x1);
    dirty.bottom = Math.max(dirty.bottom, y1);
    const dx = length ? (b.x - a.x) / length : 1,
      dy = length ? (b.y - a.y) / length : 0;
    const dry = clamp(
      this.distance / (this.diameter * 12 + this.scale * 130) +
        this.speed * 0.095,
    );
    if (this.water) this.collect(b, interval);
    const smudge = this.tool.blend;
    if (smudge && (!length || !this.carrying)) return;
    const opacity = erase || smudge ? 1 : (this.tool.opacity ?? 100) / 100;
    const texture = (this.tool.grain ?? 100) / 100;
    const spread = Math.min(490, Math.max(24, Math.round(this.diameter * 2.7)));
    // Saturated pixels cannot gain more coverage in this pass. Reject them
    // before the bristle functions, especially for large pen tips.
    const maximum = gouache && !erase && !this.tip ? 250 : 255;
    const drift =
      Math.sin((this.distance / this.diameter) * 0.8 + this.phase) * 1.4;
    for (let y = y0; y < y1; y++) {
      const vy = y + 0.5 - a.y;
      for (let x = x0; x < x1; x++) {
        const i = y * w + x,
          old = coverage[i]!;
        if (old >= maximum) continue;
        const vx = x + 0.5 - a.x,
          along = vx * dx + vy * dy,
          across = vy * dx - vx * dy;
        if (length && along < 0 && old) continue;
        const t = length ? clamp(along / length) : 0,
          radius = mix(a.radius, b.radius, t);
        const cap = along - length * t,
          g = grain[i]! * texture;
        const d = Math.sqrt(across * across + cap * cap);
        if (d > radius * reach + 2) continue;
        let alpha = 0,
          shade = g * 0.68;
        if (erase) {
          alpha = clamp(radius + 0.5 - d);
        } else if (smudge) {
          alpha = this.carrying * 0.92 * clamp(1 - (d / radius) ** 2);
          shade = 0;
        } else if (this.tip) {
          alpha = this.tip.coverage(vx, vy, radius);
        } else if (gouache) {
          const hair = clamp(
            Math.floor(255 + (across / (radius + 1)) * spread * 0.5 + drift),
            0,
            511,
          );
          const strength = this.hairs[hair]!;
          const edge = d / radius;
          const load =
            0.86 +
            strength * 0.48 -
            dry * 0.57 -
            edge * edge * 0.37 -
            g * 0.012;
          const ragged = radius * (0.94 + 0.2 * strength) + g * 0.034;
          alpha =
            clamp(ragged - d + 0.5) * clamp((load - 0.19) * 2.75, 0.045, 0.98);
          shade += this.tone[hair]! + g * dry * 0.6;
        } else if (ink) {
          const rim = radius - d + g * 0.145;
          const bleed = Math.min(4.5, radius * 0.25 + 0.5);
          alpha =
            (clamp(rim + 0.6) * 0.72 +
              clamp(0.56 + (rim / bleed) * 0.56) * 0.27) *
            (1 - 0.23 * clamp(this.speed / 2));
          shade += g * 0.72 - clamp(1 - Math.abs(rim - 1) / 2) * 21;
        } else if (medium === "scratch") {
          // A shallow bevel and fine scoring run across the metallic ground.
          // Keep the reflected bands anchored to the board as strokes meet.
          const groove = radius - d + g * 0.042;
          const edge = clamp(1 - groove / (1 + radius * 0.18));
          const foil = Math.sin(
            x * 0.019 + y * 0.009 + Math.sin(y * 0.016) * 0.4,
          );
          alpha = clamp(groove + 0.55);
          shade +=
            g * 1.2 +
            foil * 28 +
            Math.pow(Math.max(foil, 0), 8) * 33 +
            Math.sin(y * 0.057 - x * 0.01) * 11 +
            Math.sin(across * 1.7) * 6 +
            edge * (across > 0 ? 42 : -50);
        } else {
          const strand =
            this.hairs[
              clamp(
                Math.floor(
                  255 + (across / (radius + 1)) * spread * 0.5 + drift,
                ),
                0,
                511,
              )
            ]!;
          alpha = clamp(
            this.pigment.sample(
              medium,
              x,
              y,
              radius,
              d,
              across,
              g,
              strand,
              clamp(this.speed / 2),
            ),
          );
          shade = this.pigment.shade;
        }
        const amount = Math.round(alpha * opacity * 255);
        if (amount <= old) continue;
        const blend = (amount - old) / (255 - old);
        coverage[i] = amount;
        this.surface.wet[i] = this.deposit;
        for (let c = 0; c < 3; c++) {
          const j = i * 4 + c;
          const pigment = erase ? base.data[j]! : this.load[c]! + shade;
          out[j] = mix(out[j]!, pigment, blend);
        }
      }
    }
  }
}
