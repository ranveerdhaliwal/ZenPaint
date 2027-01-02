import { validTool } from "./presets";
import { type Tool, initialTool } from "./materials";
import { type Region } from "./sheet";
import { validEntry, type Entry } from "./journal";
import { maxProject, pack, unpack, type Recording } from "./recording";

export type Painting = {
  id: string;
  name: string;
  width: number;
  height: number;
  dark: boolean;
  tool: Tool;
  updated: number;
  revision: string | 0;
  thumb: string;
  journal?: Entry;
  recorded?: boolean;
  daily?: {
    id: number;
    step: number;
    guided: boolean;
    reference?: boolean;
    day?: number;
  };
};
export type DocumentData = {
  info: Painting;
  pixels?: ImageData | "example";
  recording?: Recording;
};
export const sizeOK = (w: number, h: number) =>
  [w, h].every((n) => Number.isInteger(n) && n >= 1 && n <= 4096) &&
  w * h <= 8388608;
export function fresh(
  width: number,
  height: number,
  name: string,
  tool: Tool,
  dark: boolean,
): Painting {
  if (!sizeOK(width, height)) throw Error("Choose a smaller canvas.");
  const id = crypto.randomUUID();
  return {
    width,
    height,
    name: name.trim().slice(0, 80) || "Untitled",
    tool: { ...tool, erase: false, blend: false },
    dark,
    id,
    journal: { origin: id, colors: [] },
    updated: Date.now(),
    revision: 0,
    thumb: "",
  };
}
export function example(): DocumentData {
  const portrait = window.innerWidth / window.innerHeight < 0.93;
  return {
    info: fresh(
      portrait ? 1080 : 1800,
      portrait ? 1512 : 1080,
      "Evening light",
      initialTool("gouache"),
      false,
    ),
    pixels: "example",
  };
}

const TILE = 256;
function range(id: string) {
  return IDBKeyRange.bound([id, 0, 0], [id, 4096, 4096]);
}
function dbRequest<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error("Save conflict"));
  });
}
export async function openLibrary(name = "zenpaint") {
  const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore("gallery", { keyPath: "id" });
    r.result.createObjectStore("tiles");
    r.result.createObjectStore("session");
  };
  const db = await dbRequest(r);
  db.onversionchange = () => db.close();
  return new Library(db);
}

function validDaily(daily: Painting["daily"]) {
  return (
    daily === undefined ||
    (!!daily &&
      Number.isSafeInteger(daily.id) &&
      Number.isInteger(daily.step) &&
      daily.step >= 0 &&
      daily.step <= 3 &&
      typeof daily.guided === "boolean" &&
      (daily.reference === undefined || typeof daily.reference === "boolean") &&
      (daily.day === undefined || Number.isSafeInteger(daily.day)))
  );
}
function validPainting(info: Painting) {
  return (
    !!info &&
    typeof info.id === "string" &&
    !!info.id &&
    typeof info.name === "string" &&
    typeof info.dark === "boolean" &&
    sizeOK(info.width, info.height) &&
    validTool(info.tool) &&
    Number.isFinite(info.updated) &&
    typeof info.revision === "string" &&
    !!info.revision &&
    typeof info.thumb === "string" &&
    /^data:image\/(jpeg|png);base64,/.test(info.thumb) &&
    (info.journal === undefined || validEntry(info.journal)) &&
    (info.recorded === undefined || typeof info.recorded === "boolean") &&
    validDaily(info.daily)
  );
}
function validRecording(info: Painting, recording?: Recording) {
  if (!recording) return !info.recorded;
  const { lines, base } = recording;
  if (
    !info.recorded ||
    !Array.isArray(lines) ||
    !lines.length ||
    !lines.every((line) => line instanceof Blob && line.size > 0)
  )
    return false;
  if (base === "paper" || base === "example") return true;
  if (!(base instanceof Blob)) return false;
  return base.type === "application/x-rgba"
    ? base.size === info.width * info.height * 4
    : base.type === "image/png" && base.size >= 24;
}
type Snapshot = { day: number; count: number };
function validSnapshots(days: Snapshot[]) {
  return (
    Array.isArray(days) &&
    days.length <= 2 &&
    days.every(
      (entry, i) =>
        entry &&
        Number.isSafeInteger(entry.day) &&
        Number.isSafeInteger(entry.count) &&
        entry.count > 0 &&
        (i === 0 || days[i - 1]!.day > entry.day),
    )
  );
}
function thumbnail(canvas: HTMLCanvasElement, width: number, height: number) {
  const preview = document.createElement("canvas");
  const factor = Math.min(1, 352 / Math.max(width, height));
  preview.width = Math.max(1, Math.round(width * factor));
  preview.height = Math.max(1, Math.round(height * factor));
  preview
    .getContext("2d")!
    .drawImage(canvas, 0, 0, preview.width, preview.height);
  const thumb = preview.toDataURL("image/jpeg", 0.86);
  if (thumb === "data:,") throw Error("Thumbnail encoding failed");
  return thumb;
}
export class Library {
  private pending = new WeakMap<Painting, Painting>();
  constructor(private db: IDBDatabase) {}
  close() {
    this.db.close();
  }
  async listing() {
    const all: Painting[] = await dbRequest(
      this.db.transaction("gallery").objectStore("gallery").getAll(),
    );
    const paintings = all
      .filter(validPainting)
      .sort((a, b) => b.updated - a.updated);
    return { paintings, skipped: all.length - paintings.length };
  }
  async list(): Promise<Painting[]> {
    const { paintings, skipped } = await this.listing();
    if (skipped) throw Error("Incomplete gallery");
    return paintings;
  }
  async resume(): Promise<DocumentData> {
    const id = await dbRequest(
      this.db.transaction("session").objectStore("session").get("current"),
    );
    return id ? this.read(id) : example();
  }
  async read(id: string): Promise<DocumentData> {
    const tx = this.db.transaction(["gallery", "tiles", "session"]);
    const [info, keys, tiles, recording] = await Promise.all([
      dbRequest<Painting>(tx.objectStore("gallery").get(id)),
      dbRequest(tx.objectStore("tiles").getAllKeys(range(id))),
      dbRequest<Uint8ClampedArray[]>(tx.objectStore("tiles").getAll(range(id))),
      dbRequest<Recording | undefined>(
        tx.objectStore("session").get("replay-" + id),
      ),
    ]);
    if (
      !validPainting(info) ||
      info.id !== id ||
      !validRecording(info, recording) ||
      keys.length !==
        Math.ceil(info.width / TILE) * Math.ceil(info.height / TILE)
    )
      throw Error("Could not open the saved painting.");
    const { width, height } = info,
      pixels = new ImageData(width, height);
    tiles.forEach((data, k) => {
      const key = keys[k];
      const rows = Math.ceil(height / TILE);
      const x = Math.floor(k / rows) * TILE,
        y = (k % rows) * TILE;
      if (
        !Array.isArray(key) ||
        key.length !== 3 ||
        key[0] !== id ||
        key[1] !== x ||
        key[2] !== y ||
        !(data instanceof Uint8ClampedArray)
      )
        throw Error("Invalid tile");
      const w = Math.min(TILE, width - x),
        h = Math.min(TILE, height - y);
      if (data.length !== w * h * 4) throw Error("Incomplete tile");
      for (let j = 0; j < h; j++)
        pixels.data.set(
          data.subarray(j * w * 4, (j + 1) * w * 4),
          ((y + j) * width + x) * 4,
        );
    });
    return { info, pixels, ...(recording ? { recording } : {}) };
  }
  select(id: string) {
    const tx = this.db.transaction("session", "readwrite");
    tx.objectStore("session").put(id, "current");
    return done(tx);
  }
  async annotate(p: Painting, journal: Entry) {
    if (!validEntry(journal)) throw Error("Invalid painting details");
    const tx = this.db.transaction("gallery", "readwrite");
    const store = tx.objectStore("gallery"),
      read = store.get(p.id);
    const expected = p.revision;
    const next = { ...p, journal, revision: crypto.randomUUID() };
    read.onsuccess = () => {
      if (!read.result || read.result.revision !== expected) tx.abort();
      else store.put(next);
    };
    await done(tx);
    return next;
  }
  // IDB serializes these transactions in creation order. Every dirty tile
  // and its thumbnail become visible together, even on interrupted saves.
  save(
    info: Painting,
    canvas: HTMLCanvasElement,
    rect?: Region,
    stage = false,
    recording?: Recording,
  ) {
    const { width, height, id } = info;
    const prior = this.pending.get(info) ?? info;
    const metadataOnly = !!prior.thumb && rect?.w === 0 && rect.h === 0;
    const thumb = metadataOnly ? prior.thumb : thumbnail(canvas, width, height);
    const ctx = canvas.getContext("2d")!;
    const region = rect ?? { x: 0, y: 0, w: width, h: height };
    const tx = this.db.transaction(
      ["gallery", "tiles", "session"],
      "readwrite",
    );
    const gallery = tx.objectStore("gallery");
    const check = gallery.get(id);
    // Every save has a unique successor. A pending second stroke in a
    // stale tab must never match a newer revision in a different tab.
    const rev = prior.revision,
      next = crypto.randomUUID();
    const stored: Painting = {
      ...info,
      thumb,
      revision: next,
      updated: Date.now(),
    };
    if (metadataOnly && prior.recorded !== undefined)
      stored.recorded = prior.recorded;
    check.onsuccess = () => {
      if ((check.result?.revision ?? 0) !== rev) tx.abort();
    };
    try {
      for (
        let y = Math.floor(region.y / TILE) * TILE;
        y < region.y + region.h;
        y += TILE
      ) {
        for (
          let x = Math.floor(region.x / TILE) * TILE;
          x < region.x + region.w;
          x += TILE
        ) {
          const data = ctx.getImageData(
            x,
            y,
            Math.min(width - x, TILE),
            Math.min(height - y, TILE),
          ).data;
          tx.objectStore("tiles").put(data, [id, x, y]);
        }
      }
      if (recording && !metadataOnly) {
        stored.recorded = recording.lines.length > 0;
        const store = tx.objectStore("session");
        if (stored.recorded) store.put(recording, "replay-" + id);
        else store.delete("replay-" + id);
      }
      if (!stage) {
        gallery.put(stored);
        tx.objectStore("session").put(id, "current");
      }
    } catch (err) {
      tx.abort();
      throw err;
    }
    this.pending.set(info, stored);
    return done(tx)
      .then(() => {
        info.revision = next;
        info.thumb = thumb;
        info.updated = stored.updated;
        if (stored.recorded !== undefined) info.recorded = stored.recorded;
      })
      .finally(() => {
        if (this.pending.get(info) === stored) this.pending.delete(info);
      });
  }
  // Staged tiles are invisible until all restored paintings can be published together.
  publish(copies: Painting[]) {
    const tx = this.db.transaction("gallery", "readwrite");
    for (const p of copies) tx.objectStore("gallery").add(p);
    return done(tx);
  }
  async snapshots(): Promise<Snapshot[]> {
    const days = await dbRequest(
      this.db.transaction("session").objectStore("session").get("days"),
    );
    if (days === undefined) return [];
    if (!validSnapshots(days)) throw Error("Invalid backup index");
    return days;
  }
  snapshot(day: number): Promise<Blob> {
    return dbRequest(
      this.db
        .transaction("session")
        .objectStore("session")
        .get("day-" + day),
    );
  }
  checkpoint(day: number, count: number, data: Blob) {
    const tx = this.db.transaction("session", "readwrite");
    const store = tx.objectStore("session"),
      check = store.get("days");
    check.onsuccess = () => {
      const days: Snapshot[] = check.result === undefined ? [] : check.result;
      if (!validSnapshots(days)) {
        tx.abort();
        return;
      }
      if (days.some((d) => d.day >= day)) return;
      store.put(data, "day-" + day);
      for (const old of days.slice(1)) store.delete("day-" + old.day);
      store.put([{ day, count }, ...days.slice(0, 1)], "days");
    };
    return done(tx);
  }
  remove(id: string, revision?: Painting["revision"]) {
    const tx = this.db.transaction(
      ["gallery", "tiles", "session"],
      "readwrite",
    );
    tx.objectStore("session").delete("replay-" + id);
    const check = tx.objectStore("gallery").get(id);
    check.onsuccess = () => {
      // A gallery confirmation only covers the version that was displayed.
      // Restore rollback can remove unpublished tiles without a gallery row.
      if (revision !== undefined && check.result?.revision !== revision)
        tx.abort();
    };
    tx.objectStore("tiles").delete(range(id));
    tx.objectStore("gallery").delete(id);
    return done(tx);
  }
}

export type Format = "png" | "jpeg" | "zenpaint";
export async function exportFile(
  canvas: HTMLCanvasElement,
  info: Painting,
  format: Format,
  recording?: Recording,
) {
  const type = format === "jpeg" ? "image/jpeg" : "image/png";
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob?.type === type
          ? resolve(blob)
          : reject(Error("Image encoding failed")),
      type,
      0.95,
    ),
  );
  if (format !== "zenpaint") return png;
  const { name, width, height, tool, dark, daily } = info;
  const { parts, meta } = await pack(width, height, recording);
  const json = JSON.stringify({
    version: parts.length ? 2 : 1,
    ...meta,
    pngSize: png.size,
    journal: info.journal,
    name,
    width,
    height,
    tool,
    dark,
    daily,
  });
  const file = new Blob([json, "\n", png, ...parts], {
    type: "application/octet-stream",
  });
  if (file.size > maxProject) throw Error("Project too large");
  return file;
}
export async function importFile(file: Blob): Promise<DocumentData> {
  const bytes = new Uint8Array(await file.slice(0, 16384).arrayBuffer());
  const end = bytes.indexOf(10);
  if (end < 0 || file.size > maxProject) throw Error();
  const {
    version,
    name,
    width,
    height,
    tool,
    dark,
    daily,
    journal,
    pngSize,
    base,
  } = JSON.parse(new TextDecoder().decode(bytes.slice(0, end)));
  const header = new DataView(bytes.buffer, end + 1);
  if (
    (version !== 1 && version !== 2) ||
    (version === 1 &&
      pngSize !== undefined &&
      pngSize !== file.size - end - 1) ||
    (version === 2 &&
      (!Number.isSafeInteger(pngSize) ||
        pngSize < 24 ||
        end + 1 + pngSize >= file.size)) ||
    (journal !== undefined && !validEntry(journal)) ||
    typeof name !== "string" ||
    typeof dark !== "boolean" ||
    !sizeOK(width, height) ||
    !validTool(tool) ||
    !validDaily(daily) ||
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(16) !== width ||
    header.getUint32(20) !== height
  )
    throw Error();
  const boundary = version === 2 ? end + 1 + pngSize : file.size;
  const recording =
    version === 2
      ? await unpack(file.slice(boundary), base, width, height)
      : undefined;
  const image = await createImageBitmap(
    file.slice(end + 1, boundary, "image/png"),
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.drawImage(image, 0, 0);
  image.close();
  return {
    info: {
      ...fresh(width, height, name, tool, dark),
      ...(journal ? { journal } : {}),
      ...(recording ? { recorded: true } : {}),
      ...(daily ? { daily } : {}),
    },
    pixels: ctx.getImageData(0, 0, width, height),
    ...(recording ? { recording } : {}),
  };
}
