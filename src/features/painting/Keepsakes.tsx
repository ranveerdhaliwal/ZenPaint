import { useEffect, useState, useRef } from "react";
import { Download, Printer, ArrowLeft } from "lucide-react";
import type { Library, Painting } from "./library";
import {
  sizes,
  compose,
  poster,
  printBook,
  original,
  png,
  seal,
  type Size,
} from "./keepsakes";
import { downloadBlob } from "./download";
import s from "./Journal.module.css";
export function Keepsakes({
  db,
  works,
  mode,
  back,
}: {
  db: Library;
  works: Painting[];
  mode: string;
  back: () => void;
}) {
  const [size, resize] = useState<Size>(
    mode === "Comparison" ? "Desktop wallpaper" : "Poster",
  );
  const [captions, label] = useState(false),
    [signature, sign] = useState("");
  const [busy, wait] = useState(false),
    [ready, set] = useState(false),
    [error, fail] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const options = { size, captions, signature, mode };
  useEffect(() => {
    let live = true;
    set(false);
    fail(false);
    compose(db, works, options, true)
      .then((image) => {
        if (!live) return;
        const c = preview.current!;
        c.width = image.width;
        c.height = image.height;
        c.getContext("2d")!.drawImage(image, 0, 0);
        set(true);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [size, signature, mode, captions, db, works]);
  async function run(task: () => Promise<void>) {
    fail(false);
    wait(true);
    try {
      await task();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div data-testid="keepsakes" className={s.stack}>
      <div className={s.row}>
        <button data-testid="keepsake-back" disabled={busy} onClick={back}>
          <ArrowLeft />
          Back
        </button>
        <select
          aria-label="Image size"
          data-testid="keepsake-size"
          disabled={busy}
          value={size}
          onChange={(e) => resize(e.target.value as Size)}
        >
          {Object.entries(sizes).map(([key, [w, h]]) => (
            <option key={key} value={key}>
              {key} · {w} × {h}
            </option>
          ))}
        </select>
      </div>
      <canvas
        data-testid="poster-preview"
        ref={preview}
        className={s.preview}
        aria-label="Keepsake preview"
        hidden={!ready}
      />
      <div className={s.row}>
        <button
          data-testid="keepsake-labels"
          disabled={busy}
          aria-pressed={captions}
          onClick={() => label(!captions)}
        >
          Titles & dates
        </button>
        <label className={s.stamp}>
          Signature stamp
          <input
            data-testid="keepsake-seal"
            maxLength={4}
            placeholder="Initials"
            value={signature}
            disabled={busy}
            onChange={(e) => sign(e.target.value)}
          />
        </label>
      </div>
      <small>
        {works.length === 1 ? "One painting" : works.length + " paintings"} ·
        Private notes stay in your journal. Printing includes the artwork on its
        own page.
      </small>
      {error && (
        <p role="alert" data-testid="keepsake-error">
          Couldn’t prepare these paintings. Reopen the gallery or try a smaller
          selection.
        </p>
      )}
      <div className={s.row}>
        <button
          data-testid="poster-download"
          className={s.primary}
          disabled={!ready || busy}
          onClick={() => run(() => poster(db, works, options))}
        >
          <Download />
          Save PNG
        </button>
        {works.length === 1 && signature.trim() && (
          <button
            data-testid="signed-download"
            disabled={busy || !ready}
            onClick={() =>
              run(async () => {
                const c = await original(db, works[0]!);
                seal(c.getContext("2d")!, signature);
                downloadBlob(await png(c), "ZenPaint-signed.png");
              })
            }
          >
            Signed original
          </button>
        )}
        <button
          data-testid="print-sketchbook"
          disabled={!ready || busy}
          onClick={() => run(() => printBook(db, works, options))}
        >
          <Printer />
          Print sketchbook
        </button>
      </div>
    </div>
  );
}
