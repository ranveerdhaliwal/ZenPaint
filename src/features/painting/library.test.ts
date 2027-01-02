import { expect, it, afterEach, beforeEach } from "vitest";
import { timeline } from "./journal";
import { Recorder, type Recording } from "./recording";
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

it("round trips journal details and rejects competing metadata edits", async () => {
  const p = painting();
  await db.save(p, canvas);
  const journal = {
    origin: p.id,
    day: 123,
    colors: ["#123456"],
    note: "🌊".repeat(300),
    collection: "Seas",
  };
  await db.annotate(p, journal);
  await expect(db.annotate(p, { ...journal, note: "stale" })).rejects.toThrow();
  const { data } = await archive(db);
  await restore(db, data);
  await restore(db, data);
  const all = await db.list();
  expect(all).toHaveLength(3);
  expect(timeline(all)).toHaveLength(1);
  expect(all.every((q) => q.journal?.note === journal.note)).toBe(true);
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
function replayFixture() {
  const recorder = new Recorder(undefined);
  recorder.start(tool, 1, 91);
  recorder.sample({ x: 12, y: 21, t: 4, pressure: 0.6 });
  recorder.finish();
  return recorder.recording!;
}

it("refuses a damaged replay in manual backups and editable exports but keeps images available", async () => {
  const p = { ...painting(), name: "Torn paper" };
  const log = replayFixture();
  const png = await exportFile(canvas, p, "png");
  const damaged: Recording[] = [
    { base: "paper", lines: [new Blob(['{"tool":\n'])] },
    { ...log, lines: [...log.lines, new Blob(["{}\n"])] },
    { ...log, lines: [log.lines[0]!.slice(0, -1)] },
    { ...log, base: png.slice(0, 24, "image/png") },
  ];
  for (const bad of damaged) {
    await db.save(p, canvas, undefined, false, bad);
    const original = await db.read(p.id);
    await expect(archive(db)).rejects.toThrow(/Torn paper/);
    await expect(
      exportFile(canvas, p, "zenpaint", original.recording),
    ).rejects.toThrow();
    expect((await exportFile(canvas, p, "png", original.recording)).size).toBe(
      png.size,
    );
    expect((await db.read(p.id)).info.revision).toBe(p.revision);
  }
});

it("preserves both previous daily backups on a damaged replay and retries after repair", async () => {
  const today = localDay();
  const healthy = { ...painting(), name: "Harbor" };
  const damaged = { ...painting(), name: "Torn paper" };
  const good = replayFixture();
  await db.save(healthy, canvas, undefined, false, good);
  const previous = await archive(db);
  expect(previous.count).toBe(1);
  for (const day of [today - 2, today - 1])
    await db.checkpoint(day, 1, previous.data);
  const days = await db.snapshots();
  const truncated = '{"tool":\n';
  await db.save(damaged, canvas, undefined, false, {
    base: "paper",
    lines: [new Blob([truncated])],
  });
  await expect(dailyBackup(db)).rejects.toThrow(/Torn paper/);
  expect(await db.snapshots()).toEqual(days);
  expect(await db.snapshot(today)).toBeUndefined();
  for (const { day } of days)
    expect(await (await db.snapshot(day)).arrayBuffer()).toEqual(
      await previous.data.arrayBuffer(),
    );
  expect((await db.resume()).info.id).toBe(damaged.id);
  expect(await (await db.read(damaged.id)).recording!.lines[0]!.text()).toBe(
    truncated,
  );
  const readable = await db.read(healthy.id);
  const file = await exportFile(
    canvas,
    readable.info,
    "zenpaint",
    readable.recording,
  );
  expect((await importFile(file)).info.name).toBe("Harbor");
  const targetName = crypto.randomUUID();
  const target = await openLibrary(targetName);
  try {
    await restore(target, await db.snapshot(today - 1));
    expect((await target.list()).map((p) => p.name)).toEqual([
      "Harbor restored",
    ]);
    await db.save(damaged, canvas, undefined, false, good);
    await dailyBackup(db);
    expect(await db.snapshots()).toEqual([{ day: today, count: 2 }, days[0]]);
    await restore(target, await db.snapshot(today));
    const copies = await target.list();
    expect(copies.map((p) => p.name).sort()).toEqual([
      "Harbor restored",
      "Harbor restored",
      "Torn paper restored",
    ]);
    for (const copy of copies) {
      const result = await target.read(copy.id);
      expect(await result.recording!.lines[0]!.text()).toBe(
        await good.lines[0]!.text(),
      );
    }
    expect((await db.read(healthy.id)).info.revision).toBe(healthy.revision);
  } finally {
    target.close();
    indexedDB.deleteDatabase(targetName);
  }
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

it("keeps the last confirmed revision after a rejected save", async () => {
  const p = painting();
  await db.save(p, canvas);
  const stale = (await db.read(p.id)).info;
  const revision = stale.revision;
  await db.save(p, canvas);
  await expect(db.save(stale, canvas)).rejects.toThrow();
  expect(stale.revision).toBe(revision);
});

it("queues rapid edits without acknowledging them before commit", async () => {
  const p = painting();
  const first = db.save(p, canvas);
  p.name = "Later name";
  const second = db.save(p, canvas);
  const pending = p.revision;
  await Promise.all([first, second]);
  const latest = (await db.read(p.id)).info;
  expect(pending).toBe(0);
  expect(latest.name).toBe("Later name");
  expect(latest.revision).toBe(p.revision);
});

async function damage(store: string, write: (store: IDBObjectStore) => void) {
  const r = indexedDB.open(name);
  await new Promise<void>((resolve, reject) => {
    r.onsuccess = () => {
      const tx = r.result.transaction(store, "readwrite");
      write(tx.objectStore(store));
      tx.oncomplete = () => {
        r.result.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
    r.onerror = () => reject(r.error);
  });
}

it("rejects invalid stored tools before they reach rendering or backup", async () => {
  const p = painting();
  const healthy = painting();
  await db.save(healthy, canvas);
  await db.save(p, canvas);
  await damage("gallery", (store) =>
    store.put({ ...p, tool: { ...tool, medium: "unknown" } }),
  );
  await expect(db.read(p.id)).rejects.toThrow();
  await expect(db.list()).rejects.toThrow();
  await expect(archive(db)).rejects.toThrow();
  expect(await db.listing()).toEqual({
    paintings: [expect.objectContaining({ id: healthy.id })],
    skipped: 1,
  });
});

it("keeps a committed thumbnail on metadata-only saves without encoding pixels", async () => {
  const p = painting();
  await db.save(p, canvas);
  const thumb = p.thumb;
  const blank = document.createElement("canvas");
  p.name = "Renamed";
  await db.save(p, blank, { x: 0, y: 0, w: 0, h: 0 });
  expect((await db.read(p.id)).info.thumb === thumb).toBe(true);
});

it("does not silently shift pixels from a misaligned tile", async () => {
  const p = painting();
  await db.save(p, canvas);
  await damage("tiles", (store) => {
    store.delete([p.id, 0, 0]);
    store.put(new Uint8ClampedArray(256 * 100 * 4), [p.id, 1, 0]);
  });
  await expect(db.read(p.id)).rejects.toThrow();
});

it("rejects missing recordings instead of silently losing replay in backups", async () => {
  const p = painting();
  await db.save(p, canvas);
  await damage("gallery", (store) => store.put({ ...p, recorded: true }));
  await expect(archive(db)).rejects.toThrow();
});

it("does not accept a truncated or extended PNG payload with a declared size", async () => {
  const project = await exportFile(canvas, painting(), "zenpaint");
  await expect(importFile(new Blob([project, "extra data"]))).rejects.toThrow();
  await expect(
    importFile(project.slice(0, project.size - 1)),
  ).rejects.toThrow();
});

it("rejects malformed daily backup indexes without replacing snapshots", async () => {
  const day = localDay();
  await damage("session", (store) =>
    store.put([{ day: "corrupt", count: 1 }], "days"),
  );
  await expect(db.snapshots()).rejects.toThrow();
  await expect(db.checkpoint(day, 1, new Blob(["new"]))).rejects.toThrow();
  await expect(db.snapshot(day)).resolves.toBeUndefined();
});

it("preserves current preset definitions when merging a repeat import", () => {
  const changed = { ...brushes.custom[0]!, name: "Imported" };
  expect(mergeCollection(brushes, { stars: [id], custom: [changed] })).toEqual(
    brushes,
  );
});

it("does not delete a painting edited after the gallery loaded", async () => {
  const p = painting();
  await db.save(p, canvas);
  const revision = p.revision;
  p.name = "Later changes";
  await db.save(p, canvas);
  await expect(db.remove(p.id, revision)).rejects.toThrow();
  expect((await db.read(p.id)).info.name).toBe("Later changes");
});

it("does not let a stale collection erase newer custom brushes", () => {
  const stale = readCollection();
  writeCollection({ ...brushes, stars: [id] });
  expect(() => writeCollection({ ...stale, stars: ["oil"] }, stale)).toThrow();
  expect(readCollection().stars).toEqual([id]);
});

it("can export artwork with temporary brushes when stored presets are corrupt", async () => {
  await db.save(painting(), canvas);
  localStorage.setItem("zenpaint.brushes.1", "{bad");
  const { data } = await archive(db, brushes);
  expect(await restore(db, data)).toEqual(brushes);
  expect(localStorage.getItem("zenpaint.brushes.1")).toBe("{bad");
});
