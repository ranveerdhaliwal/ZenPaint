import { expect, it, afterEach, beforeEach } from "vitest";
import { archive, restore, dailyBackup } from "./backup";
import {
  openLibrary,
  exportFile,
  fresh,
  importFile,
  sizeOK,
  type Library,
} from "./library";
import { initialTool } from "./materials";
import { startTip } from "./brushSettings";
import {
  validate,
  mergeCollection,
  readCollection,
  writeCollection,
} from "./presets";
import {
  localDay,
  archiveDays,
  archiveMonths,
  studyFor,
  firstDay,
  palettes,
  studies,
} from "./studies";

let db: Library, name: string;
const id = "custom-" + crypto.randomUUID();
const tool = {
  ...startTip("Square", "#abb344"),
  preset: id,
  angle: 41,
  scatter: 12,
};
const brushes = { stars: ["oil", id], custom: [{ name: "Marsh", id, tool }] };
const canvas = document.createElement("canvas");
canvas.width = 267;
canvas.height = 100;
const ctx = canvas.getContext("2d", { alpha: false })!;
ctx.fillStyle = "#ccbbaa";
ctx.fillRect(0, 0, 267, 100);
function painting() {
  return {
    ...fresh(267, 100, "Study", tool, false),
    daily: {
      guided: true,
      step: 2,
      id: 16568,
      day: firstDay,
      reference: false,
    },
  };
}
beforeEach(async () => {
  name = crypto.randomUUID();
  db = await openLibrary(name);
  writeCollection(brushes);
});
afterEach(() => {
  db.close();
  indexedDB.deleteDatabase(name);
  localStorage.removeItem("zenpaint.brushes.1");
});
it("handles dimensions, trims names and rejects malformed projects", async () => {
  expect(sizeOK(4096, 2048)).toBe(true);
  for (const n of [0, -1, 4097, 3.2, NaN]) expect(sizeOK(n, 3)).toBe(false);
  expect(() => fresh(4096, 4096, "", tool, false)).toThrow();
  expect(fresh(1, 1, "  ", tool, false).name).toEqual("Untitled");
  for (const file of [
    new Blob(["bad"]),
    new Blob(["{}\n"]),
    await exportFile(canvas, { ...painting(), width: 1 }, "zenpaint"),
  ])
    await expect(importFile(file)).rejects.toThrow();
});
it("imports older project headers without guide or tip data", async () => {
  const old = fresh(267, 100, "Original", initialTool("gouache"), false);
  const doc = await importFile(await exportFile(canvas, old, "zenpaint"));
  expect(doc.info.daily).toBeUndefined();
  expect(doc.info.tool.medium).toBe("gouache");
  expect((await exportFile(canvas, old, "jpeg")).type).toBe("image/jpeg");
});
it("protects a newer revision from a stale tab", async () => {
  const p = painting();
  await db.save(p, canvas);
  const stale = await db.read(p.id);
  p.name = "Changed";
  await db.save(p, canvas, { x: 258, y: 8, w: 4, h: 4 });
  await expect(db.save(stale.info, canvas)).rejects.toThrow();
  expect((await db.resume()).info.name).toBe("Changed");
  await db.remove(p.id);
  await expect(db.read(p.id)).rejects.toThrow();
});
it("preserves original pixels, guide, brush settings and active selection on restore", async () => {
  const p = painting();
  await db.save(p, canvas);
  const { data } = await archive(db);
  expect(await restore(db, data)).toEqual(brushes);
  const list = await db.list();
  expect(list).toHaveLength(2);
  const copy = await db.read(list.find((q) => q.id !== p.id)!.id);
  expect(copy.info.daily).toEqual(p.daily);
  expect(copy.info.tool).toEqual(p.tool);
  expect((copy.pixels as ImageData).data.slice(0, 4)).toEqual(
    new Uint8ClampedArray([204, 187, 170, 255]),
  );
  expect((await db.resume()).info.id).toBe(p.id);
  await db.select(copy.info.id);
  expect((await db.resume()).info.id).toBe(copy.info.id);
});
it("rejects corrupt headers and rolls back partial restores", async () => {
  await expect(archive(db)).rejects.toThrow();
  await db.save(painting(), canvas);
  await db.save(painting(), canvas);
  const { data } = await archive(db);
  for (const i of [0, 10, data.size - 1]) {
    const bytes = new Uint8Array(await data.arrayBuffer());
    bytes[i] = bytes[i]! ^ 255;
    await expect(restore(db, new Blob([bytes]))).rejects.toThrow();
    expect(await db.list()).toHaveLength(2);
  }
});
it("retries failed backups, coalesces duplicate writes and retains two days", async () => {
  await expect(dailyBackup(db)).rejects.toThrow();
  await db.save(painting(), canvas);
  await Promise.all([dailyBackup(db), dailyBackup(db)]);
  const day = localDay(),
    blob = await db.snapshot(day);
  expect(blob.size).toBeGreaterThan(0);
  await db.checkpoint(day, 12, blob);
  expect(await db.snapshots()).toEqual([{ day, count: 1 }]);
  await db.checkpoint(day + 1, 1, blob);
  await db.checkpoint(day + 2, 1, blob);
  expect(await db.snapshot(day)).toBeUndefined();
  expect(await db.snapshots()).toHaveLength(2);
});
it("merges presets without duplicating identities and rejects broken references", () => {
  expect(readCollection()).toEqual(brushes);
  expect(mergeCollection(brushes, brushes)).toEqual(brushes);
  expect(() => validate({ ...brushes, stars: ["bogus"] })).toThrow();
  expect(() =>
    validate({ ...brushes, custom: [...brushes.custom, ...brushes.custom] }),
  ).toThrow();
  expect(() =>
    validate({
      ...brushes,
      custom: [{ name: "Brush", id, tool: initialTool("oil") }],
    }),
  ).toThrow();
});
it("covers every day across month, year and leap-day boundaries", () => {
  const today = localDay(new Date(2028, 2, 5, 23, 59));
  const days = archiveMonths(today).flatMap((m) => archiveDays(m, today));
  expect(days).toEqual(
    Array.from({ length: today - firstDay + 1 }, (_, i) => today - i),
  );
  expect(studyFor(firstDay).id).toBe(24645);
  expect(studyFor(firstDay + 13).id).toBe(16568);
  expect(new Set(days.map((day) => studyFor(day))).size).toBe(studies.length);
  expect(palettes.every((p) => p.colors.length === 8)).toBe(true);
});

it("preserves unreadable saved brushes until the user recovers them", () => {
  const key = "zenpaint.brushes.1";
  localStorage.setItem(key, "{bad");
  expect(() => readCollection()).toThrow();
  expect(() => writeCollection({ stars: [], custom: [] })).toThrow();
  expect(localStorage.getItem(key)).toBe("{bad");
});

it("preserves current preset definitions when merging a repeat import", () => {
  const changed = { ...brushes.custom[0]!, name: "Imported" };
  expect(mergeCollection(brushes, { stars: [id], custom: [changed] })).toEqual(
    brushes,
  );
});
