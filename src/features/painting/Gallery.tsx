import { archive, backupMessage, dailyBackup, restore } from "./backup";
import type { Collection } from "./presets";
import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Trash2,
  Pencil,
  FileUp,
  Download,
  Check,
  NotebookPen,
  Palette,
} from "lucide-react";
import { Journal } from "./Journal";
import j from "./Journal.module.css";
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
  startPage,
  collection,
  db,
  open,
  rename,
  merge,
  close,
}: {
  current: Painting;
  startPage: string | null;
  collection: Collection;
  db: Library | null;
  open: (doc: DocumentData) => void;
  rename: (name: string) => void;
  merge: (collection: Collection) => void;
  close: () => void;
}) {
  const [all, items] = useState<Painting[]>([]);
  const [skipped, setSkipped] = useState(0);
  function listed(result: Awaited<ReturnType<Library["listing"]>>) {
    items(result.paintings);
    setSkipped(result.skipped);
  }
  const [journal, showJournal] = useState<string | null>(startPage);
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
      .catch((error) => {
        if (active)
          fail(
            backupMessage(
              error,
              "Couldn’t update daily backups. Export a copy to your device.",
            ),
          );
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
      merge(collection);
      listed(await db.listing());
      expand(false);
    });
  }
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    db?.listing()
      .then(listed)
      .catch(() => fail("Couldn’t load the gallery."));
  }, [db]);
  async function run(work: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await work();
    } catch (error) {
      fail(
        backupMessage(
          error,
          "Couldn’t complete that action. Check your file and available storage.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  function activate(p: Painting) {
    void run(async () => {
      if (p.id === current.id) close();
      else open(await db!.read(p.id));
    });
  }
  if (journal !== null && db)
    return (
      <>
        {error && (
          <p data-testid="gallery-error" role="alert">
            {error}
          </p>
        )}
        <Journal
          all={all}
          db={db}
          initial={journal}
          open={open}
          activate={activate}
          back={() => showJournal(null)}
          saved={(p) => {
            items(all.map((a) => (a.id === p.id ? p : a)));
            const prior = all.find((a) => a.id === p.id);
            // A newer thumbnail in Gallery does not update the pixels behind the dialog.
            if (p.id === current.id && prior?.revision === current.revision) {
              current.revision = p.revision;
              if (p.journal) current.journal = p.journal;
            }
          }}
        />
      </>
    );
  return (
    <>
      <div data-testid="gallery" className={s.galleryBar}>
        {db && (
          <div className={j.nav} data-testid="gallery-journal">
            <button
              data-testid="gallery-year"
              disabled={busy}
              onClick={() => showJournal("")}
            >
              <Palette />
              Year in Color
            </button>
          </div>
        )}
        {db ? (
          <button
            data-testid="gallery-expand"
            aria-label="Backups"
            title="Backups"
            aria-expanded={backups}
            onClick={() => expand(!backups)}
          >
            <Download />
            <span>Backups</span>
          </button>
        ) : (
          <small>Browser storage unavailable</small>
        )}
        <button
          data-testid="gallery-import-project"
          aria-label="Import project"
          title="Import project"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <FileUp />
          <span>Import project</span>
        </button>
        <input
          data-testid="gallery-project-file"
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
          <p id="backup-privacy" data-testid="backup-privacy">
            Gallery backups include private notes, recorded strokes and starting
            images, even for paintings hidden from the journal. They also
            include brushes and favorites. Share PNG or JPEG images to show
            finished work only.
          </p>
          <div className={s.groups}>
            <button
              data-testid="gallery-backup"
              aria-describedby="backup-privacy"
              disabled={busy || skipped > 0}
              onClick={() =>
                run(async () => {
                  const { data } = await archive(db, collection);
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
              data-testid="gallery-restore-from-file"
              disabled={busy}
              onClick={() => archiveInput.current?.click()}
            >
              <FileUp />
              Restore from file
            </button>
            <input
              data-testid="gallery-gallery-backup-file"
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
              <button
                data-testid="gallery-recover"
                key={day}
                disabled={busy}
                onClick={() => recover(day)}
              >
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
          {busy && (
            <small data-testid="gallery-progress">
              Working on your library…
            </small>
          )}
        </div>
      )}
      {error && (
        <p data-testid="gallery-error" role="alert">
          {error}
        </p>
      )}
      {skipped > 0 && (
        <p role="alert" data-testid="gallery-incomplete">
          Some paintings couldn’t be read. Their originals are unchanged. Export
          readable paintings individually or restore a backup.
        </p>
      )}
      <div className={s.gallery}>
        {all.map((p) => (
          <article key={p.id} data-testid="gallery-item">
            <button
              data-testid="gallery-open"
              className={s.art}
              aria-label={"Open " + p.name}
              disabled={busy}
              onClick={() => activate(p)}
            >
              <img src={p.thumb} alt="" />
              <strong>
                {p.name}
                {current.id === p.id && <Check />}
              </strong>
            </button>
            {removing === p.id ? (
              <div className={s.actions}>
                Delete?
                <button
                  data-testid="gallery-cancel-delete"
                  onClick={() => remove("")}
                >
                  Cancel
                </button>
                <button
                  data-testid="gallery-confirm-delete"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await db!.remove(p.id, p.revision);
                      listed(await db!.listing());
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
                  data-testid="gallery-title"
                  autoFocus
                  name="title"
                  maxLength={80}
                  defaultValue={p.name}
                  aria-label="Painting name"
                />
                <button data-testid="gallery-save-name" aria-label="Save name">
                  <Check />
                </button>
              </form>
            ) : (
              <div className={s.actions}>
                <small>
                  {p.width} × {p.height}
                </small>
                <button
                  aria-label={"Details for " + p.name}
                  data-testid="gallery-details"
                  disabled={busy}
                  onClick={() => showJournal(p.id)}
                >
                  <NotebookPen />
                </button>
                {p.id === current.id ? (
                  <button
                    data-testid="gallery-edit"
                    aria-label={"Rename " + p.name}
                    title="Rename"
                    onClick={() => edit(p.id)}
                  >
                    <Pencil />
                  </button>
                ) : (
                  <button
                    data-testid="gallery-delete"
                    aria-label={"Delete " + p.name}
                    title="Delete"
                    onClick={() => remove(p.id)}
                  >
                    <Trash2 />
                  </button>
                )}
                <button
                  data-testid="gallery-duplicate"
                  disabled={busy}
                  aria-label={"Duplicate " + p.name}
                  title="Duplicate"
                  onClick={() =>
                    run(async () => {
                      const doc = await db!.read(p.id);
                      const source = doc.info;
                      open({
                        ...doc,
                        info: {
                          ...source,
                          ...fresh(
                            source.width,
                            source.height,
                            source.name.slice(0, 74) + " copy",
                            source.tool,
                            source.dark,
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
