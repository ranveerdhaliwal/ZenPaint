import { dials, ranges, tips } from "./brushSettings";
import { materials, type Tool } from "./materials";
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
  if (
    !Array.isArray(c.custom) ||
    !Array.isArray(c.stars) ||
    new Set(c.stars).size !== c.stars.length ||
    new Set(c.custom.map((p) => p.id)).size !== c.custom.length ||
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
        typeof id === "string" &&
        (Object.hasOwn(materials, id) || c.custom.some((p) => p.id === id)),
    )
  )
    throw Error();
  return c;
}
export function readCollection(): Collection {
  const json = localStorage.getItem(key);
  return json ? validate(JSON.parse(json)) : { stars: [], custom: [] };
}
export function writeCollection(c: Collection) {
  localStorage.setItem(key, JSON.stringify(validate(c)));
}
export function mergeCollection(a: Collection, b: Collection): Collection {
  return {
    stars: [...new Set([...a.stars, ...b.stars])],
    custom: [
      ...a.custom,
      ...b.custom.filter((p) => !a.custom.some((q) => q.id === p.id)),
    ],
  };
}
