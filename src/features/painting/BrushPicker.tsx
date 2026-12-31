import { useEffect, useState, useLayoutEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
  Star,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  media,
  materials,
  groups,
  initialTool,
  type Medium,
  type Tool,
} from "./materials";
import { sample } from "./Preview";
import { Editor } from "./Editor";
import { Panel } from "./Panels";
import s from "./Panels.module.css";

import type { Collection, Preset } from "./presets";
function Swatch({
  medium,
  preset,
}: {
  medium: Medium;
  preset?: Preset | undefined;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          el.src = sample(preset?.tool ?? initialTool(medium));
          io.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [medium, preset]);
  return <img data-testid="swatch" ref={ref} alt="" />;
}
export function BrushSwitch({
  medium,
  preset,
  choose,
  open,
}: {
  medium: Medium;
  preset: Preset | undefined;
  choose: (m: Medium) => void;
  open: () => void;
}) {
  const index = media.indexOf(medium);
  return (
    <div data-testid="brush-switch" className={s.switcher}>
      <button
        data-testid="brush-switch-previous-brush"
        aria-label="Previous brush"
        title="Previous brush"
        onClick={() =>
          choose(media[(index + media.length - 1) % media.length]!)
        }
      >
        <ChevronLeft />
      </button>
      <button
        data-testid="brush-switch-open"
        aria-label={
          "Brush library, " + (preset?.name ?? materials[medium].name)
        }
        onClick={open}
      >
        <Swatch medium={medium} preset={preset} />
        <span>{preset?.name ?? materials[medium].name}</span>
        <ChevronDown />
      </button>
      <button
        data-testid="brush-switch-next-brush"
        aria-label="Next brush"
        title="Next brush"
        onClick={() => choose(media[(index + 1) % media.length]!)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

type Options = {
  tool: Tool;
  collection: Collection;
  update: (c: Collection) => void;
  choose: (m: Medium, p?: Preset) => void;
};
function star(c: Collection, id: string) {
  return {
    ...c,
    stars: c.stars.includes(id)
      ? c.stars.filter((k) => k !== id)
      : [...c.stars, id],
  };
}
function Card({ id, options }: { id: string; options: Options }) {
  const { tool, choose, collection, update } = options;
  const preset = collection.custom.find((p) => p.id === id);
  const m = preset?.tool.medium ?? (id as Medium);
  if (!materials[m]) return null;
  const name = preset?.name ?? materials[m].name;
  const active = (tool.preset ?? tool.medium) === id,
    pinned = collection.stars.includes(id);
  return (
    <div data-testid="card" className={s.card}>
      <button
        data-testid="card-choose"
        aria-label={name}
        aria-pressed={active}
        onClick={() => choose(m, preset)}
      >
        <Swatch medium={m} preset={preset} />
        <span>
          {name}
          {active && <Check />}
        </span>
      </button>
      <button
        data-testid="card-update"
        className={s.star}
        aria-pressed={pinned}
        aria-label={"Favorite " + name}
        onClick={() => update(star(collection, id))}
      >
        <Star fill={pinned ? "currentColor" : "none"} />
      </button>
      {preset && (
        <button
          data-testid="card-button"
          className={s.trash}
          aria-label={"Delete brush " + name}
          onClick={() => {
            if (
              !confirm(
                "Remove this custom brush? Existing paintings will keep their marks.",
              )
            )
              return;
            update({
              custom: collection.custom.filter((p) => p !== preset),
              stars: collection.stars.filter((k) => k !== id),
            });
            if (active) choose(m);
          }}
        >
          <Trash2 />
        </button>
      )}
    </div>
  );
}
export function Favorites({
  open,
  ...options
}: Options & { open: () => void }) {
  const [shown, show] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const pinned = useRef(false);
  function hide() {
    clearTimeout(timer.current);
    show(false);
    pinned.current = false;
  }
  useEffect(() => {
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) hide();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") hide();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const { collection: c, tool } = options;
  const id =
    tool.preset && c.custom.some((p) => p.id === tool.preset)
      ? tool.preset
      : tool.medium;
  return (
    <div
      data-testid="favorites"
      className={s.favorites}
      ref={ref}
      onPointerEnter={(e) => {
        clearTimeout(timer.current);
        if (e.pointerType === "mouse")
          timer.current = window.setTimeout(() => show(true), 180);
      }}
      onPointerLeave={() => {
        clearTimeout(timer.current);
        if (!pinned.current) timer.current = window.setTimeout(hide, 240);
      }}
    >
      <button
        data-testid="favorites-favorite-brushes"
        aria-label="Favorite brushes"
        aria-expanded={shown}
        title="Favorite brushes"
        onClick={() => {
          clearTimeout(timer.current);
          if (pinned.current) hide();
          else {
            pinned.current = true;
            show(true);
          }
        }}
      >
        <Star fill={c.stars.includes(id) ? "currentColor" : "none"} />
      </button>
      {shown && (
        <div className={s.popup}>
          <div className={s.heading}>
            <h2>Favorites</h2>
            <button
              data-testid="favorites-all-brushes"
              onClick={() => {
                hide();
                open();
              }}
            >
              All brushes
            </button>
          </div>
          {c.stars.length ? (
            <div className={s.grid}>
              {c.stars.map((k) => (
                <Card
                  key={k}
                  id={k}
                  options={{
                    ...options,
                    choose: (m, p) => {
                      hide();
                      options.choose(m, p);
                    },
                  }}
                />
              ))}
            </div>
          ) : (
            <p>Star brushes in the library to keep them here.</p>
          )}
          <button
            data-testid="favorites-button"
            onClick={() => options.update(star(c, id))}
          >
            <Star />
            {c.stars.includes(id) ? "Unstar" : "Star"}{" "}
            {c.custom.find((p) => p.id === id)?.name ??
              materials[tool.medium].name}
          </button>
        </div>
      )}
    </div>
  );
}
export function BrushPicker(options: Options & { close: () => void }) {
  const [query, search] = useState(""),
    [group, filter] = useState("All"),
    [editing, edit] = useState(false);
  if (editing)
    return (
      <Panel
        title="Create brush"
        back={() => edit(false)}
        close={options.close}
        large
      >
        <Editor {...options} />
      </Panel>
    );
  const matches = (name: string) =>
    name.toLowerCase().includes(query.trim().toLowerCase());
  const visible = [
    ...options.collection.custom
      .filter((p) => (group === "All" || group === "Custom") && matches(p.name))
      .map((p) => p.id),
    ...media.filter(
      (m) =>
        (group === "All" || materials[m].group === group) &&
        matches(materials[m].name),
    ),
  ];
  return (
    <Panel title="Brushes" close={options.close} large>
      <div data-testid="brush-picker" className={s.pickerRow}>
        <label className={s.search}>
          <Search />
          <input
            data-testid="brush-picker-search-brushes"
            aria-label="Search brushes"
            placeholder={
              "Search " +
              (media.length + options.collection.custom.length) +
              " brushes"
            }
            value={query}
            onChange={(e) => {
              search(e.target.value);
              filter("All");
            }}
          />
        </label>
        <button
          data-testid="brush-picker-edit"
          onClick={() => edit(true)}
          title="Customize the current brush"
        >
          <SlidersHorizontal />
          Create brush
        </button>
      </div>
      <div className={s.groups}>
        {[
          "All",
          ...(options.collection.custom.length ? ["Custom"] : []),
          ...groups,
        ].map((g) => (
          <button
            data-testid="brush-picker-button"
            key={g}
            aria-pressed={group === g}
            onClick={() => {
              filter(g);
              search("");
            }}
          >
            {g}
          </button>
        ))}
      </div>
      <div key={group + query} className={s.grid}>
        {visible.map((id) => (
          <Card key={id} id={id} options={options} />
        ))}
        {!visible.length && <p>No brushes found.</p>}
      </div>
    </Panel>
  );
}
