import { ToolButton } from "./ToolButton";
import {
  useEffect,
  useState,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointer,
} from "react";
import {
  Undo2,
  Redo2,
  Download,
  FilePlus2,
  Brush,
  Eraser,
  Maximize,
  Minimize,
  Droplets,
  Sun,
  BookOpen,
  PenTool,
  PenLine,
  Images,
} from "lucide-react";
import {
  materials,
  media,
  initialTool,
  clamp,
  type Medium,
  type Tool,
} from "./materials";
import { pointFromEvent } from "./input";
import { Sheet, type Region } from "./sheet";
import {
  openLibrary,
  example,
  exportFile,
  fresh,
  type Format,
  type DocumentData,
  type Painting,
  type Library,
} from "./library";
import { NewSheet, Panel, ExportPanel } from "./Panels";
import { useDailyBackup } from "./useDailyBackup";
import { Gallery } from "./Gallery";
import { downloadBlob } from "./download";
import {
  readCollection,
  saveBrushes,
  mergeCollection,
  type Collection,
  type Preset,
} from "./presets";
import { Daily, Guide, Reference, Swatches, Palettes } from "./Daily";
import { studies, localDay } from "./studies";
import { painted, pigments } from "./journal";
import { Recorder } from "./recording";
import { Favorites, BrushPicker, BrushSwitch } from "./BrushPicker";
import s from "./Studio.module.css";

type Mode =
  | "daily"
  | "palettes"
  | "reference"
  | "gallery"
  | "brushes"
  | "new"
  | "export"
  | null;
type Session = {
  db: Library | null;
  doc: DocumentData;
  failedLoad?: boolean;
  generation?: number;
};
async function startup(): Promise<Session> {
  let db: Library | null = null;
  try {
    db = await openLibrary();
    return { db, doc: await db.resume() };
  } catch {
    return { db, doc: example(), failedLoad: true };
  }
}
function useBrushShelf() {
  const [initialCollection] = useState<Collection | null>(() => {
    try {
      return readCollection();
    } catch {
      return null;
    }
  });
  const [collection, setCollection] = useState<Collection>(
    initialCollection ?? { stars: [], custom: [] },
  );
  const [warning, warn] = useState(
    initialCollection
      ? ""
      : "Saved brushes could not be read. Using a temporary palette.",
  );
  function update(c: Collection) {
    setCollection(c);
    if (!initialCollection) {
      warn(
        "Brush changes are temporary. Check browser storage and reopen the studio.",
      );
      return;
    }
    void saveBrushes(c, collection).catch(() => {
      warn(
        "Brush changes are temporary. Export your gallery before reopening to check for changes in another tab.",
      );
    });
  }
  return { collection, update, warning, warn, available: !!initialCollection };
}
export function Studio() {
  const shelf = useBrushShelf();
  const [session, set] = useState<Session>();
  useEffect(() => {
    let active = true;
    let library: Library | null = null;
    startup().then((value) => {
      if (active) {
        library = value.db;
        set(value);
      } else value.db?.close();
    });
    return () => {
      active = false;
      library?.close();
    };
  }, []);
  if (!session)
    return <main data-testid="studio" className={s.studio} aria-busy="true" />;
  return (
    <Workspace
      shelf={shelf}
      key={session.generation ?? 0}
      {...session}
      open={(doc) =>
        set({ db: session.db, doc, generation: (session.generation ?? 0) + 1 })
      }
    />
  );
}

function Workspace({
  shelf,
  db,
  doc,
  failedLoad,
  open,
}: {
  db: Library | null;
  doc: DocumentData;
  failedLoad?: boolean;
  open: (doc: DocumentData) => void;
  shelf: ReturnType<typeof useBrushShelf>;
}) {
  const { info } = doc,
    { width, height } = info;
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const current = useRef<Sheet | null>(null);
  const pointer = useRef<number | null>(null);
  const started = useRef(0);
  const drawing = useRef(info.tool);
  const [recorder] = useState(() => new Recorder(doc.pixels, doc.recording));
  const [tool, setTool] = useState<Tool>(info.tool);
  const latest = useRef(tool);
  latest.current = tool;
  const settings = useRef<Partial<Record<Medium, Tool>>>({});
  const { medium } = tool,
    material = materials[medium];
  const Pen =
    medium === "scratch" ? PenLine : medium === "ink" ? PenTool : Brush;
  const [history, setHistory] = useState({ undo: false, redo: false });
  const [focus, setFocus] = useState(false);
  const [mode, panel] = useState<Mode>(null);
  const [page, visit] = useState<string | null>(null);
  const [status, state] = useState<"saving" | "saved" | "error">("saving");
  const { collection, update, warning, warn, available } = shelf;
  const [daily, setDaily] = useState(info.daily);
  const { step = 0, guided = false, reference = true } = daily ?? {};
  const study = studies.find((s) => s.id === info.daily?.id);
  useDailyBackup(failedLoad || !available ? null : db, doc, warn);
  function saveSettings() {
    persist({ x: 0, y: 0, w: 0, h: 0 });
  }
  const serial = useRef(0);
  const failed = useRef(!!failedLoad);
  const copying = useRef<Painting | null>(null);
  function persist(region?: Region) {
    if (!db || failed.current) {
      state("error");
      return;
    }
    const token = ++serial.current;
    const target = copying.current ?? info;
    state("saving");
    function failure() {
      if (target !== (copying.current ?? info)) return;
      copying.current = null;
      failed.current = true;
      state("error");
    }
    try {
      info.tool = latest.current;
      if (target !== info) {
        target.tool = info.tool;
        if (info.daily) target.daily = info.daily;
        target.journal = {
          ...info.journal,
          origin: target.id,
          colors: info.journal?.colors ?? [],
        };
      }
      db.save(target, canvas.current!, region, false, recorder.recording).then(
        () => {
          if (token === serial.current && copying.current === target) {
            Object.assign(info, target);
            copying.current = null;
          }
          if (token === serial.current && !failed.current) state("saved");
        },
        failure,
      );
    } catch {
      failure();
    }
  }
  useLayoutEffect(() => {
    if (!current.current) {
      const sheet = (current.current = new Sheet(
        canvas.current!,
        info.dark,
        width,
        height,
        doc.pixels,
      ));
      sheet.show();
      if (failedLoad) state("error");
      else if (info.revision === 0) persist();
      else
        db!.select(info.id).then(
          () => {
            if (serial.current === 0) state("saved");
          },
          () => state("error"),
        );
    }
    const observer = new ResizeObserver(() => {
      finish();
      cursor.current!.hidden = true;
    });
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  function change(values: Partial<Tool>) {
    setTool((old) => ({ ...old, ...values }));
  }
  const navigation = useRef(0);
  const request = navigation.current;
  function close() {
    navigation.current++;
    const dialog = root.current?.querySelector("dialog[open]");
    if (!dialog || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      panel(null);
      return;
    }
    if (dialog.hasAttribute("data-closing")) return;
    dialog.setAttribute("data-closing", "");
    dialog.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateY(8px) scale(.975)" },
      ],
      { duration: 145, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => panel(null);
  }
  function choose(m: Medium, preset?: Preset) {
    finish();
    if (!tool.preset) settings.current[medium] = tool;
    const base = preset?.tool ?? settings.current[m] ?? initialTool(m);
    setTool({
      ...base,
      ...(tool.swatches ? { swatches: tool.swatches } : {}),
      palette: tool.palette ?? "",
      color: tool.palette ? tool.color : base.color,
      erase: false,
      blend: false,
    });
    close();
  }
  const brushOptions = { tool, choose, collection, update };
  function progress(next: number, visible = true, showReference = reference) {
    if (!daily) return;
    info.daily = {
      ...daily,
      step: next,
      guided: visible,
      reference: showReference,
    };
    setDaily(info.daily);
    saveSettings();
  }
  const lastSelection = useRef(tool);
  useLayoutEffect(() => {
    const old = lastSelection.current;
    lastSelection.current = tool;
    if (
      old.medium !== tool.medium ||
      old.palette !== tool.palette ||
      old.preset !== tool.preset
    )
      saveSettings();
  }, [tool]);
  const originalJournal = useRef(info.journal);
  function saveMarks(region: Region) {
    const sheet = current.current!;
    const original = originalJournal.current;
    if (!recorder.recording?.lines.length && original) {
      // A legacy image can already have a journal before its first recorded stroke.
      const entry = {
        ...info.journal,
        origin: original.origin,
        colors: original.colors,
      };
      if (original.featured) entry.featured = original.featured;
      else delete entry.featured;
      info.journal = entry;
    } else {
      info.journal = painted(
        info,
        recorder.recording?.lines.length
          ? pigments(sheet.pixels, sheet.paper)
          : [],
        drawing.current.medium,
        started.current,
      );
    }
    persist(region);
  }
  function finish() {
    if (pointer.current === null) return;
    pointer.current = null;
    const region = current.current!.end();
    setHistory(current.current!.state);
    if (region) {
      recorder.finish();
      saveMarks(region);
    }
  }
  function action(name: "undo" | "redo") {
    finish();
    const sheet = current.current!;
    const region = sheet.history(name === "redo");
    setHistory(sheet.state);
    if (region) {
      recorder.history(name === "redo");
      saveMarks(region);
    }
  }
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (status !== "saved" || pointer.current !== null) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function keys(e: KeyboardEvent) {
      if (
        mode ||
        (e.target instanceof HTMLInputElement && e.target.type !== "range")
      )
        return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === "z" || key === "y") {
          e.preventDefault();
          action(key === "y" || e.shiftKey ? "redo" : "undo");
        }
        if (key === "s") {
          e.preventDefault();
          finish();
          panel("export");
        }
        return;
      }
      if (key === "escape") setFocus(false);
      if (["e", "b", "m"].includes(key))
        change({ erase: key === "e", blend: key === "m" });
      if (key === "[" || key === "]")
        change({ size: clamp(tool.size + (key === "[" ? -3 : 3), 1, 100) });
      if (key === "," || key === ".")
        choose(
          media[
            (media.indexOf(medium) + media.length + (key === "," ? -1 : 1)) %
              media.length
          ]!,
        );
    }
    window.addEventListener("beforeunload", unload);
    window.addEventListener("keydown", keys);
    window.addEventListener("blur", finish);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("blur", finish);
      window.removeEventListener("beforeunload", unload);
    };
  });
  function draw(e: ReactPointer<HTMLCanvasElement>, start = false) {
    if (mode) return;
    const node = e.currentTarget;
    if (pointer.current !== null && e.pointerId !== pointer.current) return;
    const rect = node.getBoundingClientRect(),
      scale = width / rect.width;
    const ring = cursor.current!;
    ring.hidden = e.pointerType === "touch";
    ring.style.transform =
      "translate(" +
      (e.clientX - rect.left) +
      "px," +
      (e.clientY - rect.top) +
      "px) translate(-50%,-50%)";
    if (start) {
      if (e.button !== 0 || pointer.current !== null) return;
      pointer.current = e.pointerId;
      started.current = localDay();
      drawing.current = tool;
      if (!recorder.recording?.lines.length)
        originalJournal.current = info.journal;
      recorder.start(tool, scale, current.current!.nextSeed);
      node.setPointerCapture(e.pointerId);
    }
    if (pointer.current !== e.pointerId) return;
    const samples =
      !start && e.type === "pointermove"
        ? e.nativeEvent.getCoalescedEvents?.()
        : undefined;
    for (const sample of samples?.length ? samples : [e.nativeEvent]) {
      const pt = recorder.sample(pointFromEvent(sample, rect, scale));
      if (start) current.current!.start(pt, tool, scale);
      else current.current!.move(pt);
    }
  }

  function show(next: Mode) {
    finish();
    visit(null);
    panel(next);
  }
  function leave(next: DocumentData) {
    if (!root.current || request !== navigation.current || status === "saving")
      return;
    if (
      status === "error" &&
      !window.confirm(
        "This painting hasn’t been saved. Leave it and lose unsaved work?",
      )
    )
      return;
    navigation.current++;
    open(next);
  }
  async function download(format: Format) {
    const blob = await exportFile(
      canvas.current!,
      { ...info, tool },
      format,
      recorder.recording,
    );
    downloadBlob(
      blob,
      info.name.replace(/[^\p{L}\p{N} _-]/gu, "_") + "." + format,
    );
    close();
  }
  return (
    <main
      data-testid="workspace"
      ref={root}
      data-save={status}
      className={s.studio + " " + (focus ? s.focus : "")}
    >
      <header>
        <div className={s.brand}>
          <img src="/mark.svg" alt="" />
          <span>ZenPaint</span>
          <ToolButton
            aria-label="Daily painting"
            hint="Pick a study or explore the archive."
            disabled={status === "saving"}
            onClick={() => show("daily")}
          >
            <Sun />
            <span>Daily</span>
          </ToolButton>
        </div>
        <div className={s.brushes}>
          <BrushSwitch
            medium={medium}
            preset={collection.custom.find((p) => p.id === tool.preset)}
            choose={choose}
            open={() => show("brushes")}
          />
          <Favorites {...brushOptions} open={() => show("brushes")} />
        </div>
        <div className={s.file}>
          {study && !guided && (
            <ToolButton aria-label="Show guide" onClick={() => progress(step)}>
              <BookOpen />
            </ToolButton>
          )}
          <ToolButton
            aria-label="Gallery"
            disabled={status === "saving"}
            onClick={() => show("gallery")}
          >
            <Images />
            <span>Gallery</span>
          </ToolButton>
          <ToolButton
            aria-label="New sheet"
            disabled={status === "saving"}
            onClick={() => show("new")}
          >
            <FilePlus2 />
            <span>New</span>
          </ToolButton>
          <ToolButton aria-label="Export" onClick={() => show("export")}>
            <Download />
            <span>Export</span>
          </ToolButton>
        </div>
      </header>
      <div className={s.workspace}>
        {study && guided && !focus && (
          <Guide
            study={study}
            step={step}
            change={progress}
            reference={reference}
            toggle={() => progress(step, true, !reference)}
            hide={() => progress(step, false)}
            expand={() => show("reference")}
          />
        )}
        <section className={s.table} aria-label="Painting workspace">
          <div
            className={s.paper}
            style={{
              aspectRatio: width + "/" + height,
              width: "min(100cqw, " + (width / height) * 100 + "cqh)",
            }}
          >
            <canvas
              data-testid="painting-canvas"
              ref={canvas}
              aria-label={material.name + " painting"}
              width={width}
              height={height}
              onPointerDown={(e) => draw(e, true)}
              onPointerMove={(e) => draw(e)}
              onPointerUp={(e) => {
                if (pointer.current === e.pointerId) {
                  draw(e);
                  finish();
                }
              }}
              onPointerCancel={(e) => {
                if (pointer.current === e.pointerId) finish();
              }}
              onLostPointerCapture={(e) => {
                if (pointer.current === e.pointerId) finish();
              }}
              onPointerLeave={() => {
                cursor.current!.hidden = true;
              }}
            />
            <span
              className={s.cursor}
              hidden
              ref={cursor}
              style={{
                width: tool.size,
                height: tool.size,
                backgroundColor:
                  tool.erase || tool.blend ? "transparent" : tool.color + "38",
              }}
            />
          </div>
        </section>
      </div>
      <footer>
        <div className={s.dock} role="toolbar" aria-label="Painting tools">
          <div className={s.pair}>
            <ToolButton
              shortcut="Ctrl Z"
              aria-label="Undo"
              disabled={!history.undo}
              onClick={() => action("undo")}
            >
              <Undo2 />
            </ToolButton>
            <ToolButton
              shortcut="Ctrl Shift Z"
              aria-label="Redo"
              disabled={!history.redo}
              onClick={() => action("redo")}
            >
              <Redo2 />
            </ToolButton>
          </div>
          <div className={s.pair}>
            <ToolButton
              hint="Paint with the selected brush and color."
              shortcut="B"
              aria-label="Brush"
              aria-pressed={!tool.erase && !tool.blend}
              onClick={() => change({ erase: false, blend: false })}
            >
              <Pen />
            </ToolButton>
            <ToolButton
              hint="Drag through existing paint to mix colors."
              shortcut="M"
              aria-label="Blend"
              aria-pressed={!!tool.blend}
              onClick={() => change({ erase: false, blend: true })}
            >
              <Droplets />
            </ToolButton>
            <ToolButton
              hint="Remove paint to reveal the paper."
              shortcut="E"
              aria-label="Eraser"
              aria-pressed={tool.erase}
              onClick={() => change({ erase: true, blend: false })}
            >
              <Eraser />
            </ToolButton>
          </div>
          <label className={s.size}>
            <input
              data-testid="workspace-brush-size"
              type="range"
              aria-label="Brush size"
              value={tool.size}
              min={1}
              max={100}
              onChange={(e) => change({ size: Number(e.target.value) })}
              style={{
                background:
                  "linear-gradient(to right,#eab298 " +
                  tool.size +
                  "%,#545458 " +
                  tool.size +
                  "%)",
              }}
            />
            <span>{tool.size} px</span>
          </label>
          <Swatches tool={tool} change={change} open={() => show("palettes")} />
        </div>
      </footer>
      <ToolButton
        className={s.expand}
        aria-label={focus ? "Show tools" : "Hide tools"}
        onClick={() => setFocus(!focus)}
      >
        {focus ? <Minimize /> : <Maximize />}
      </ToolButton>

      {warning && status !== "error" && (
        <div data-testid="brush-warning" className={s.problem} role="alert">
          {warning}
          <button data-testid="workspace-warn" onClick={() => warn("")}>
            Dismiss
          </button>
        </div>
      )}
      {mode === "daily" && (
        <Panel title="Daily painting" close={close} large>
          <Daily
            start={leave}
            db={db}
            revisit={(id) => {
              visit(id);
              panel("gallery");
            }}
          />
        </Panel>
      )}
      {mode === "reference" && study && (
        <Panel title="Reference" close={close} large>
          <Reference study={study} />
        </Panel>
      )}
      {mode === "palettes" && (
        <Panel title="Palettes" close={close} large>
          <Palettes
            tool={tool}
            pick={(palette, color) => {
              change({ palette, color, erase: false, blend: false });
              close();
            }}
          />
        </Panel>
      )}
      {status === "error" && (
        <div data-testid="save-error" className={s.problem} role="alert">
          {failedLoad && db
            ? "Couldn’t reopen your last painting. This example is temporary. Open Gallery to recover a painting."
            : "Couldn’t save locally. Export a backup."}
          {db && (
            <button
              data-testid="workspace-save-a-copy"
              onClick={() => {
                const copy = fresh(
                  width,
                  height,
                  info.name.slice(0, 74) + " copy",
                  tool,
                  info.dark,
                );
                copying.current = { ...info, ...copy };
                failed.current = false;
                persist();
              }}
            >
              Save a copy
            </button>
          )}
          <button data-testid="workspace-show" onClick={() => show("export")}>
            Export
          </button>
        </div>
      )}
      {mode === "brushes" && <BrushPicker {...brushOptions} close={close} />}
      {mode === "new" && (
        <Panel title="New sheet" close={close}>
          <NewSheet info={info} tool={tool} start={leave} />
        </Panel>
      )}
      {mode === "gallery" && (
        <Panel title="Gallery" close={close} large>
          <Gallery
            startPage={page}
            db={db}
            collection={collection}
            current={info}
            merge={(c) => update(mergeCollection(collection, c))}
            open={leave}
            rename={(name) => {
              info.name = name;
              saveSettings();
            }}
            close={close}
          />
        </Panel>
      )}
      {mode === "export" && (
        <Panel title="Export" close={close}>
          <ExportPanel info={info} save={download} />
        </Panel>
      )}
    </main>
  );
}
