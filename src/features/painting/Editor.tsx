import { useState } from "react";
import {
  initialTool,
  materials,
  media,
  groups,
  type Medium,
  type Tool,
} from "./materials";
import {
  startTip,
  changeTip,
  controls,
  tips,
  value,
  ranges,
  type Dial,
} from "./brushSettings";
import type { Collection, Preset } from "./presets";
import { Preview } from "./Preview";
import s from "./Editor.module.css";
import ui from "./Panels.module.css";

type Props = {
  tool: Tool;
  collection: Collection;
  update: (c: Collection) => void;
  choose: (m: Medium, p: Preset) => void;
};
export function Editor({ tool, collection, update, choose }: Props) {
  const [name, title] = useState("");
  const [source, setSource] = useState(
    collection.custom.some((p) => p.id === tool.preset)
      ? tool.preset!
      : tool.tip
        ? "blank-tip"
        : tool.medium,
  );
  const [draft, set] = useState<Tool>({ ...tool, erase: false, blend: false });
  const [tab, select] = useState<"main" | "stroke" | "shape" | "paint">("main");
  const sets = controls(draft);
  const [drafts] = useState(() => new Map<string, Tool>());
  function base(id: string) {
    drafts.set(source, draft);
    const next =
      drafts.get(id) ??
      (id === "blank-tip"
        ? startTip("Round", tool.color)
        : (collection.custom.find((p) => p.id === id)?.tool ??
          initialTool(id as Medium)));
    setSource(id);
    set({
      ...next,
      color: tool.palette ? tool.color : next.color,
      erase: false,
      blend: false,
    });
    select(id === "blank-tip" ? "shape" : "main");
  }
  function slider(key: Dial) {
    const [label, min, max, , unit] = ranges[key];
    const current = value(draft, key);
    return (
      <label key={key} className={s.slider}>
        {label}
        <input
          data-testid="editor-current"
          type="range"
          aria-label={label}
          aria-valuetext={current + unit}
          min={min}
          max={max}
          value={current}
          onChange={(e) => set({ ...draft, [key]: +e.target.value })}
        />
        <span>
          {current}
          {unit}
        </span>
      </label>
    );
  }
  return (
    <form
      data-testid="editor"
      className={s.editor}
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const id = "custom-" + crypto.randomUUID();
        const preset = {
          id,
          name: name.trim(),
          tool: { ...draft, preset: id },
        };
        update({
          stars: [...collection.stars, id],
          custom: [preset, ...collection.custom],
        });
        choose(draft.medium, preset);
      }}
    >
      <div className={s.base}>
        <label>
          Base brush
          <select
            data-testid="editor-source"
            value={source}
            onChange={(e) => base(e.target.value)}
          >
            <option value="blank-tip">Custom tip</option>
            {!!collection.custom.length && (
              <optgroup label="My brushes">
                {collection.custom.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            )}
            {groups.map((group) => (
              <optgroup label={group} key={group}>
                {media
                  .filter((m) => materials[m].group === group)
                  .map((m) => (
                    <option key={m} value={m}>
                      {materials[m].name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        {source === "blank-tip" ? (
          <button
            data-testid="editor-reset-tip"
            type="button"
            onClick={() => {
              set(startTip("Round", tool.color));
              select("shape");
            }}
          >
            Reset tip
          </button>
        ) : (
          <button
            data-testid="editor-base"
            type="button"
            onClick={() => base("blank-tip")}
          >
            From scratch
          </button>
        )}
      </div>
      <div className={s.columns}>
        <Preview tool={draft} />
        <div className={s.settings}>
          <div className={s.tabs}>
            {(["main", "shape", "stroke", "paint"] as const).map(
              (k) =>
                !!sets[k].length && (
                  <button
                    data-testid="editor-select"
                    type="button"
                    key={k}
                    aria-pressed={k === tab}
                    onClick={() => select(k)}
                  >
                    {
                      {
                        main: "Basics",
                        shape: "Tip",
                        stroke: "Stroke",
                        paint: "Paint",
                      }[k]
                    }
                  </button>
                ),
            )}
          </div>
          {tab === "shape" && (
            <div className={s.tips}>
              {tips.map((t) => (
                <button
                  data-testid="editor-set"
                  type="button"
                  key={t}
                  aria-pressed={draft.tip === t}
                  onClick={() => set(changeTip(draft, t))}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          {sets[tab].map(slider)}
        </div>
      </div>
      <div className={s.save}>
        <input
          data-testid="editor-brush-name"
          aria-label="Brush name"
          required
          maxLength={40}
          placeholder="Brush name"
          value={name}
          onChange={(e) => title(e.target.value)}
        />
        <button
          data-testid="editor-create-brush"
          className={ui.primary}
          disabled={!name.trim()}
        >
          Create brush
        </button>
      </div>
    </form>
  );
}
