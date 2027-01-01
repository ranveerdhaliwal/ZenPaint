import { useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  BookOpen,
  Palette,
} from "lucide-react";
import {
  fresh,
  type Painting,
  type Library,
  type DocumentData,
} from "./library";
import {
  distance,
  frequent,
  isoDay,
  season,
  seasons,
  swatches,
  timeline,
  year,
} from "./journal";
import { dayLabel } from "./studies";
import { Details, Colors } from "./JournalDetails";
import { date, JournalPaper } from "./JournalPaper";
import s from "./Journal.module.css";
import { Keepsakes } from "./Keepsakes";
import { Player } from "./Player";
import type { Show } from "./playback";

type Props = {
  all: Painting[];
  db: Library;
  open: (doc: DocumentData) => void;
  activate: (p: Painting) => void;
  saved: (p: Painting) => void;
  initial: string;
  back: () => void;
};
export function Journal({
  all,
  db,
  open,
  activate,
  saved,
  initial,
  back,
}: Props) {
  const works = useMemo(() => timeline(all), [all]);
  const [selected, select] = useState(initial);
  const [style, view] = useState("Color");
  const [scope, scopeTo] = useState(""),
    [span, period] = useState(""),
    [color, tint] = useState("");
  const [filters, filter] = useState(false),
    [edit, editing] = useState(false);
  const [other, compare] = useState("");
  const [exporting, showExport] = useState(false);
  const [show, watch] = useState<Show>();
  const base = works.filter(
    (p) =>
      (!scope ||
        (scope === "star"
          ? p.journal.favorite
          : p.journal.collection === scope.slice(1))) &&
      (!span ||
        isoDay(p.journal.day).slice(0, 7) === span ||
        String(year(p.journal.day)) === span ||
        season(p.journal.day) === span),
  );
  const list = base.filter(
    (p) => !color || swatches(p).some((c) => distance(color, c) < 60),
  );
  const p = all.find((a) => a.id === selected);
  const prev = [...works]
    .reverse()
    .find((a) => a.id !== p?.id && a.daily && a.daily.id === p?.daily?.id);
  const match = all.find((a) => a.id === other);
  const featured = filters ? frequent(base) : [];
  function pick(id: string) {
    select(id);
    compare("");
    editing(false);
  }
  function step(by: number) {
    const i = list.findIndex((a) => a.id === selected);
    pick(list[(i + by + list.length) % list.length]!.id);
  }
  function useColors(colors: string[], source: Painting) {
    const info = fresh(
      source.width,
      source.height,
      "Untitled",
      {
        ...source.tool,
        swatches: colors,
        palette: "personal",
        color: colors[0]!,
      },
      source.dark,
    );
    open({ info });
  }
  function again(source: Painting) {
    const info = fresh(
      source.width,
      source.height,
      source.name,
      { ...source.tool },
      source.dark,
    );
    if (source.daily) info.daily = { ...source.daily, step: 0 };
    open({ info });
  }
  const oldest = list[0];
  const collections = [
    ...new Set(works.map((a) => a.journal.collection).filter(Boolean)),
  ];
  const actions = oldest && (
    <div className={s.row}>
      <button data-testid="journal-rediscover" onClick={() => pick(oldest.id)}>
        <BookOpen />
        Revisit {date(oldest)}
      </button>
      <button
        data-testid="journal-exhibition"
        onClick={() => watch("Exhibition")}
      >
        Exhibition
      </button>
      <button data-testid="journal-recap" onClick={() => watch("Recap")}>
        Recap
      </button>
      <button data-testid="journal-export" onClick={() => showExport(true)}>
        Keepsakes
      </button>
    </div>
  );
  const selection = match && p ? [p, match] : p ? [p] : list;
  if (show)
    return (
      <div className={s.journal} data-testid="journal">
        <Player
          db={db}
          works={show === "Replay" && p ? [p] : selection}
          mode={show}
          back={() => watch(undefined)}
        />
      </div>
    );
  if (exporting)
    return (
      <div data-testid="journal" className={s.journal}>
        <Keepsakes
          db={db}
          works={selection}
          mode={p ? (match ? "Comparison" : "Painting") : style}
          back={() => showExport(false)}
        />
      </div>
    );
  return (
    <div data-testid="journal" className={s.journal}>
      <div className={s.row}>
        <button
          data-testid="journal-back"
          className={s.back}
          aria-label={p ? "Journal" : "Paintings"}
          disabled={edit}
          onClick={() => (p ? pick("") : back())}
        >
          <ArrowLeft />
          <span>{p ? "Journal" : "Paintings"}</span>
        </button>
        {p ? (
          <strong>{p.name}</strong>
        ) : (
          <>
            <select
              data-testid="journal-view"
              value={style}
              aria-label="Journal view"
              onChange={(e) => view(e.target.value)}
            >
              <option value="Color">Year in Color</option>
              <option>Mosaic</option>
              <option>Garden</option>
              <option>Sketchbook</option>
            </select>
            <button
              data-testid="journal-filter"
              aria-label="Filter paintings"
              aria-pressed={filters}
              onClick={() => filter(!filters)}
            >
              <SlidersHorizontal />
            </button>
          </>
        )}
      </div>
      {p ? (
        <div className={s.stack} data-testid="journal-page">
          {!edit && (
            <div className={match ? s.pair : s.stack}>
              {[p, ...(match ? [match] : [])].map((a) => (
                <figure key={a.id}>
                  <button
                    className={s.image}
                    data-testid="journal-open"
                    aria-label={"Open " + a.name}
                    onClick={() => activate(a)}
                  >
                    <img src={a.thumb} alt={a.name} />
                  </button>
                  <figcaption>
                    {date(a)}
                    {a.journal?.collection && " · " + a.journal.collection}
                    {a.journal?.favorite && " ♥"}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          {edit ? (
            <Details p={p} db={db} saved={saved} done={() => editing(false)} />
          ) : (
            <>
              {p.journal?.note && (
                <blockquote data-testid="painting-note">
                  {p.journal.note}
                </blockquote>
              )}
              <div className={s.row}>
                {swatches(p).length > 0 && (
                  <button
                    data-testid="reuse-palette"
                    onClick={() => useColors(swatches(p), p)}
                  >
                    <Palette /> Use these colors
                  </button>
                )}
                <button data-testid="journal-again" onClick={() => again(p)}>
                  Paint again
                </button>
                {p.recorded && (
                  <button
                    data-testid="journal-replay"
                    onClick={() => watch("Replay")}
                  >
                    Replay
                  </button>
                )}
                <button
                  data-testid="journal-details"
                  onClick={() => editing(true)}
                >
                  Details
                </button>
                <button
                  data-testid="journal-export"
                  onClick={() => showExport(true)}
                >
                  Keepsakes
                </button>
              </div>
              <div className={s.row}>
                {swatches(p).length > 0 && (
                  <Colors
                    colors={swatches(p)}
                    active=""
                    pick={(c) => {
                      pick("");
                      scopeTo("");
                      period("");
                      filter(true);
                      tint(c);
                    }}
                  />
                )}
                {prev && !other && (
                  <button
                    data-testid="journal-previous"
                    onClick={() => compare(prev.id)}
                  >
                    Last study
                  </button>
                )}
                {works.some((a) => a.id !== p.id) && (
                  <select
                    data-testid="journal-compare"
                    aria-label="Compare paintings"
                    value={other}
                    onChange={(e) => compare(e.target.value)}
                  >
                    <option value="">Compare with…</option>
                    {works
                      .filter((a) => a.id !== p.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} · {date(a)}
                        </option>
                      ))}
                  </select>
                )}
              </div>
              {list.length > 1 && (
                <div className={s.row}>
                  <button data-testid="journal-prev" onClick={() => step(-1)}>
                    <ArrowLeft />
                    Previous
                  </button>
                  <button data-testid="journal-next" onClick={() => step(1)}>
                    Next
                    <ArrowRight />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {filters && (
            <div className={s.stack} data-testid="journal-filters">
              <div className={s.row}>
                <select
                  data-testid="journal-period"
                  aria-label="Year or season"
                  value={span}
                  onChange={(e) => period(e.target.value)}
                >
                  <option value="">All time</option>
                  {[...new Set(works.map((a) => year(a.journal.day)))].map(
                    (y) => (
                      <option key={y}>{y}</option>
                    ),
                  )}
                  {seasons.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                  <optgroup label="Months">
                    {[
                      ...new Set(
                        works.map((a) => isoDay(a.journal.day).slice(0, 7)),
                      ),
                    ].map((key) => (
                      <option key={key} value={key}>
                        {dayLabel(Date.parse(key + "-01") / 86400000, {
                          month: "long",
                          year: "numeric",
                        })}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <select
                  data-testid="journal-scope"
                  aria-label="Collection"
                  value={scope}
                  onChange={(e) => scopeTo(e.target.value)}
                >
                  <option value="">All paintings</option>
                  <option value="star">Favorites</option>
                  {collections.map((c) => (
                    <option key={c} value={"#" + c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  data-testid="journal-reset"
                  onClick={() => {
                    period("");
                    scopeTo("");
                    tint("");
                  }}
                >
                  Reset
                </button>
              </div>
              {!!featured.length && (
                <div className={s.row}>
                  <Colors
                    colors={featured}
                    active={color}
                    pick={(c) => tint(color === c ? "" : c)}
                  />
                  <button
                    data-testid="journal-mix"
                    onClick={() => useColors(featured, base[0]!)}
                  >
                    Use palette
                  </button>
                </div>
              )}
            </div>
          )}
          {oldest ? (
            <>
              {list.length > 6 && actions}
              <JournalPaper style={style} list={list} pick={pick} />
              {list.length <= 6 && actions}
            </>
          ) : (
            <p data-testid="journal-empty">
              {works.length
                ? "No paintings match. Reset your filters to see everything."
                : "Your first painted stroke starts this collection. Add older paintings through Details in the gallery."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
