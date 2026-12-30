import { archive, dailyBackup, restore } from "./backup";
import type { Collection } from "./presets";
import { useEffect, useRef, useState } from "react";
import { Copy, Trash2, Pencil, FileUp, Download, Check } from "lucide-react";
import {
  fresh,
  importFile,
  type Library,
  type Painting,
  type DocumentData,
} from "./library";
import { downloadBlob } from "./download";
import s from "./Panels.module.css";
export function Gallery({
  current,
  db,
  open,
  rename,
  merge,
  close,
}: {
  current: Painting;
  db: Library | null;
  open: (doc: DocumentData) => void;
  rename: (name: string) => void;
  merge: (collection: Collection) => void;
  close: () => void;
}) {
  const [all, items] = useState<Painting[]>([]);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [removing, remove] = useState("");
  const [renaming, edit] = useState("");
  const [days, setDays] = useState<{ day: number; count: number }[]>([]);
  const [backups, expand] = useState(false);
  const archiveInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!db || !backups) return;
    let active = true;
    async function refresh() {
      const days = await db!.snapshots();
      if (active) setDays(days);
    }
    refresh()
      .then(() => dailyBackup(db))
      .then(refresh)
      .catch(() => {
        if (active)
          fail("Couldn’t update daily backups. Export a copy to your device.");
      });
    return () => {
      active = false;
    };
  }, [db, backups]);
  function recover(source: Blob | number) {
    if (
      !db ||
      !window.confirm(
        "Add the paintings as new copies and merge brushes and favorites? Your current work will stay in place.",
      )
    )
      return;
    void run(async () => {
      const collection = await restore(
        db,
        typeof source === "number" ? await db.snapshot(source) : source,
      );
      items(await db.list());
      merge(collection);
      expand(false);
    });
  }
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    db?.list()
      .then(items)
      .catch(() => fail("Couldn’t load the gallery."));
  }, [db]);
  async function run(work: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await work();
    } catch {
      fail(
        "Couldn’t complete that action. Check your file and available storage.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className={s.galleryBar}>
        {db ? (
          <button aria-expanded={backups} onClick={() => expand(!backups)}>
            <Download />
            Backups
          </button>
        ) : (
          <small>Browser storage unavailable</small>
        )}
        <button disabled={busy} onClick={() => file.current?.click()}>
          <FileUp />
          Import project
        </button>
        <input
          type="file"
          hidden
          ref={file}
          accept=".zenpaint"
          aria-label="Project file"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (chosen) void run(async () => open(await importFile(chosen)));
          }}
        />
      </div>
      {db && backups && (
        <div className={s.backups}>
          <div className={s.groups}>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { data } = await archive(db);
                  downloadBlob(
                    data,
                    "ZenPaint-" +
                      new Date().toISOString().slice(0, 10) +
                      ".zengallery",
                  );
                })
              }
            >
              <Download />
              Export gallery
            </button>
            <button
              disabled={busy}
              onClick={() => archiveInput.current?.click()}
            >
              <FileUp />
              Restore from file
            </button>
            <input
              hidden
              type="file"
              ref={archiveInput}
              aria-label="Gallery backup file"
              accept=".zengallery"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) recover(f);
              }}
            />
          </div>
          <p>
            Keep an exported copy outside this browser. Clearing site data also
            removes the two latest daily backups.
          </p>
          <div className={s.groups}>
            {days.map(({ day, count }) => (
              <button key={day} disabled={busy} onClick={() => recover(day)}>
                Restore{" "}
                {new Date(day * 86400000).toLocaleDateString(undefined, {
                  timeZone: "UTC",
                  month: "short",
                  day: "numeric",
                })}{" "}
                · {count} {count === 1 ? "painting" : "paintings"}
              </button>
            ))}
          </div>
          {busy && <small>Working on your library…</small>}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={s.gallery}>
        {all.map((p) => (
          <article key={p.id}>
            <button
              className={s.art}
              aria-label={"Open " + p.name}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (p.id === current.id) close();
                  else open(await db!.read(p.id));
                })
              }
            >
              <img src={p.thumb} alt="" />
              <strong>
                {p.name}
                {current.id === p.id && <Check />}
              </strong>
            </button>
            {removing === p.id ? (
              <div className={s.actions}>
                Delete?<button onClick={() => remove("")}>Cancel</button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await db!.remove(p.id);
                      items(await db!.list());
                      remove("");
                    })
                  }
                >
                  Delete
                </button>
              </div>
            ) : renaming === p.id ? (
              <form
                className={s.actions}
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = String(
                    new FormData(e.currentTarget).get("title"),
                  ).trim();
                  if (value) {
                    rename(value);
                    close();
                  }
                }}
              >
                <input
                  autoFocus
                  name="title"
                  maxLength={80}
                  defaultValue={p.name}
                  aria-label="Painting name"
                />
                <button aria-label="Save name">
                  <Check />
                </button>
              </form>
            ) : (
              <div className={s.actions}>
                <small>
                  {p.width} × {p.height}
                </small>
                {p.id === current.id ? (
                  <button
                    aria-label={"Rename " + p.name}
                    title="Rename"
                    onClick={() => edit(p.id)}
                  >
                    <Pencil />
                  </button>
                ) : (
                  <button
                    aria-label={"Delete " + p.name}
                    title="Delete"
                    onClick={() => remove(p.id)}
                  >
                    <Trash2 />
                  </button>
                )}
                <button
                  disabled={busy}
                  aria-label={"Duplicate " + p.name}
                  title="Duplicate"
                  onClick={() =>
                    run(async () => {
                      const doc = await db!.read(p.id);
                      open({
                        ...doc,
                        info: {
                          ...p,
                          ...fresh(
                            p.width,
                            p.height,
                            p.name.slice(0, 74) + " copy",
                            p.tool,
                            p.dark,
                          ),
                        },
                      });
                    })
                  }
                >
                  <Copy />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
