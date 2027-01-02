import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { play, videoType, type Show } from "./playback";
import type { Library, Painting } from "./library";
import s from "./Journal.module.css";
export function Player({
  db,
  works,
  mode,
  back,
}: {
  db: Library;
  works: Painting[];
  mode: Show;
  back: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, set] = useState(false),
    pause = useRef(false);
  const [fraction, progress] = useState(0);
  const [status, state] = useState<"watching" | "saving" | "done" | "error">(
    "watching",
  );
  const [run, start] = useState({ id: 1, save: false, speed: 1 });
  const [wide, expand] = useState(mode === "Exhibition");
  const [playlist] = useState(works);
  const portrait =
    mode === "Replay" && playlist[0]!.height > playlist[0]!.width;
  useEffect(() => {
    const control = new AbortController();
    set(false);
    pause.current = false;
    state(run.save ? "saving" : "watching");
    progress(0);
    void play(
      db,
      playlist,
      mode,
      canvas.current!,
      control.signal,
      () => pause.current,
      progress,
      run.speed,
      run.save,
    ).then(
      () => {
        if (!control.signal.aborted) state("done");
      },
      () => {
        if (!control.signal.aborted) state("error");
      },
    );
    return () => control.abort();
  }, [db, playlist, mode, run]);
  const playing = status === "watching" || status === "saving";
  const save = status === "saving";
  return (
    <div
      data-testid="player"
      className={wide ? s.cinema : s.stack}
      data-state={status}
    >
      <div className={s.row}>
        <button data-testid="player-close" onClick={back}>
          <ArrowLeft /> {save ? "Cancel" : "Back"}
        </button>
        <span>{save ? "Making video…" : mode}</span>
        <button
          data-testid="player-expand"
          aria-label="Full screen"
          aria-pressed={wide}
          onClick={() => expand(!wide)}
        >
          <Maximize2 />
        </button>
      </div>
      <canvas
        data-testid="player-canvas"
        ref={canvas}
        className={s.film}
        width={portrait ? 1080 : 1920}
        height={portrait ? 1920 : 1080}
        aria-label={mode}
      />
      <progress
        data-testid="player-progress"
        aria-label="Progress"
        value={fraction}
      />
      {status === "error" && (
        <p role="alert" data-testid="player-error">
          Playback failed. Reopen the gallery or try a smaller collection.
        </p>
      )}
      {mode === "Replay" && videoType && (
        <small data-testid="timelapse-privacy" id="timelapse-privacy">
          Timelapses show the starting image and marks you painted over. Share a
          PNG or JPEG for the final image only.
        </small>
      )}
      <div className={s.row}>
        {playing && !save && (
          <button
            data-testid="player-pause"
            onClick={() => {
              pause.current = !paused;
              set(!paused);
            }}
          >
            {paused ? (
              <>
                <Play />
                Play
              </>
            ) : (
              <>
                <Pause />
                Pause
              </>
            )}
          </button>
        )}
        {!save && (
          <button
            data-testid="player-restart"
            onClick={() => start({ ...run, id: run.id + 1, save: false })}
          >
            <RotateCcw />
            Restart
          </button>
        )}
        <select
          data-testid="player-speed"
          aria-label="Speed"
          value={run.speed}
          disabled={save}
          onChange={(e) =>
            start({ ...run, speed: Number(e.target.value), save: false })
          }
        >
          {[0.5, 1, 2, 4].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
        {mode !== "Exhibition" &&
          (videoType ? (
            <button
              data-testid="player-save"
              aria-describedby={
                mode === "Replay" ? "timelapse-privacy" : undefined
              }
              disabled={save}
              onClick={() => start({ ...run, id: run.id + 1, save: true })}
            >
              <Download />
              {mode === "Replay" ? "Save timelapse" : "Save recap"}
            </button>
          ) : (
            <small data-testid="video-unavailable">
              Video export is unavailable in this browser.
            </small>
          ))}
      </div>
    </div>
  );
}
