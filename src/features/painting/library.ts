import { validTool } from "./presets";
import { type Tool, initialTool } from "./materials";
import { type Region } from "./sheet";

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
  daily?: {
    id: number;
    step: number;
    guided: boolean;
    reference?: boolean;
    day?: number;
  };
};
export type DocumentData = { info: Painting; pixels?: ImageData | "example" };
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
  return {
    width,
    height,
    name: name.trim().slice(0, 80) || "Untitled",
    tool: { ...tool, erase: false, blend: false },
    dark,
    id: crypto.randomUUID(),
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

export class Library {
  constructor(private db: IDBDatabase) {}
  close() {
    this.db.close();
  }
  async list(): Promise<Painting[]> {
    const all: Painting[] = await dbRequest(
      this.db.transaction("gallery").objectStore("gallery").getAll(),
    );
    return all.sort((a, b) => b.updated - a.updated);
  }
  async resume(): Promise<DocumentData> {
    const id = await dbRequest(
      this.db.transaction("session").objectStore("session").get("current"),
    );
    return id ? this.read(id) : example();
  }
  async read(id: string): Promise<DocumentData> {
    const tx = this.db.transaction(["gallery", "tiles"]);
    const [info, keys, tiles] = await Promise.all([
      dbRequest<Painting>(tx.objectStore("gallery").get(id)),
      dbRequest(tx.objectStore("tiles").getAllKeys(range(id))),
      dbRequest<Uint8ClampedArray[]>(tx.objectStore("tiles").getAll(range(id))),
    ]);
    if (
      !info ||
      !sizeOK(info.width, info.height) ||
      keys.length !==
        Math.ceil(info.width / TILE) * Math.ceil(info.height / TILE)
    )
      throw Error("Could not open the saved painting.");
    const { width, height } = info,
      pixels = new ImageData(width, height);
    tiles.forEach((data, k) => {
      const [, x, y] = keys[k] as [string, number, number];
      const w = Math.min(TILE, width - x),
        h = Math.min(TILE, height - y);
      if (data.length !== w * h * 4) throw Error("Incomplete tile");
      for (let j = 0; j < h; j++)
        pixels.data.set(
          data.subarray(j * w * 4, (j + 1) * w * 4),
          ((y + j) * width + x) * 4,
        );
    });
    return { info, pixels };
  }
  select(id: string) {
    const tx = this.db.transaction("session", "readwrite");
    tx.objectStore("session").put(id, "current");
    return done(tx);
  }
  // IDB serializes these transactions in creation order. Every dirty tile
  // and its thumbnail become visible together, even on interrupted saves.
  save(
    info: Painting,
    canvas: HTMLCanvasElement,
    rect?: Region,
    stage = false,
  ) {
    const { width, height, id } = info;
    const preview = document.createElement("canvas");
    const factor = Math.min(1, 352 / Math.max(width, height));
    preview.width = Math.max(1, Math.round(width * factor));
    preview.height = Math.max(1, Math.round(height * factor));
    preview
      .getContext("2d")!
      .drawImage(canvas, 0, 0, preview.width, preview.height);
    const thumb = preview.toDataURL("image/jpeg", 0.86);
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
    const rev = info.revision,
      next = crypto.randomUUID();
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
      info.thumb = thumb;
      if (!stage) {
        gallery.put({ ...info, updated: Date.now(), revision: next });
        tx.objectStore("session").put(id, "current");
      }
      info.revision = next;
    } catch (err) {
      tx.abort();
      throw err;
    }
    return done(tx);
  }
  // Staged tiles are invisible until all restored paintings can be published together.
  publish(copies: Painting[]) {
    const tx = this.db.transaction("gallery", "readwrite");
    for (const p of copies) tx.objectStore("gallery").add(p);
    return done(tx);
  }
  snapshots(): Promise<{ day: number; count: number }[]> {
    return dbRequest(
      this.db.transaction("session").objectStore("session").get("days"),
    ).then((days) => days ?? []);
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
      const days: { day: number; count: number }[] = check.result ?? [];
      if (days.some((d) => d.day >= day)) return;
      store.put(data, "day-" + day);
      for (const old of days.slice(1)) store.delete("day-" + old.day);
      store.put([{ day, count }, ...days.slice(0, 1)], "days");
    };
    return done(tx);
  }
  remove(id: string) {
    const tx = this.db.transaction(["gallery", "tiles"], "readwrite");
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
  const json = JSON.stringify({
    version: 1,
    name,
    width,
    height,
    tool,
    dark,
    daily,
  });
  return new Blob([json, "\n", png], { type: "application/octet-stream" });
}
export async function importFile(file: Blob): Promise<DocumentData> {
  const bytes = new Uint8Array(await file.slice(0, 2048).arrayBuffer());
  const end = bytes.indexOf(10);
  if (end < 0 || file.size > 40 * 1024 * 1024) throw Error();
  const { version, name, width, height, tool, dark, daily } = JSON.parse(
    new TextDecoder().decode(bytes.slice(0, end)),
  );
  const header = new DataView(bytes.buffer, end + 1);
  if (
    version !== 1 ||
    typeof name !== "string" ||
    typeof dark !== "boolean" ||
    !sizeOK(width, height) ||
    !validTool(tool) ||
    (daily !== undefined &&
      (!Number.isInteger(daily.id) ||
        !Number.isInteger(daily.step) ||
        daily.step < 0 ||
        daily.step > 3 ||
        typeof daily.guided !== "boolean" ||
        (daily.reference !== undefined &&
          typeof daily.reference !== "boolean") ||
        (daily.day !== undefined && !Number.isSafeInteger(daily.day)))) ||
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(16) !== width ||
    header.getUint32(20) !== height
  )
    throw Error();
  const image = await createImageBitmap(
    file.slice(end + 1, file.size, "image/png"),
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
      ...(daily ? { daily } : {}),
    },
    pixels: ctx.getImageData(0, 0, width, height),
  };
}
