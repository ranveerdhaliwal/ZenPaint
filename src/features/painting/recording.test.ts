import { it, expect } from "vitest";
import { initialTool, media } from "./materials";
import { Sheet } from "./sheet";
import { Recorder, parseLine, replay } from "./recording";
import { surface } from "./keepsakes";
import { fresh, exportFile, importFile, openLibrary } from "./library";
import { archive, restore } from "./backup";

it("can finish replay strokes without retaining undo buffers", () => {
  const canvas = surface(240, 180);
  const sheet = new Sheet(canvas, false, 240, 180);
  sheet.show();
  const before = canvas.toDataURL();
  sheet.start({ x: 41, y: 63, t: 5, pressure: 0.8 }, initialTool("oil"), 1);
  sheet.move({ x: 170, y: 104, t: 19, pressure: 0.5 });
  expect(sheet.end(false)).toBeDefined();
  expect(sheet.state.undo).toBe(false);
  expect(canvas.toDataURL() !== before).toBe(true);
});

it("keeps the exact original behind new marks on legacy raster paintings", async () => {
  const c = surface(128, 72);
  const ctx = c.getContext("2d", { alpha: false, willReadFrequently: true })!;
  ctx.fillStyle = "#45af68";
  ctx.fillRect(0, 0, 128, 72);
  const tool = initialTool("oil");
  const initial = ctx.getImageData(0, 0, 128, 72);
  const sheet = new Sheet(c, false, 128, 72, initial);
  const rec = new Recorder(initial);
  rec.start(tool, 1, sheet.nextSeed);
  const start = rec.sample({ x: 28, y: 32, t: 120, pressure: 0.5 });
  sheet.start(start, tool, 1);
  sheet.move(rec.sample({ x: 100, y: 33, t: 128, pressure: 0.6 }));
  if (sheet.end()) rec.finish();
  const info = fresh(128, 72, "Legacy", tool, false);
  const file = await exportFile(c, info, "zenpaint", rec.recording);
  const loaded = await importFile(file);
  const broken = new Uint8Array(await file.arrayBuffer());
  const end = broken.indexOf(10);
  const { pngSize, base } = JSON.parse(
    new TextDecoder().decode(broken.subarray(0, end)),
  );
  const offset = end + 1 + pngSize;
  broken.fill(0, offset + 24, offset + base);
  await expect(importFile(new Blob([broken]))).rejects.toThrow();
  const screen = surface(1, 1);
  await replay(
    screen,
    loaded.info,
    loaded.recording!,
    async () => {},
    new AbortController().signal,
  );
  expect(screen.toDataURL() === c.toDataURL()).toBe(true);
  await expect(importFile(file.slice(0, file.size - 4))).rejects.toThrow();
});

it("replays all brush families exactly with wet pigment, undo, redo, reload and a gallery round trip", async () => {
  const c = surface(132, 96);
  const info = fresh(c.width, c.height, "Replay", initialTool("ink"), false);
  const sheet = new Sheet(c, false, c.width, c.height);
  sheet.show();
  const rec = new Recorder(undefined);
  for (const [i, medium] of media.entries()) {
    const tool = {
      ...initialTool(medium),
      size: 20,
      color: i % 2 ? "#f05c28" : "#289aef",
      smoothing: i % 2 ? 20 : 0,
    };
    rec.start(tool, 1, sheet.nextSeed);
    for (let j = 0; j < 6; j++) {
      const point = rec.sample({
        x: 10 + 20 * j,
        y: 10 + ((i * 5 + j * 2) % 74),
        t: performance.now(),
        pressure: 0.2 + j * 0.1,
      });
      if (!j) sheet.start(point, tool, 1);
      else sheet.move(point);
    }
    if (sheet.end()) rec.finish();
  }
  const log = rec.recording!;
  expect(log.lines.length).toBeGreaterThan(85);
  const before = log.lines.length;
  sheet.history();
  rec.history(false);
  expect(log.lines.length).toBe(before - 1);
  sheet.history(true);
  rec.history(true);
  const copy = await importFile(await exportFile(c, info, "zenpaint", log));
  const name = crypto.randomUUID(),
    db = await openLibrary(name);
  try {
    await db.save(copy.info, c, undefined, false, copy.recording);
    const { data } = await archive(db);
    await restore(db, data);
    const restored = (await db.list()).find((p) => p.id !== copy.info.id)!;
    const result = await db.read(restored.id);
    expect(result.recording?.lines.length).toBe(before);
    const screen = surface(1, 1);
    await replay(
      screen,
      result.info,
      result.recording!,
      async () => {},
      new AbortController().signal,
    );
    expect(screen.toDataURL() === c.toDataURL()).toBe(true);
  } finally {
    db.close();
    indexedDB.deleteDatabase(name);
  }
});
it("rejects invalid timing or points in an imported painting", () => {
  expect(() =>
    parseLine(
      JSON.stringify({
        points: [{ x: "1" }],
        tool: initialTool("ink"),
        scale: 1,
        seed: 93,
        dry: true,
      }),
    ),
  ).toThrow();
});
