import type { Painting } from "./library";
import { materials, type Medium } from "./materials";
import { localDay } from "./studies";

export type Entry = {
  origin: string;
  day?: number;
  started?: number;
  colors: string[];
  medium?: Medium;
  hidden?: boolean;
  favorite?: boolean;
  note?: string;
  collection?: string;
  featured?: string;
};
export function isPalette(colors: unknown): colors is string[] {
  return (
    Array.isArray(colors) &&
    colors.length <= 8 &&
    new Set(colors).size === colors.length &&
    colors.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))
  );
}
export function validEntry(e: Entry) {
  return (
    !!e &&
    typeof e.origin === "string" &&
    /^[0-9a-f-]{36}$/.test(e.origin) &&
    (e.started === undefined || Number.isSafeInteger(e.started)) &&
    (e.day === undefined ||
      (Number.isInteger(e.day) && e.day >= -719162 && e.day <= 2932896)) &&
    isPalette(e.colors) &&
    (e.medium === undefined ||
      (typeof e.medium === "string" && Object.hasOwn(materials, e.medium))) &&
    [e.hidden, e.favorite].every(
      (b) => b === undefined || typeof b === "boolean",
    ) &&
    (e.note === undefined ||
      (typeof e.note === "string" && e.note.length <= 600)) &&
    (e.collection === undefined ||
      (typeof e.collection === "string" && e.collection.length <= 48)) &&
    (e.featured === undefined || e.colors.includes(e.featured))
  );
}
export function rgb(color: string) {
  const n = parseInt(color.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
}
export function distance(a: string, b: string) {
  const [r, g, l] = rgb(a),
    [x, y, z] = rgb(b);
  return Math.hypot(r - x, g - y, l - z);
}
export function swatches(p: Painting) {
  const { colors = [], featured } = p.journal ?? {};
  return featured
    ? [featured, ...colors.filter((c) => c !== featured)]
    : colors;
}
// Compare to the precise textured paper. Even a single dot or a pale wash counts.
// Inspect every pixel for changes but bound histogram work on fully painted canvases.
export function pigments(image: ImageData, base: ImageData) {
  const pixels = new Uint32Array(image.data.buffer),
    paper = new Uint32Array(base.data.buffer);
  const bins = new Map<
    number,
    { n: number; r: number; g: number; b: number; weight: number }
  >();
  const stride = Math.max(1, Math.ceil(pixels.length / 50000));
  let changed = 0;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] === paper[i]) continue;
    if (++changed > 500 && i % stride) continue;
    const r = image.data[4 * i]!,
      g = image.data[4 * i + 1]!,
      b = image.data[4 * i + 2]!;
    const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
    let bin = bins.get(key);
    if (!bin) {
      bin = { n: 0, r: 0, g: 0, b: 0, weight: 0 };
      bins.set(key, bin);
    }
    bin.n++;
    // A veil of barely changed paper should not outweigh the brush's load.
    bin.weight += Math.min(
      150,
      Math.abs(r - base.data[4 * i]!) +
        Math.abs(g - base.data[4 * i + 1]!) +
        Math.abs(b - base.data[4 * i + 2]!),
    );
    bin.r += r;
    bin.g += g;
    bin.b += b;
  }
  const colors: string[] = [];
  for (const bin of [...bins.values()].sort((a, b) => b.weight - a.weight)) {
    const color =
      "#" +
      [bin.r, bin.g, bin.b]
        .map((c) =>
          Math.round(c / bin.n)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    if (colors.every((c) => distance(c, color) > 42)) colors.push(color);
    if (colors.length === 8) break;
  }
  return colors;
}

export function painted(
  p: Painting,
  colors: string[],
  medium: Medium,
  day = localDay(),
): Entry {
  const e = { ...p.journal, origin: p.id, colors };
  if (colors.length) {
    e.started ??= Date.now();
    e.day ??= day;
    e.medium ??= medium;
  }
  if (e.featured && !colors.includes(e.featured)) delete e.featured;
  return e;
}
export type Dated = Painting & { journal: Entry & { day: number } };
export function timeline(all: Painting[]) {
  const byOrigin = new Map<string, Painting>();
  for (const p of all) {
    const origin = p.journal?.origin ?? p.id;
    if (!byOrigin.has(origin) || origin === p.id) byOrigin.set(origin, p);
  }
  return [...byOrigin.values()]
    .filter(
      (p): p is Dated =>
        !!p.journal?.colors.length &&
        p.journal.day !== undefined &&
        !p.journal.hidden,
    )
    .sort(
      (a, b) =>
        a.journal.day - b.journal.day ||
        (a.journal.started ?? 0) - (b.journal.started ?? 0) ||
        a.id.localeCompare(b.id),
    );
}
export function month(day: number) {
  return new Date(day * 86400000).getUTCMonth();
}
export function year(day: number) {
  return new Date(day * 86400000).getUTCFullYear();
}
export function isoDay(day: number) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}
export const seasons = ["Dec – Feb", "Mar – May", "Jun – Aug", "Sep – Nov"];
export function season(day: number) {
  return seasons[Math.floor(((month(day) + 1) % 12) / 3)]!;
}
export function frequent(works: Painting[]) {
  const bins: { color: string; n: number }[] = [];
  for (const p of works)
    for (const color of swatches(p)) {
      const similar = bins.find((b) => distance(b.color, color) < 48);
      if (similar) similar.n++;
      else bins.push({ color, n: 1 });
    }
  return bins
    .sort((a, b) => b.n - a.n)
    .slice(0, 8)
    .map((b) => b.color);
}
