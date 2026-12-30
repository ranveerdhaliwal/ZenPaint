import { randomSource } from "./materials";

// Procedural first sheet. All marks are baked into ordinary erasable pixels.
export function landscape(pixels: ImageData, grain: Int8Array) {
  const { width: w, height: h } = pixels,
    rand = randomSource(117);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const scale = Math.min(w / 1130, h / 655);
  c.translate(w / 2, h / 2);
  c.scale(scale, scale);
  c.translate(-500, -300);
  const jitter = (span: number) => (rand() - 0.5) * span;
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string,
    size: number,
    opacity = 1,
  ) {
    c.globalAlpha = opacity;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke();
  }
  function stroke(
    x: number,
    y: number,
    width: number,
    size: number,
    color: string,
    slope = 0,
    opacity = 1,
  ) {
    const bend = jitter(7);
    c.strokeStyle = color;
    for (let i = 0; i < size * 1.8; i++) {
      const offset = jitter(size);
      const start = x + jitter(17) + offset * 0.24,
        end = x + width + jitter(22) - offset * 0.18;
      c.globalAlpha = opacity * (0.45 + rand() * 0.55);
      c.lineWidth = 0.4 + rand() * 2.6;
      c.beginPath();
      c.moveTo(start, y + offset);
      c.quadraticCurveTo(
        (start + end) / 2,
        y + offset + bend + slope * 0.4,
        end,
        y + slope + offset + jitter(2),
      );
      c.stroke();
    }
  }
  const sky = c.createLinearGradient(0, 60, 0, 350);
  sky.addColorStop(0, "#80b5bc");
  sky.addColorStop(0.32, "#e6d9c1");
  sky.addColorStop(0.66, "#ffc58e");
  sky.addColorStop(1, "#ef8463");
  c.fillStyle = sky;
  for (let y = 63; y < 370; y += 0.7) {
    const extra = Math.max(0, 120 - y) * 2.7;
    const left =
      77 +
      extra +
      Math.sin(y * 0.078) * 20 +
      Math.sin(y * 0.26) * 15 +
      jitter(30);
    c.fillRect(
      left,
      y,
      940 - left - extra * 0.62 + Math.sin(y * 0.15) * 23 + jitter(38),
      1.85,
    );
  }
  for (let i = 0; i < 58; i++) {
    const x = 156 + rand() * 550,
      y = 50 + rand() * 154;
    stroke(
      x,
      y,
      40 + rand() * 155,
      rand() * 9 + 1,
      y < 100 ? "#448c9d" : "#fff1d4",
      jitter(10),
      0.42,
    );
  }
  c.fillStyle = "#f36242";
  c.globalAlpha = 1;
  c.beginPath();
  c.arc(608, 190, 83, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 26; i++) {
    const x = rand() * 710 + 65,
      y = 136 + rand() * 130;
    stroke(x, y, 50 + rand() * 175, 1 + rand() * 6, "#ffdfad", jitter(7), 0.68);
  }
  function mountain(
    points: [number, number][],
    color: string,
    highlight: string,
    bottom: number,
    rough: number,
  ) {
    c.globalAlpha = 1;
    c.beginPath();
    const [start, sy] = points[0]!;
    c.moveTo(start, bottom);
    c.lineTo(start, sy);
    const facets: [number, number][] = [];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i]!,
        [a, b] = points[i - 1]!;
      let drift = 0;
      for (let j = a; j < x; j += 1.6) {
        drift = drift * 0.85 + jitter(rough);
        const v = b + ((y - b) * (j - a)) / (x - a) + drift;
        c.lineTo(j, v);
        if (rand() < 0.29) facets.push([j, v]);
      }
    }
    c.lineTo(points.at(-1)![0], bottom);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.save();
    c.clip();
    for (const [u, v] of facets) {
      const length = rand() * 64;
      line(
        u,
        v - 1,
        u - length * 1.7,
        v + length,
        highlight,
        rand() * 13,
        0.1 + rand() * 0.25,
      );
    }
    for (let i = 0; i < 125; i++) {
      const x = rand() * 945,
        y = bottom - rand() * 220;
      line(
        x,
        y,
        x + rand() * 125,
        y + jitter(9),
        highlight,
        rand() * 4,
        rand() * 0.32,
      );
    }
    c.restore();
  }
  mountain(
    [
      [86, 242],
      [166, 187],
      [270, 230],
      [406, 157],
      [458, 188],
      [504, 180],
      [645, 263],
      [796, 209],
      [905, 253],
    ],
    "#d98468",
    "#ffd09b",
    360,
    2.7,
  );
  mountain(
    [
      [65, 180],
      [180, 134],
      [216, 150],
      [300, 219],
      [367, 238],
      [457, 296],
      [569, 264],
      [655, 308],
      [795, 220],
      [938, 248],
    ],
    "#777b87",
    "#e6a28b",
    350,
    2.6,
  );
  mountain(
    [
      [71, 234],
      [184, 204],
      [265, 249],
      [347, 273],
      [423, 312],
      [504, 332],
      [584, 296],
      [665, 274],
      [792, 183],
      [830, 194],
      [917, 158],
    ],
    "#3f7d83",
    "#9eb2ad",
    362,
    2.4,
  );
  mountain(
    [
      [70, 240],
      [137, 244],
      [187, 278],
      [239, 287],
      [334, 343],
      [501, 364],
      [637, 332],
      [769, 277],
      [884, 233],
      [932, 238],
    ],
    "#235965",
    "#5f9793",
    365,
    2,
  );
  for (let y = 351; y < 532; y += 2) {
    const f = Math.max(0, y - 459);
    const x = 71 + f * 2 + Math.sin(y * 0.11) * 21 + jitter(30);
    line(x, y, 930 - f * 2 + jitter(46), y, "#659a9d", 4);
  }
  for (let i = 0; i < 460; i++) {
    const y = 352 + rand() * 172,
      x = 125 + rand() * 665;
    const sun = Math.abs(x - 565) < rand() * 150;
    const tint = sun
      ? rand() < 0.6
        ? "#ffbf81"
        : "#fff1ba"
      : rand() < 0.5
        ? "#b3c8b7"
        : "#286278";
    line(
      x,
      y,
      x + rand() * 120,
      y + jitter(4),
      tint,
      rand() * 5,
      0.3 + rand() * 0.7,
    );
  }
  for (let i = 0; i < 50; i++)
    stroke(
      577 + jitter(115),
      356 + rand() * 151,
      10 + rand() * 65,
      rand() * 4,
      "#ffe5a0",
      jitter(3),
      0.76,
    );
  function pine(x: number, y: number, height: number, color: string) {
    const top = y - height,
      lean = jitter(0.045) * height;
    line(x, y, x + lean, top, color, Math.max(0.8, height * 0.014));
    for (let i = 0; i < height * 0.95; i++) {
      const t = rand() * 0.95,
        middle = x + lean * (1 - t),
        base = top + height * t;
      const len =
        (rand() < 0.5 ? -1 : 1) *
        (0.035 + 0.18 * t) *
        height *
        (0.25 + 0.75 * rand());
      const end = base + Math.abs(len) * (0.28 + rand() * 0.56);
      line(middle, base, middle + len, end, color, height * 0.015 + 0.65);
      for (let j = 0; j < 4; j++) {
        const k = rand(),
          xx = middle + len * k,
          yy = base + (end - base) * k;
        line(
          xx,
          yy,
          xx + len * 0.24,
          yy + height * jitter(0.065),
          color,
          height * 0.009 + 0.5,
        );
      }
    }
  }
  for (let i = 0; i < 135; i++) {
    const x = 92 + rand() * 814;
    if (Math.abs(x - 511) < 110) continue;
    const y = 364 - Math.max(0, Math.abs(x - 511) - 120) * 0.29;
    pine(x, y, 6 + rand() * 38, "#1e505a");
  }
  const near = "#173f47";
  mountain(
    [
      [56, 323],
      [152, 339],
      [223, 376],
      [328, 392],
      [422, 433],
    ],
    near,
    "#467676",
    440,
    3,
  );
  mountain(
    [
      [651, 397],
      [728, 378],
      [833, 341],
      [939, 294],
    ],
    near,
    "#447476",
    403,
    2,
  );
  for (let i = 0; i < 70; i++) {
    const x = 86 + rand() * 260;
    pine(x, 352 + (x - 86) * 0.33, rand() * (345 - x) * 0.4 + 10, near);
    pine(940 - x * 0.7, 325 + x * 0.24, rand() * 72 + 5, near);
  }
  for (const [x, y, s] of [
    [132, 388, 219],
    [184, 404, 155],
    [260, 412, 94],
    [104, 379, 132],
    [866, 368, 177],
    [810, 384, 126],
    [757, 393, 88],
  ] as const)
    pine(x, y, s, "#143b42");
  for (let i = 0; i < 113; i++) {
    const y = 412 + rand() * 129,
      x = 62 + rand() * 181;
    stroke(
      x + (y - 442) * 0.34,
      y,
      45 + rand() * 146,
      2 + rand() * 9,
      rand() < 0.8 ? near : "#216364",
      jitter(10),
    );
    if (i % 3 === 0)
      stroke(
        728 + jitter(128),
        y - 15,
        60 + rand() * 94,
        rand() * 9,
        near,
        jitter(8),
      );
  }
  for (let i = 0; i < 60; i++) {
    const x = 155 + rand() * 575;
    stroke(
      x,
      517 + rand() * 33,
      rand() * 95,
      rand() * 6,
      rand() < 0.48 ? "#236072" : "#508b8c",
      jitter(7),
      0.85,
    );
  }
  for (const [x, y, k] of [
    [381, 112, 1],
    [423, 128, 0.69],
    [451, 98, 0.52],
    [344, 141, 0.58],
  ] as const) {
    c.fillStyle = near;
    c.globalAlpha = 1;
    c.beginPath();
    c.moveTo(x - 17 * k, y - 5 * k);
    c.quadraticCurveTo(x - 5 * k, y - 6 * k, x, y);
    c.quadraticCurveTo(x + 6 * k, y - 10 * k, x + 18 * k, y - 11 * k);
    c.quadraticCurveTo(x + 8 * k, y - 8 * k, x, y + 4 * k);
    c.closePath();
    c.fill();
  }
  // Drag out the margins with a broken, slightly angled dry tip.
  const source = c.getImageData(0, 0, w, h);
  const paint = source.data;
  for (let y = 0; y < h; y++) {
    const v = (y - h / 2) / scale + 300;
    if (v < 90 || v > 485) continue;
    for (const sign of [-1, 1]) {
      const edge = Math.round(
        w / 2 +
          sign *
            scale *
            (407 +
              Math.sin(v * 0.13) * 10 +
              Math.sin(v * 0.047) * 9 +
              jitter(18)),
      );
      const drag = Math.floor((7 + rand() * 19) * scale);
      for (let x = 0; x < drag; x++) {
        const dst = (y * w + edge + sign * x) * 4;
        const src = (y * w + edge - sign * Math.floor(x * 0.23)) * 4;
        for (let ch = 0; ch < 3; ch++) paint[dst + ch] = paint[src + ch]!;
        paint[dst + 3] = paint[src + 3]! * (1 - (x / drag) ** 3);
      }
      for (let x = drag; x < scale * 130; x++) {
        const col = edge + sign * x;
        if (col < 0 || col >= w) break;
        paint[(y * w + col) * 4 + 3] = 0;
      }
    }
  }
  let streak = 0;
  for (let i = 0; i < w * h; i++) {
    if (!paint[i * 4 + 3]) continue;
    streak = streak * 0.94 + jitter(2.9);
    const speckle = grain[i]! * 1.05 + streak + jitter(6);
    const amount = (paint[i * 4 + 3]! / 255) * (rand() < 0.008 ? 0.72 : 0.992);
    for (let j = i * 4; j < i * 4 + 3; j++)
      pixels.data[j] =
        pixels.data[j]! * (1 - amount) + (paint[j]! + speckle) * amount;
  }
}
