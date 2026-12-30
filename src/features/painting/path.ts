import {
  pressureScale,
  randomSource,
  type Point,
  type Tool,
} from "./materials";

const tau = 2 * Math.PI;
const { cos, sin } = Math;
const gaps: Partial<Record<Tool["medium"], number>> = {
  pixel: 0.42,
  tile: 0.48,
  knife: 0.05,
  fan: 0.05,
  twoTone: 0.05,
  calligraphy: 0.05,
  ruling: 0.05,
  herring: 0.21,
  satin: 0.064,
  zip: 0.14,
  braid: 0.09,
  twine: 0.11,
  blanket: 0.23,
  spray: 0.12,
  fern: 0.17,
  grass: 0.17,
  bamboo: 0.78,
  feather: 0.075,
  vine: 0.45,
  wave: 0.52,
  foam: 0.23,
  petal: 0.29,
  comet: 0.14,
  aurora: 0.07,
  ribbon: 0.07,
  smoke: 0.08,
  gyre: 0.09,
};

export class PathBrush {
  private opacity: number;
  private rand: () => number;
  private last: Point;
  private remaining = 0;
  private index = 0;
  private reach: number;
  private previous: [number, number][] = [];
  private size: number;
  private x0 = Infinity;
  private y0 = Infinity;
  private x1 = 0;
  private y1 = 0;
  constructor(
    private c: CanvasRenderingContext2D,
    private tool: Tool,
    p: Point,
    scale: number,
    seed: number,
  ) {
    this.rand = randomSource(seed);
    this.size = Math.max(1, tool.size * scale);
    this.reach = this.size * 2 + 8;
    this.last = p;
    c.save();
    this.opacity = (tool.opacity ?? 100) / 100;
    c.globalAlpha = this.opacity;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.fillStyle = c.strokeStyle = tool.color;
    this.segment(p, p, 0);
  }
  add(p: Point) {
    const a = this.last,
      len = Math.hypot(p.x - a.x, p.y - a.y);
    if (len < 0.15) return;
    this.segment(a, p, len);
    this.last = p;
  }
  private segment(a: Point, p: Point, len: number) {
    const c = this.c,
      m = this.tool.medium,
      d = this.size,
      angle = Math.atan2(p.y - a.y, p.x - a.x);
    const pressure = pressureScale(p.pressure, this.tool.pressure, true);
    const r = this.reach;
    this.x0 = Math.min(this.x0, a.x - r, p.x - r);
    this.y0 = Math.min(this.y0, a.y - r, p.y - r);
    this.x1 = Math.max(this.x1, a.x + r, p.x + r);
    this.y1 = Math.max(this.y1, a.y + r, p.y + r);
    if (m === "mirror" || m === "kaleido" || m === "rosette") {
      const w = c.canvas.width,
        h = c.canvas.height;
      const count = m === "mirror" ? 1 : 6;
      for (let i = 0; i < count; i++)
        for (const mirror of m === "rosette" ? [1] : [1, -1]) {
          c.save();
          c.translate(w / 2, h / 2);
          c.rotate((i * tau) / count);
          c.scale(mirror, 1);
          c.translate(-w / 2, -h / 2);
          c.lineWidth = d * pressure * 0.66;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(p.x + 0.001, p.y);
          c.stroke();
          c.restore();
        }
      this.x0 = this.y0 = 0;
      this.x1 = w;
      this.y1 = h;
      return;
    }
    if (["rainbow", "music", "contour", "sketch"].includes(m)) {
      this.strands(a, p, angle, pressure);
      return;
    }
    const gap = Math.max(
      0.7,
      (d * (gaps[m] ?? 0.54) * (this.tool.spacing ?? 100)) / 100,
    );
    for (; this.remaining <= len; this.remaining += gap) {
      const t = len ? this.remaining / len : 0,
        x = a.x + (p.x - a.x) * t,
        y = a.y + (p.y - a.y) * t;
      if (x < -r || x > c.canvas.width + r || y < -r || y > c.canvas.height + r)
        continue;
      if (m === "pixel" || m === "tile" || m === "quilt") {
        const side = Math.ceil(d * 0.7),
          gx = Math.floor(x / side) * side,
          gy = Math.floor(y / side) * side;
        c.save();
        c.translate(gx, gy);
        c.scale(side, side);
        if (m === "pixel") c.fillRect(0, 0, 1, 1);
        else {
          c.globalAlpha = (0.6 + this.rand() * 0.4) * this.opacity;
          c.fillRect(0.04, 0.04, 0.92, 0.92);
          if (m === "quilt") {
            c.globalAlpha = 0.52 * this.opacity;
            c.fillStyle = "#fff7e4";
            c.beginPath();
            c.moveTo(0, this.index % 2);
            c.lineTo(1, 1);
            c.lineTo(1 - (this.index % 2), 0);
            c.fill();
            c.lineWidth = 0.04;
            c.setLineDash([0.07, 0.09]);
            c.strokeRect(0.1, 0.1, 0.8, 0.8);
          }
        }
        c.restore();
      } else {
        c.save();
        c.translate(x, y);
        c.scale(d * pressure, d * pressure);
        this.stamp(angle);
        c.restore();
      }
      this.index++;
    }
    this.remaining -= len;
  }
  private strands(a: Point, p: Point, angle: number, force: number) {
    const c = this.c,
      m = this.tool.medium,
      d = this.size;
    if (m === "sketch") {
      this.previous.push([p.x, p.y]);
      if (this.previous.length > 45) this.previous.shift();
      c.lineWidth = Math.max(1, d * 0.025 * force);
      c.globalAlpha = 0.58 * this.opacity;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(p.x + 0.01, p.y);
      c.stroke();
      c.globalAlpha = 0.12 * this.opacity;
      for (const [x, y] of this.previous)
        if (Math.hypot(x - p.x, y - p.y) < d) {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(p.x, p.y);
          c.stroke();
        }
      c.globalAlpha = this.opacity;
      return;
    }
    const colors = [
      "#db5252",
      "#ef964c",
      "#f7cf68",
      "#7fac73",
      this.tool.color,
      "#726cb4",
    ];
    const n = m === "music" ? 3 : m === "rainbow" ? colors.length : 7;
    for (let k = 0; k < n; k++) {
      const u =
        m === "music"
          ? sin(this.index * 0.22 + k * 2) * 0.4
          : k / (n - 1) - 0.5;
      const x = p.x - sin(angle) * u * d,
        y = p.y + cos(angle) * u * d;
      const [X, Y] = this.previous[k] ?? [x, y];
      c.lineWidth =
        m === "rainbow" ? d * 0.2 : Math.max(0.8, d * 0.033) * force;
      if (m === "rainbow") c.strokeStyle = colors[k]!;
      c.beginPath();
      c.moveTo(X, Y);
      c.lineTo(x + 0.001, y);
      c.stroke();
      this.previous[k] = [x, y];
    }
    this.index++;
  }
  finish() {
    const c = this.c;
    c.restore();
    const x = Math.max(0, Math.floor(this.x0)),
      y = Math.max(0, Math.floor(this.y0));
    return {
      x,
      y,
      w: Math.min(c.canvas.width, Math.ceil(this.x1)) - x,
      h: Math.min(c.canvas.height, Math.ceil(this.y1)) - y,
    };
  }
  private stamp(angle: number) {
    const c = this.c,
      m = this.tool.medium,
      rand = this.rand,
      i = this.index,
      side = i % 2 ? 1 : -1,
      base = this.tool.color;
    const j = (s = 1) => (rand() - 0.5) * s;
    const line = (
      x: number,
      y: number,
      X: number,
      Y: number,
      width = 0.03,
      color = base,
      alpha = 1,
    ) => {
      c.globalAlpha = alpha * this.opacity;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    };
    const oval = (
      x: number,
      y: number,
      rx: number,
      ry = rx,
      a = 0,
      color = base,
      alpha = 1,
      outline = 0,
    ) => {
      c.globalAlpha = alpha * this.opacity;
      c.fillStyle = c.strokeStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, a, 0, tau);
      if (outline) {
        c.lineWidth = outline;
        c.stroke();
      } else c.fill();
    };
    const ray = (count: number, fn: (k: number) => void) => {
      c.save();
      for (let k = 0; k < count; k++) {
        fn(k);
        c.rotate(tau / count);
      }
      c.restore();
    };
    const glow = (x: number, y: number, size: number) => {
      const fade = c.createRadialGradient(x, y, 0, x, y, size);
      fade.addColorStop(0, base);
      fade.addColorStop(1, base + "00");
      c.globalAlpha = 0.64 * this.opacity;
      c.fillStyle = fade;
      c.fillRect(x - size, y - size, size * 2, size * 2);
    };
    c.lineWidth = 0.032;
    switch (m) {
      case "calligraphy":
        line(-0.38, 0.25, 0.38, -0.25, 0.12);
        break;
      case "knife":
        line(-0.19, -0.48, 0.13, 0.48, 0.14);
        line(-0.18, -0.46, 0.09, 0.36, 0.09, "#ffffff", 0.21);
        break;
      case "ruling":
        line(-0.25, -0.3, -0.25, -0.1, 0.13);
        line(0.15, 0.12, 0.15, 0.29, 0.24);
        break;
      case "fan":
        c.rotate(angle);
        for (let k = -6; k <= 6; k++)
          line(-0.12, k * 0.1, 0.09, k * 0.073, 0.045, base, 0.57);
        break;
      case "twoTone":
        c.rotate(angle);
        line(0, -0.46, 0, 0.45, 0.12);
        for (let k = 0; k < 6; k++)
          line(0, -0.46, 0, -0.46 + k * 0.1, 0.1, "#fff5ce", 0.18);
        break;
      case "spray":
        for (let k = 0; k < 32; k++) {
          const a = rand() * tau,
            r = rand() * 0.55;
          oval(
            cos(a) * r,
            sin(a) * r,
            0.008 + rand() * 0.021,
            undefined,
            0,
            base,
            0.65,
          );
        }
        break;
      case "dots":
        for (let k = 0; k < 9; k++)
          oval(
            j(0.85),
            j(0.85),
            0.043 + rand() * 0.066,
            undefined,
            0,
            base,
            0.5 + rand() * 0.5,
          );
        break;
      case "fleck":
        oval(0, 0, 0.19, 0.13, angle);
        for (let k = 0; k < 20; k++)
          oval(j(1.64), j(1.64), 0.014 + rand() ** 4 * 0.066);
        break;
      case "vine":
        c.rotate(angle);
        line(-0.29, 0, 0.31, 0, 0.04);
        line(0, 0, 0.2, side * 0.33);
        oval(0.18, 0.31 * side, 0.26, 0.106, side * 1.1);
        line(0.07, 0.11 * side, 0.28, 0.41 * side, 0.015, "#fff3c4", 0.78);
        break;
      case "fern":
        c.rotate(angle);
        line(-0.13, 0, 0.14, 0, 0.034);
        for (const sign of [1, -1])
          oval(
            0.14,
            0.21 * sign,
            0.29,
            0.059,
            sign * 1.04,
            base,
            0.7 + rand() * 0.3,
          );
        break;
      case "pine": {
        const h = 0.32 + rand() * 0.78;
        c.scale(h, h);
        line(0, -0.62, 0, 0.36, 0.038);
        for (let k = 0; k < 35; k++) {
          const t = rand();
          line(
            0,
            t * 0.73 - 0.57,
            t * j(0.65),
            t * 0.91 - 0.57,
            0.039,
            base,
            0.81,
          );
        }
        break;
      }
      case "grass":
        for (let k = 0; k < 8; k++)
          line(
            j(0.28),
            0.23,
            j(0.38),
            -0.2 - rand() * 0.52,
            0.022 + rand() * 0.04,
            base,
            0.4 + rand() * 0.55,
          );
        break;
      case "daisy":
      case "blossom": {
        if (m === "blossom") {
          c.translate(j(0.74), j(0.78));
          c.scale(0.54, 0.54);
        }
        c.rotate(rand());
        ray(m === "daisy" ? 11 : 5, () =>
          oval(0.21, 0, 0.19, m === "daisy" ? 0.069 : 0.143, 0, base, 0.84),
        );
        oval(0, 0, 0.12, 0.12, 0, "#e8af48");
        oval(-0.025, -0.03, 0.057, 0.057, 0, "#fff1ac");
        break;
      }
      case "petal":
        oval(j(), j(), 0.18, 0.072, rand() * tau, base, 0.5 + rand() * 0.49);
        break;
      case "bamboo":
        c.rotate(angle);
        line(-0.34, 0, 0.34, 0, 0.18);
        line(-0.36, -0.12, -0.36, 0.12, 0.06);
        oval(0.16, -0.22, 0.36, 0.071, -0.5);
        break;
      case "feather":
        c.rotate(angle);
        line(-0.09, 0, 0.09, 0, 0.035);
        for (const sign of [-1, 1])
          line(0, 0, 0.38, sign * (0.35 + rand() * 0.16), 0.026, base, 0.77);
        break;
      case "wave":
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.arc(0, 0.12, 0.1 + k * 0.07, Math.PI, tau);
          c.stroke();
        }
        break;
      case "foam":
        for (let k = 0; k < 7; k++)
          oval(j(), j(), rand() * 0.13 + 0.038, undefined, 0, base, 0.71, 0.02);
        break;
      case "frost":
        c.rotate(angle);
        line(-0.35, 0, 0.35, 0);
        for (const sign of [-1, 1]) {
          line(0, 0, -0.3, 0.53 * sign);
          for (let k = 1; k <= 5; k++)
            line(
              -k * 0.05,
              k * 0.09 * sign,
              -k * 0.05 - 0.19,
              k * 0.09 * sign,
              0.018,
            );
        }
        break;
      case "fountainGrass":
        c.rotate(j(0.9));
        line(0, 0.34, 0, -0.51);
        for (let k = 0; k < 9; k++)
          oval(
            0.056 * (k % 2 ? 1 : -1),
            -0.48 + k * 0.056,
            0.026,
            0.11,
            k % 2 ? 0.6 : -0.6,
          );
        break;
      case "rose":
        c.rotate(rand() * tau);
        for (let k = 0; k < 10; k++) {
          oval(0, 0.26 - k * 0.023, 0.21 - k * 0.013, 0.113, 0, base, 0.8);
          oval(
            0,
            0.27 - k * 0.023,
            0.19 - k * 0.013,
            0.09,
            0,
            "#fff5eb",
            0.3,
            0.022,
          );
          c.rotate(2.4);
        }
        break;

      case "running":
        c.rotate(angle);
        line(-0.17, 0, 0.17, 0, 0.104);
        break;
      case "chain":
        oval(0, 0, 0.36, 0.21, angle, base, 1, 0.055);
        break;
      case "satin":
        c.rotate(angle);
        line(-0.1, -0.4, 0.1, 0.4, 0.066, base, 0.62 + rand() * 0.38);
        break;
      case "cross":
        line(-0.19, -0.19, 0.19, 0.19, 0.096);
        line(-0.19, 0.19, 0.19, -0.19, 0.082, base, 0.85);
        break;
      case "herring":
        c.rotate(angle);
        line(-0.12, -0.36 * side, 0.13, 0.36 * side, 0.065);
        break;
      case "blanket":
        c.rotate(angle);
        line(-0.17, 0.22, 0.17, 0.22, 0.054);
        line(0, -0.21, 0, 0.22, 0.046);
        break;
      case "beads":
        oval(0, 0, 0.27);
        oval(-0.04, -0.04, 0.21, 0.21, 0, "#ffffff", 0.24);
        oval(-0.08, -0.09, 0.061, 0.061, 0, "#fff");
        break;
      case "braid":
        c.rotate(angle);
        oval(0, 0.16 * side, 0.27, 0.117, -side * 0.68, base, 0.82);
        line(-0.14, 0.27 * side, 0.12, 0.06 * side, 0.03, "#fff", 0.5);
        break;
      case "twine":
        c.rotate(angle);
        line(-0.13, -0.22, 0.15, 0.22, 0.16);
        line(-0.18, -0.2, 0.1, 0.22, 0.038, "#fff", 0.46);
        break;
      case "zip":
        c.rotate(angle);
        line(-0.08, 0.22, 0.1, 0.22, 0.07);
        line(-0.08, -0.22, 0.1, -0.22, 0.07);
        line(0, 0, 0, 0.22 * side, 0.105);
        break;
      case "sequin":
        oval(j(0.34), j(0.34), 0.27, 0.24, rand(), base, 0.8, 0.09);
        oval(0.11, -0.17, 0.073, 0.039, 0.7, "#fff");
        break;
      case "snow":
        c.rotate(j());
        ray(6, () => {
          line(0, 0, 0.39, 0);
          line(0.18, 0, 0.29, 0.11);
          line(0.18, 0, 0.29, -0.11);
        });
        break;
      case "fireflies": {
        const x = j(),
          y = j();
        glow(x, y, 0.34);
        oval(x, y, 0.04, 0.04, 0, "#fffad6");
        break;
      }
      case "comet":
        glow(0, 0, 0.23);
        for (let k = 0; k < 8; k++)
          oval(j(0.68), j(0.67), rand() * 0.037, undefined, 0, base, 0.66);
        break;
      case "star":
        c.translate(j(0.46), j(0.46));
        glow(0, 0, 0.36);
        ray(4, () => {
          line(0, 0, 0.28, 0, 0.023);
          line(0, 0, 0.1, 0.1, 0.012);
        });
        break;
      case "prism":
        c.rotate(rand() * tau);
        ray(3, () => line(0.28, 0, -0.14, 0.242, 0.028));
        break;
      case "aurora": {
        const h = sin(i * 0.25) * 0.19;
        for (let k = 0; k < 14; k++)
          line(0, 0.26, 0, h - k * 0.062, 0.117, base, 0.061);
        break;
      }
      case "bokeh":
        for (let k = 0; k < 3; k++)
          oval(
            j(),
            j(),
            rand() * 0.35 + 0.035,
            undefined,
            0,
            base,
            0.13 + rand() * 0.3,
          );
        break;
      case "spark":
        c.rotate(angle);
        for (let k = 0; k < 7; k++) {
          const x = j(0.5),
            y = j();
          line(
            x,
            y,
            x - rand() * 0.44,
            y + j(0.11),
            0.01 + rand() * 0.025,
            base,
            rand(),
          );
        }
        break;
      case "bolts":
        c.rotate(angle);
        {
          const y = j(0.45);
          line(-0.32, 0, 0, y);
          line(0, y, 0.32, 0);
          line(0, y, 0.2, y + side * 0.32, 0.012);
        }
        break;
      case "constellation":
        c.rotate(angle);
        {
          const y = j(0.66);
          line(-0.29, 0, 0, y, 0.012);
          line(0, y, 0.29, 0, 0.012);
          oval(0, y, 0.052);
          glow(0, y, 0.11);
        }
        break;
      case "ribbon":
        c.rotate(angle);
        for (let k = 0; k < 8; k++)
          line(
            -0.09,
            sin(i * 0.17 + k * 0.16) * 0.33,
            0.09,
            sin((i + 1) * 0.17 + k * 0.16) * 0.33,
            0.026,
            base,
            0.42,
          );
        break;
      case "smoke":
        oval(0, 0.14 * sin(i * 0.2), 0.47, 0.17, i * 0.04, base, 0.09, 0.023);
        break;
      case "orbit":
        oval(0, 0, 0.53, 0.32, angle + i * 0.38, base, 0.75, 0.023);
        break;
      case "gyre":
        oval(0, 0, 0.54, 0.17, i * 0.29, base, 0.58, 0.014);
        break;
      case "spiral":
        c.beginPath();
        for (let k = 0; k < 85; k++)
          c.lineTo(k * 0.005 * cos(k * 0.2), k * 0.005 * sin(k * 0.2));
        c.stroke();
        break;
      case "facets":
      case "origami":
        c.rotate(angle);
        for (let k = 0; k < 2; k++) {
          c.beginPath();
          c.moveTo(-0.31, 0);
          c.lineTo(k ? 0.31 : -0.31, k ? 0.45 : -0.45);
          c.lineTo(0.31, 0);
          c.globalAlpha =
            (m === "facets" ? rand() * 0.6 + 0.25 : k ? 0.5 : 0.98) *
            this.opacity;
          c.fill();
        }
        break;
      case "confetti":
        for (let k = 0; k < 7; k++) {
          c.rotate(rand() * tau);
          c.globalAlpha = (rand() * 0.55 + 0.45) * this.opacity;
          c.fillRect(j(), j(), 0.08, 0.17);
        }
        break;
      case "links":
        oval(0, 0, 0.41, 0.24, angle + side * 0.36, base, 0.95, 0.075);
        break;
      case "pixel":
      case "tile":
      case "quilt":
        break;
      default:
        throw Error("Unknown brush " + m);
    }
  }
}
