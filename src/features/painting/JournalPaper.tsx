import { useEffect, useRef } from "react";
import { mark } from "./marks";
import { year, month, type Dated } from "./journal";
import { dayLabel } from "./studies";
import type { Painting } from "./library";
import s from "./Journal.module.css";
export const date = (p: Painting) =>
  p.journal?.day === undefined
    ? "Undated"
    : dayLabel(p.journal.day, { dateStyle: "medium" });

function Mark({ p, garden }: { p: Painting; garden: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    // Keep the number of allocated canvases proportional to the visible area.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.at(-1)?.isIntersecting) {
          canvas.width = 1;
          canvas.height = 1;
          return;
        }
        canvas.width = 320;
        canvas.height = 240;
        const ctx = canvas.getContext("2d")!;
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        mark(ctx, p, garden);
      },
      { rootMargin: "240px" },
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [p, garden]);
  return (
    <canvas
      data-testid="journal-mark"
      ref={ref}
      width={1}
      height={1}
      aria-hidden
    />
  );
}

export function JournalPaper({
  list,
  pick,
  style,
}: {
  list: Dated[];
  pick: (id: string) => void;
  style: string;
}) {
  const months = new Map<number, typeof list>();
  for (const a of list) {
    const key = year(a.journal.day) * 12 + month(a.journal.day);
    if (!months.has(key)) months.set(key, []);
    months.get(key)!.push(a);
  }

  return style === "Sketchbook" ? (
    <div className={s.book} data-testid="sketchbook">
      {list.map((a) => (
        <button
          data-testid="journal-sheet"
          key={a.id}
          onClick={() => pick(a.id)}
        >
          <img loading="lazy" src={a.thumb} alt={a.name} />
          <span>
            {a.name} · {date(a)}
          </span>
        </button>
      ))}
    </div>
  ) : (
    <div data-testid="journal-paper" className={s.paper}>
      {[...months].map(([key, entries]) => (
        <section key={key}>
          <h3>
            {dayLabel(entries[0]!.journal.day, {
              month: "long",
              year: "numeric",
            })}
          </h3>
          <div className={s.grid}>
            {entries.map((a) => (
              <button
                data-testid="journal-entry"
                key={a.id}
                aria-label={a.name + " · " + date(a)}
                title={a.name}
                onClick={() => pick(a.id)}
              >
                {style === "Mosaic" ? (
                  <img loading="lazy" src={a.thumb} alt="" />
                ) : (
                  <Mark p={a} garden={style === "Garden"} />
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
