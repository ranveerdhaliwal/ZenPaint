import { describe, it, expect } from "vitest";
import {
  initialTool,
  materials,
  media,
  pressureScale,
  type Tool,
} from "./materials";
import { Sheet } from "./sheet";
import { Tip } from "./tip";
import {
  controls,
  dials,
  ranges,
  startTip,
  changeTip,
  tips,
  value,
} from "./brushSettings";
import { pointFromEvent, smoothPoint } from "./input";
import { validTool } from "./presets";

function surface(dark = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 210;
  canvas.height = 120;
  const sheet = new Sheet(canvas, dark, canvas.width, canvas.height);
  sheet.show();
  return { sheet, pixels: () => canvas.toDataURL() };
}
function draw(sheet: Sheet, tool: Tool) {
  sheet.start({ x: 22, y: 60, t: 0, pressure: 0.2 }, tool, 1);
  for (let i = 1; i <= 45; i++)
    sheet.move({
      x: 22 + i * 3.6,
      y: 60 + 30 * Math.sin(i / 7),
      t: i * 12,
      pressure: i / 45,
    });
  return sheet.end();
}
describe("material rasterization", () => {
  it.each(media)("%s produces a reversible stroke", (m) => {
    const { sheet, pixels } = surface(materials[m].dark);
    const before = pixels();
    expect(draw(sheet, initialTool(m))).toBeDefined();
    const after = pixels();
    expect(after !== before).toBe(true);
    sheet.history();
    expect(pixels() === before).toBe(true);
    sheet.history(true);
    expect(pixels() === after).toBe(true);
  });
  it("shows paint on the next frame and retains the same pixels on lift", async () => {
    const { sheet, pixels } = surface();
    const original = pixels(),
      p = { x: 80, y: 50, t: 0, pressure: null };
    sheet.start(p, initialTool("oil"), 1);
    sheet.move({ ...p, x: 140, t: 12 });
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    const live = pixels();
    expect(live !== original).toBe(true);
    sheet.end();
    expect(pixels() === live).toBe(true);
  });
  it("supports ink taps, eraser, dry blend and branching history", () => {
    const { sheet } = surface();
    const tool = initialTool("ink");
    const p = { x: 70, y: 60, pressure: null, t: 0 };
    expect(sheet.history()).toBeUndefined();
    expect(draw(sheet, { ...tool, blend: true })).toBeUndefined();
    sheet.start(p, tool, 1);
    expect(sheet.end()).toBeDefined();
    sheet.start(p, { ...tool, blend: true }, 1);
    sheet.move({ ...p, x: 120, t: 100 });
    expect(sheet.end()).toBeDefined();
    sheet.history();
    expect(sheet.state.redo).toBe(true);
    sheet.start(p, { ...tool, erase: true }, 1);
    sheet.end();
    expect(sheet.state.redo).toBe(false);
  });
  it("retains actual contact pressure including zero at lift", () => {
    const read = (pointerType: string, pressure: number) =>
      pointFromEvent(
        new PointerEvent("pointermove", {
          pointerType,
          pressure,
          clientX: 11,
          clientY: 16,
        }),
        { left: 1, top: 3 },
        2,
      );
    expect(read("pen", 0)).toMatchObject({ x: 20, y: 26, pressure: 0 });
    expect(read("pen", 0.75).pressure).toBe(0.75);
    expect(read("touch", 0.5).pressure).toBeNull();
    expect(read("mouse", 0.5).pressure).toBeNull();
    for (const path of [false, true]) {
      expect(pressureScale(0.2, 100, path)).toBeLessThan(
        pressureScale(0.8, 100, path),
      );
      expect(pressureScale(0.2, 0, path)).toBe(pressureScale(0.8, 0, path));
    }
  });
  it("smooths jitter and flushes the end point", () => {
    const a = { x: 10, y: 50, t: 0, pressure: null },
      b = { ...a, x: 20, t: 5 };
    expect(smoothPoint(a, b, 0, 1)).toEqual(b);
    expect(smoothPoint(a, b, 90, 1).x).toBeLessThan(16);
    const { sheet } = surface();
    const tool = { ...initialTool("gouache"), size: 4, smoothing: 90 };
    sheet.start(a, tool, 1);
    sheet.move(b);
    sheet.end();
    expect(sheet.pixels.data[4 * (50 * 210 + 20)]!).toBeLessThan(243);
  });
});
describe("custom tips", () => {
  const brush = startTip("Round", "#550099");
  it.each(tips)("renders %s independently from the base material", (tip) => {
    const tool = changeTip(brush, tip);
    const { sheet, pixels } = surface();
    const before = pixels();
    expect(draw(sheet, tool)).toBeDefined();
    const stroke = pixels();
    sheet.history();
    expect(pixels() === before).toBe(true);
    draw(sheet, initialTool("gouache"));
    expect(pixels() === stroke).toBe(false);
  });
  it.each(dials)(
    "validates the %s slider and refuses invalid imports",
    (key) => {
      const [, min, max] = ranges[key];
      for (const v of [min, max])
        expect(validTool({ ...brush, [key]: v })).toBe(true);
      for (const v of [min - 1, max + 1, NaN, 1.5])
        expect(validTool({ ...brush, [key]: v })).toBe(false);
    },
  );
  it("spaces stamps consistently even when events are sparse", () => {
    function points(step: number) {
      const tip = new Tip(
        { ...brush, spacing: 50, scatter: 30, variation: 20, taper: 60 },
        20,
        123,
      );
      const p = (x: number) => ({ x, y: 5, radius: 10, pressure: null, t: x });
      const list: number[] = [];
      for (let i = 0; i < 100; i += step)
        tip.stamp(p(i), p(i + step), step, (p) =>
          list.push(p.x, p.y, p.radius),
        );
      return list;
    }
    expect(points(5)).toEqual(points(100));
    expect(points(5)).toHaveLength(33);
  });
  it("rotates, shapes and softens the nib", () => {
    const nib = (patch: Partial<Tool>) =>
      new Tip({ ...brush, ...patch }, 20, 1);
    expect(nib({ tip: "Square" }).coverage(8, 8, 10)).toBeGreaterThan(
      nib({}).coverage(8, 8, 10),
    );
    expect(nib({ squash: 20, angle: 90 }).coverage(0, 7, 10)).toBeGreaterThan(
      nib({ squash: 20 }).coverage(0, 7, 10),
    );
    expect(nib({ softness: 100 }).coverage(8, 0, 10)).toBeLessThan(
      nib({ softness: 0 }).coverage(8, 0, 10),
    );
  });
  it("only exposes controls supported by each engine", () => {
    expect(controls(brush).shape).toContain("angle");
    expect(controls(initialTool("pixel")).main).not.toContain("pressure");
    expect(controls(initialTool("mirror")).stroke).toEqual([]);
    expect(controls(initialTool("twoTone")).stroke).toContain("spacing");
    expect(value(brush, "wetness")).toBe(0);
    expect(value(initialTool("oil"), "wetness")).toBe(80);
  });
});
