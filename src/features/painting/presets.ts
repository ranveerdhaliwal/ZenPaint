import { dials, ranges, tips } from "./brushSettings";
import { materials, type Tool } from "./materials";
import { isPalette } from "./journal";
export type Preset = { id: string; name: string; tool: Tool };
export type Collection = { stars: string[]; custom: Preset[] };
const key = "zenpaint.brushes.1";
export function validTool(t: Tool) {
  return (
    !!t &&
    typeof t.medium === "string" &&
    Object.hasOwn(materials, t.medium) &&
    typeof t.color === "string" &&
    /^#[a-f0-9]{6}$/i.test(t.color) &&
    typeof t.size === "number" &&
    (t.swatches === undefined ||
      (isPalette(t.swatches) && t.swatches.length > 0)) &&
    (t.tip === undefined || (t.medium === "gouache" && tips.includes(t.tip))) &&
    [t.blend, t.erase].every(
      (v) => v === undefined || typeof v === "boolean",
    ) &&
    [t.palette, t.preset].every(
      (v) => v === undefined || (typeof v === "string" && v.length <= 80),
    ) &&
    dials.every((key) => {
      const v = t[key],
        [, min, max] = ranges[key];
      return v === undefined || (Number.isInteger(v) && v >= min && v <= max);
    })
  );
}
export function validate(c: Collection) {
  if (!c || !Array.isArray(c.custom) || !Array.isArray(c.stars))
    throw Error("Invalid brush data");
  const ids = new Set(c.custom.map((preset) => preset.id));
  if (
    new Set(c.stars).size !== c.stars.length ||
    ids.size !== c.custom.length ||
    !c.custom.every(
      (p) =>
        typeof p.name === "string" &&
        p.name.length <= 40 &&
        typeof p.id === "string" &&
        /^custom-[a-f0-9-]{36}$/.test(p.id) &&
        validTool(p.tool) &&
        p.tool.preset === p.id,
    ) ||
    !c.stars.every(
      (id) =>
        typeof id === "string" && (Object.hasOwn(materials, id) || ids.has(id)),
    )
  )
    throw Error();
  return c;
}
export function readCollection(): Collection {
  const json = localStorage.getItem(key);
  return json === null ? { stars: [], custom: [] } : validate(JSON.parse(json));
}
export function writeCollection(c: Collection, expected?: Collection) {
  // Do not let the fallback palette overwrite unreadable custom brushes.
  const next = JSON.stringify(validate(c));
  const original = localStorage.getItem(key);
  if (original === next) return;
  const actual =
    original === null
      ? { stars: [], custom: [] }
      : validate(JSON.parse(original));
  if (expected && JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error("Brush collection changed in another tab");
  localStorage.setItem(key, next);
}
export function saveBrushes(next: Collection, expected: Collection) {
  const save = () => writeCollection(next, expected);
  if (navigator.locks) return navigator.locks.request(key, save);
  return Promise.resolve().then(save);
}
export function mergeCollection(a: Collection, b: Collection): Collection {
  const existing = new Set(a.custom.map((preset) => preset.id));
  return {
    stars: [...new Set([...a.stars, ...b.stars])],
    custom: [...a.custom, ...b.custom.filter((p) => !existing.has(p.id))],
  };
}
