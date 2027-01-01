import { ToolButton } from "./ToolButton";
import { useState, useLayoutEffect, useRef, useEffect } from "react";
import { timeline, swatches } from "./journal";
import type { Painting, Library } from "./library";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Maximize2,
  Images,
  Eye,
  EyeOff,
  Palette,
} from "lucide-react";
import { fresh, type DocumentData } from "./library";
import { materials, initialTool, type Tool } from "./materials";
import {
  archiveDays,
  archiveMonths,
  dayLabel,
  firstDay,
  localDay,
  palettes,
  studyFor,
  type Study,
} from "./studies";
import s from "./Daily.module.css";
import p from "./Panels.module.css";
import ui from "./Studio.module.css";
function Credit({ study }: { study: Study }) {
  return (
    <div data-testid="credit" className={s.credit}>
      <strong>{study.title}</strong>
      <span>
        {study.artist} · {study.date}
      </span>
      <a
        href={"https://www.artic.edu/artworks/" + study.id}
        target="_blank"
        rel="noreferrer"
      >
        Art Institute of Chicago ↗
      </a>
    </div>
  );
}
function Chips({ colors }: { colors: readonly string[] }) {
  return (
    <span data-testid="chips" className={s.chips}>
      {colors.map((c) => (
        <i key={c} style={{ background: c }} />
      ))}
    </span>
  );
}
function Archive({
  day,
  today,
  pick,
}: {
  day: number;
  today: number;
  pick: (day: number) => void;
}) {
  const months = archiveMonths(today);
  const [month, setMonth] = useState(
    months.find((start) => start <= day) ?? months[0]!,
  );
  return (
    <>
      <div data-testid="archive" className={s.archiveBar}>
        <button data-testid="archive-back" onClick={() => pick(day)}>
          <ChevronLeft />
          Back
        </button>
        <select
          data-testid="archive-archive-month"
          aria-label="Archive month"
          value={month}
          onChange={(e) => setMonth(+e.target.value)}
        >
          {months.map((start) => (
            <option key={start} value={start}>
              {dayLabel(start, { month: "long", year: "numeric" })}
            </option>
          ))}
        </select>
        <button data-testid="archive-today" onClick={() => pick(today)}>
          Today
        </button>
      </div>
      <div className={s.archive} aria-label="Daily archive" key={month}>
        {archiveDays(month, today).map((date) => {
          const work = studyFor(date);
          return (
            <button
              data-testid="archive-day"
              key={date}
              aria-pressed={date === day}
              onClick={() => pick(date)}
            >
              <img loading="lazy" src={"/studies/" + work.id + ".jpg"} alt="" />
              <small>
                {dayLabel(date, { month: "short", day: "numeric" })}
              </small>
              <span>{work.title}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
export function Daily({
  start,
  db,
  revisit,
}: {
  start: (doc: DocumentData) => void;
  db?: Library | null;
  revisit?: (id: string) => void;
}) {
  const [past, setPast] = useState<Painting[]>([]);
  const [historyError, historyFailed] = useState(false);
  const [usePalette, borrow] = useState(false);
  useEffect(() => {
    let live = true;
    db?.list()
      .then((items) => {
        if (live) setPast(timeline(items).reverse());
      })
      .catch(() => {
        if (live) historyFailed(true);
      });
    return () => {
      live = false;
    };
  }, [db]);
  const today = Math.max(firstDay, localDay());
  const [day, setDay] = useState(today),
    [browsing, browse] = useState(false);
  const study = studyFor(day);
  const prior = past.find((p) => p.daily?.id === study.id);
  const colors = usePalette && past[0] ? swatches(past[0]) : study.colors;
  if (browsing)
    return (
      <Archive
        day={day}
        today={today}
        pick={(date) => {
          setDay(date);
          browse(false);
        }}
      />
    );
  function begin(guided: boolean) {
    const w = Math.round(1800 * Math.min(1, study.ratio)),
      h = Math.round(1800 * Math.min(1, 1 / study.ratio));
    const info = fresh(
      w,
      h,
      (guided ? "Study · " : "Free · ") + study.title,
      {
        ...initialTool(study.medium),
        palette: usePalette ? "personal" : String(study.id),
        ...(usePalette ? { swatches: [...colors] } : {}),
        color: colors[1] ?? colors[0]!,
      },
      false,
    );
    info.daily = { id: study.id, step: 0, guided, day, reference: true };
    start({ info });
  }
  return (
    <>
      <div data-testid="daily" className={s.nav}>
        <button
          data-testid="daily-earlier-painting"
          aria-label="Earlier painting"
          disabled={day <= firstDay}
          onClick={() => setDay(day - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          {day === today ? "Today · " : ""}
          {dayLabel(day, {
            month: "long",
            day: "numeric",
            ...(day === today ? {} : { year: "numeric" }),
          })}
        </span>
        <button
          data-testid="daily-later-painting"
          aria-label="Later painting"
          disabled={day >= today}
          onClick={() => setDay(day + 1)}
        >
          <ChevronRight />
        </button>
        <button
          data-testid="daily-daily-archive"
          className={s.browse}
          onClick={() => browse(true)}
          aria-label="Daily archive"
        >
          <Images />
          Archive
        </button>
      </div>
      <div key={study.id} className={s.daily}>
        <img alt={study.title} src={"/studies/" + study.id + ".jpg"} />
        <div>
          <Credit study={study} />
          {historyError && (
            <small role="alert" data-testid="daily-history-error">
              Couldn’t load earlier paintings. You can still start this study.
            </small>
          )}
          <Chips colors={colors} />
          {past[0] && (
            <button
              className={s.revisit}
              data-testid="daily-borrow"
              aria-pressed={usePalette}
              onClick={() => borrow(!usePalette)}
            >
              {usePalette ? "Use study colors" : "Use my latest palette"}
            </button>
          )}
          <p>
            Start with {materials[study.medium].name} and these colors. Follow
            four steps with the original beside you, or make something of your
            own.
          </p>
          <div className={s.begin}>
            <button data-testid="daily-free-paint" onClick={() => begin(false)}>
              Free paint
            </button>
            <button
              data-testid="daily-guided-paint"
              className={p.primary}
              onClick={() => begin(true)}
            >
              Paint along
            </button>
          </div>
          {prior && revisit && (
            <button
              className={s.revisit}
              data-testid="daily-revisit"
              onClick={() => revisit(prior.id)}
            >
              Revisit my last study
            </button>
          )}
        </div>
      </div>
    </>
  );
}
export function Guide({
  study,
  step,
  change,
  hide,
  reference,
  toggle,
  expand,
}: {
  study: Study;
  step: number;
  change: (step: number) => void;
  hide: () => void;
  reference: boolean;
  toggle: () => void;
  expand: () => void;
}) {
  return (
    <aside data-testid="guide" className={s.guide}>
      {reference && (
        <button
          data-testid="guide-enlarge-reference"
          className={s.picture}
          onClick={expand}
          aria-label="Enlarge reference"
        >
          <img alt={study.title} src={"/studies/" + study.id + ".jpg"} />
          <Maximize2 />
        </button>
      )}
      <div>
        <div className={s.nav}>
          <button
            data-testid="guide-previous-step"
            aria-label="Previous step"
            disabled={!step}
            onClick={() => change(step - 1)}
          >
            <ChevronLeft />
          </button>
          <span>
            Step {step + 1} of {study.steps.length}
          </span>
          <button
            data-testid="guide-next-step"
            aria-label="Next step"
            disabled={step === study.steps.length - 1}
            onClick={() => change(step + 1)}
          >
            <ChevronRight />
          </button>
          <ToolButton
            aria-label={reference ? "Hide reference" : "Show reference"}
            onClick={toggle}
          >
            {reference ? <EyeOff /> : <Eye />}
          </ToolButton>
          <ToolButton aria-label="Hide guide" onClick={hide}>
            <X />
          </ToolButton>
        </div>
        <p key={step}>{study.steps[step]}</p>
      </div>
    </aside>
  );
}
export function Reference({ study }: { study: Study }) {
  return (
    <>
      <img
        data-testid="reference"
        className={s.full}
        alt={study.title}
        src={"/studies/" + study.id + ".jpg"}
      />
      <Credit study={study} />
    </>
  );
}
export function Palettes({
  tool,
  pick,
}: {
  tool: Tool;
  pick: (palette: string, color: string) => void;
}) {
  const options = [
    { key: "", name: "Follow brush", colors: materials[tool.medium].colors },
    ...(tool.swatches
      ? [{ key: "personal", name: "From my paintings", colors: tool.swatches }]
      : []),
    ...palettes,
  ];
  return (
    <div data-testid="palettes" className={s.options}>
      {options.map(({ key, name, colors }) => (
        <button
          data-testid="palettes-pick"
          key={key}
          aria-pressed={key === (tool.palette ?? "")}
          onClick={() =>
            pick(key, colors[key ? 0 : materials[tool.medium].favorite]!)
          }
        >
          {name}
          <Chips colors={colors} />
        </button>
      ))}
    </div>
  );
}
export function Swatches({
  tool,
  change,
  open,
}: {
  tool: Tool;
  change: (patch: Partial<Tool>) => void;
  open: () => void;
}) {
  const colors: readonly string[] =
    (tool.palette === "personal"
      ? tool.swatches
      : palettes.find((p) => p.key === tool.palette)?.colors) ??
    materials[tool.medium].colors;
  const active = colors.indexOf(tool.color);
  const bar = useRef<HTMLDivElement>(null),
    ring = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const parent = bar.current!,
      node = ring.current!;
    function place() {
      const target = parent.children[
        active === -1 ? colors.length : active
      ] as HTMLElement;
      node.style.transform =
        "translate(" + target.offsetLeft + "px," + target.offsetTop + "px)";
      node.style.width = target.offsetWidth + "px";
      node.style.height = target.offsetHeight + "px";
    }
    place();
    const resize = new ResizeObserver(place);
    resize.observe(parent);
    return () => resize.disconnect();
  }, [active, colors]);
  const select = (color: string) =>
    change({ color, erase: false, blend: false });
  return (
    <div data-testid="swatches" className={s.colors}>
      <ToolButton
        aria-label="Palettes"
        hint="Pick colors or follow the current brush."
        onClick={open}
      >
        <Palette />
      </ToolButton>
      <div className={ui.palette} ref={bar}>
        {colors.map((color) => (
          <button
            data-testid="swatches-select"
            key={color}
            aria-label={"Color " + color}
            title={color}
            aria-pressed={tool.color === color}
            style={{ backgroundColor: color }}
            onClick={() => select(color)}
          />
        ))}
        <label
          className={ui.custom}
          title="Custom color"
          style={active < 0 ? { background: tool.color } : {}}
        >
          <Plus />
          <input
            data-testid="swatches-custom-color"
            type="color"
            aria-label="Custom color"
            value={tool.color}
            onChange={(e) => select(e.target.value)}
          />
        </label>
        <span className={s.ring} ref={ring} />
      </div>
    </div>
  );
}
