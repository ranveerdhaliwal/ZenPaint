import { useEffect, useState } from "react";
import { Check, Heart } from "lucide-react";
import { isoDay, pigments, type Entry } from "./journal";
import type { Painting, Library } from "./library";
import { localDay } from "./studies";
import { paper } from "./materials";
import s from "./Journal.module.css";
export function Colors({
  colors,
  active,
  pick,
}: {
  colors: string[];
  active: string;
  pick: (c: string) => void;
}) {
  return (
    <div className={s.colors} data-testid="journal-colors">
      {colors.map((c) => (
        <button
          key={c}
          data-testid="journal-color"
          type="button"
          onClick={() => pick(c)}
          aria-label={"Color " + c}
          aria-pressed={active === c}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
export function Details({
  p,
  db,
  saved,
  done,
}: {
  p: Painting;
  db: Library;
  saved: (painting: Painting) => void;
  done: () => void;
}) {
  const original = p.journal ?? { origin: p.id, colors: [] };
  const [draft, set] = useState<Entry>(original);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  useEffect(() => {
    if (!dirty) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function save() {
    wait(true);
    try {
      const entry = { ...draft };
      if (entry.day !== undefined && !entry.colors.length) {
        const { pixels } = await db.read(p.id);
        if (!(pixels instanceof ImageData)) throw Error();
        entry.colors = pigments(pixels, paper(p.width, p.height, p.dark).image);
        if (!entry.colors.length) {
          fail("Add some paint before dating this sheet.");
          return;
        }
      }
      saved(await db.annotate(p, entry));
      done();
    } catch {
      fail(
        "Couldn’t save details. Copy your notes and reopen Gallery to check for newer changes.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <form
      data-testid="painting-details"
      aria-busy={busy}
      inert={busy}
      data-unsaved={dirty || undefined}
      className={s.details}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className={s.pair}>
        <label>
          Date painted
          <input
            data-testid="journal-date"
            type="date"
            min="0001-01-01"
            max={isoDay(localDay())}
            value={draft.day === undefined ? "" : isoDay(draft.day)}
            onChange={(e) => {
              const next = { ...draft },
                day = e.target.valueAsNumber / 86400000;
              if (Number.isInteger(day)) next.day = day;
              else delete next.day;
              set(next);
            }}
          />
        </label>
        <label>
          Collection
          <input
            data-testid="journal-collection"
            placeholder="e.g. Coastal walks"
            value={draft.collection ?? ""}
            maxLength={48}
            onChange={(e) => set({ ...draft, collection: e.target.value })}
          />
        </label>
      </div>
      <label>
        Private note
        <textarea
          data-testid="journal-note"
          value={draft.note ?? ""}
          maxLength={600}
          rows={3}
          placeholder="What do you remember?"
          onChange={(e) => set({ ...draft, note: e.target.value })}
        />
      </label>
      {draft.colors.length > 1 && (
        <div>
          Featured pigment
          <Colors
            colors={draft.colors}
            active={draft.featured ?? draft.colors[0]!}
            pick={(c) => set({ ...draft, featured: c })}
          />
        </div>
      )}
      <div className={s.row}>
        <button
          type="button"
          data-testid="journal-favorite"
          aria-pressed={!!draft.favorite}
          onClick={() => set({ ...draft, favorite: !draft.favorite })}
        >
          <Heart /> Favorite
        </button>
        <button
          type="button"
          data-testid="journal-hidden"
          aria-pressed={!!draft.hidden}
          onClick={() => set({ ...draft, hidden: !draft.hidden })}
        >
          {draft.hidden ? "Hidden from journal" : "Hide from journal"}
        </button>
      </div>
      {error && (
        <p role="alert" data-testid="journal-error">
          {error}
        </p>
      )}
      <div className={s.row}>
        <button
          type="button"
          data-testid="journal-cancel"
          onClick={done}
          disabled={busy}
        >
          Cancel
        </button>
        <button
          data-testid="journal-save"
          disabled={busy}
          className={s.primary}
        >
          <Check />
          Save details
        </button>
      </div>
    </form>
  );
}
