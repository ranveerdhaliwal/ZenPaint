import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, ArrowLeftRight, ChevronLeft, Download } from "lucide-react";
import { materials, type Tool } from "./materials";
import {
  fresh,
  sizeOK,
  type Painting,
  type DocumentData,
  type Format,
} from "./library";
import s from "./Panels.module.css";

export function Panel({
  title,
  large = false,
  back,
  close,
  children,
}: {
  title: string;
  large?: boolean;
  back?: () => void;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  function requestClose() {
    if (ref.current?.querySelector('form[aria-busy="true"]')) return;
    if (
      ref.current?.querySelector("form[data-unsaved]") &&
      !window.confirm("Discard unsaved changes?")
    )
      return;
    close();
  }
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      data-testid="panel"
      ref={ref}
      className={large ? s.large : s.modal}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const box = ref.current!.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            requestClose();
        }
      }}
    >
      <div className={s.inner}>
        <div className={s.heading}>
          {back && (
            <button
              data-testid="panel-back-to-brushes"
              aria-label="Back to brushes"
              onClick={back}
            >
              <ChevronLeft />
            </button>
          )}
          <h2>{title}</h2>
          <button
            data-testid="panel-close"
            aria-label="Close"
            onClick={requestClose}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
type Start = (doc: DocumentData) => void;
export function NewSheet({
  info,
  tool,
  start,
}: {
  info: Painting;
  tool: Tool;
  start: Start;
}) {
  const [width, w] = useState(String(info.width)),
    [height, h] = useState(String(info.height)),
    [name, title] = useState("");
  const [dark, night] = useState(materials[tool.medium].dark);
  const size = sizeOK(+width, +height);
  const presets = [
    ["Square", 1600, 1600],
    ["Portrait", 1080, 1512],
    ["Landscape", 1800, 1080],
    ["Wide", 1920, 1080],
  ] as const;
  return (
    <form
      data-testid="new-sheet"
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (size) start({ info: fresh(+width, +height, name, tool, dark) });
      }}
    >
      <label>
        Painting name
        <input
          data-testid="new-sheet-name"
          placeholder="Untitled"
          maxLength={80}
          value={name}
          onChange={(e) => title(e.target.value)}
        />
      </label>
      <div className={s.presets}>
        {presets.map(([label, x, y]) => (
          <button
            data-testid="new-sheet-button"
            type="button"
            key={label}
            aria-pressed={+width === x && +height === y}
            onClick={() => {
              w(String(x));
              h(String(y));
            }}
          >
            <i
              style={{
                aspectRatio: x + "/" + y,
                height: x > y ? (29 * y) / x : 29,
              }}
            />
            {label}
          </button>
        ))}
      </div>
      <div className={s.fields}>
        <label>
          Width (px)
          <input
            data-testid="new-sheet-width"
            type="number"
            min={1}
            max={4096}
            required
            value={width}
            onChange={(e) => w(e.target.value)}
          />
        </label>
        <button
          data-testid="new-sheet-swap-dimensions"
          type="button"
          aria-label="Swap dimensions"
          onClick={() => {
            h(width);
            w(height);
          }}
        >
          <ArrowLeftRight />
        </button>
        <label>
          Height (px)
          <input
            data-testid="new-sheet-height"
            type="number"
            min={1}
            max={4096}
            required
            value={height}
            onChange={(e) => h(e.target.value)}
          />
        </label>
      </div>
      {!size && (
        <p role="alert" data-testid="new-sheet-error">
          Use whole numbers from 1 to 4096, up to 8,388,608 pixels total.
        </p>
      )}
      <div className={s.groups}>
        {[false, true].map((d) => (
          <button
            data-testid="new-sheet-night"
            key={String(d)}
            type="button"
            aria-pressed={dark === d}
            onClick={() => night(d)}
          >
            <i style={{ background: d ? "#24272c" : "#fffdf5" }} />
            {d ? "Charcoal" : "Ivory"}
          </button>
        ))}
      </div>
      <button
        data-testid="new-sheet-create-canvas"
        className={s.primary}
        disabled={!size}
      >
        Create canvas
      </button>
    </form>
  );
}
export function ExportPanel({
  info,
  save,
}: {
  info: Painting;
  save: (format: Format) => Promise<void>;
}) {
  const [error, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const options = [
    ["png", "PNG", "Full quality"],
    ["jpeg", "JPEG", "Smaller file"],
    ["zenpaint", "ZenPaint project", "Reopen with brush and paper settings"],
  ] as const;
  return (
    <div data-testid="export-panel" className={s.export}>
      <p>
        {info.name} · {info.width} × {info.height} px
      </p>
      <p id="project-privacy" data-testid="project-privacy">
        Projects include private notes, recorded strokes and the starting image,
        even marks you painted over. Share a PNG or JPEG for the finished image
        only.
      </p>
      {options.map(([format, label, description]) => (
        <button
          data-testid="export-panel-button"
          key={format}
          disabled={busy}
          aria-label={"Export " + label}
          aria-describedby={
            format === "zenpaint" ? "project-privacy" : undefined
          }
          onClick={async () => {
            fail(false);
            setBusy(true);
            try {
              await save(format);
            } catch {
              fail(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            {label}
            <small>{description}</small>
          </div>
          <Download />
        </button>
      ))}
      {error && (
        <p role="alert" data-testid="export-error">
          Export failed. Try another format.
        </p>
      )}
    </div>
  );
}
