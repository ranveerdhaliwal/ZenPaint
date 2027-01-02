import { exportFile, importFile, type Library, type Painting } from "./library";
import { readCollection, validate, type Collection } from "./presets";
import { localDay } from "./studies";
import { maxProject } from "./recording";

type Index = {
  format: "zenpaint-gallery-1";
  brushes: Collection;
  entries: { size: number; digest: string }[];
};
const maxIndex = 8 * 1024 * 1024;
async function checksum(blob: Blob) {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function raster(p: Painting, pixels: ImageData) {
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas.getContext("2d", { alpha: false })!.putImageData(pixels, 0, 0);
  return canvas;
}
class PaintingBackupError extends Error {}
export function backupMessage(error: unknown, fallback: string) {
  return error instanceof PaintingBackupError ? error.message : fallback;
}
async function archivePainting(db: Library, p: Painting) {
  try {
    const { info, pixels, recording } = await db.read(p.id);
    const canvas = raster(info, pixels as ImageData);
    try {
      return await exportFile(canvas, info, "zenpaint", recording);
    } finally {
      canvas.width = 0;
    }
  } catch (cause) {
    throw new PaintingBackupError(
      "Couldn’t back up “" +
        p.name +
        "”. Previous backups are unchanged. Export other paintings individually or try again.",
      { cause },
    );
  }
}
// Encode one painting at a time. Never hold a gallery of decoded canvases.
export async function archive(db: Library, brushes?: Collection) {
  const list = await db.list();
  if (!list.length) throw Error();
  const index: Index = {
    format: "zenpaint-gallery-1",
    brushes: brushes ? validate(brushes) : readCollection(),
    entries: [],
  };
  const parts: Blob[] = [];
  for (const p of list) {
    const blob = await archivePainting(db, p);
    index.entries.push({ size: blob.size, digest: await checksum(blob) });
    parts.push(blob);
  }
  const json = new TextEncoder().encode(JSON.stringify(index));
  if (json.length > maxIndex) throw Error();
  const digest = await checksum(new Blob([json]));
  const header = new DataView(new ArrayBuffer(4));
  header.setUint32(0, json.length);
  return {
    count: parts.length,
    data: new Blob([header, digest, json, ...parts], {
      type: "application/octet-stream",
    }),
  };
}

export async function restore(db: Library, file: Blob) {
  const n = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0);
  if (n > maxIndex || 68 + n >= file.size) throw Error();
  let offset = 68 + n;
  const json = file.slice(68, offset);
  if ((await checksum(json)) !== (await file.slice(4, 68).text()))
    throw Error();
  const index: Index = JSON.parse(await json.text());
  if (
    index.format !== "zenpaint-gallery-1" ||
    !Array.isArray(index.entries) ||
    !index.entries.length
  )
    throw Error();
  validate(index.brushes);
  const copies: Painting[] = [];
  try {
    for (const { size, digest } of index.entries) {
      if (
        !Number.isSafeInteger(size) ||
        size < 1 ||
        size > maxProject ||
        offset + size > file.size
      )
        throw Error();
      const blob = file.slice(offset, offset + size);
      if ((await checksum(blob)) !== digest) throw Error();
      const { info, pixels, recording } = await importFile(blob);
      info.name = info.name.slice(0, 70) + " restored";
      const canvas = raster(info, pixels as ImageData);
      await db.save(info, canvas, undefined, true, recording);
      copies.push(info);
      canvas.width = 0;
      offset += size;
    }
    if (offset !== file.size) throw Error();
    await db.publish(copies);
  } catch (err) {
    await Promise.allSettled(copies.map((p) => db.remove(p.id)));
    throw err;
  }
  return index.brushes;
}

// Each open library owns its backup schedule. Failed attempts can retry.
const jobs = new WeakMap<Library, { day: number; promise: Promise<void> }>();
export function dailyBackup(db: Library) {
  const day = localDay();
  const job = jobs.get(db);
  if (job?.day === day) return job.promise;
  const promise = (async () => {
    const days = await db.snapshots();
    if (!days.some((d) => d.day >= day)) {
      const { count, data } = await archive(db);
      await db.checkpoint(day, count, data);
    }
  })().catch((error) => {
    jobs.delete(db);
    throw error;
  });
  jobs.set(db, { day, promise });
  return promise;
}
