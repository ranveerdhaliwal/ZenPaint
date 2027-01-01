import type { Library, Painting } from "./library";
import { replay } from "./recording";
import { fit, original, surface } from "./keepsakes";
import { downloadBlob } from "./download";

export type Show = "Replay" | "Recap" | "Exhibition";
export const videoType =
  typeof MediaRecorder !== "undefined" &&
  HTMLCanvasElement.prototype.captureStream !== undefined
    ? ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((t) =>
        MediaRecorder.isTypeSupported(t),
      )
    : undefined;

function recording(canvas: HTMLCanvasElement) {
  if (!videoType) throw Error("No video encoder");
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: videoType,
    videoBitsPerSecond: 6000000,
  });
  const parts: Blob[] = [];
  const done = new Promise<Blob | null>((resolve) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onstop = () =>
      resolve(
        parts.length ? new Blob(parts, { type: recorder.mimeType }) : null,
      );
    recorder.onerror = () => resolve(null);
  });
  recorder.start(1000);
  return async () => {
    if (recorder.state !== "inactive") recorder.stop();
    try {
      return await done;
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  };
}

export async function play(
  db: Library,
  pieces: Painting[],
  mode: Show,
  screen: HTMLCanvasElement,
  signal: AbortSignal,
  paused: () => boolean,
  progress: (value: number) => void,
  speed: number,
  save: boolean,
) {
  const ctx = screen.getContext("2d", { alpha: false })!;
  function show(image: HTMLCanvasElement, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#171719";
    ctx.fillRect(0, 0, screen.width, screen.height);
    fit(ctx, image, 0, 0, screen.width, screen.height);
    ctx.globalAlpha = 1;
  }
  async function delay(ms: number) {
    const until = performance.now() + ms / speed;
    let refresh = performance.now() + 100;
    do {
      signal.throwIfAborted();
      await new Promise<void>((resolve) =>
        window.setTimeout(
          resolve,
          Math.max(10, Math.min(40, until - performance.now())),
        ),
      );
      // Chromium only timestamps changed canvas frames. Redraw the held frame
      // so a one-painting recap and the final still have real duration.
      if (save && performance.now() >= refresh) {
        ctx.drawImage(screen, 0, 0);
        refresh = performance.now() + 100;
      }
    } while (paused() || performance.now() < until);
    signal.throwIfAborted();
  }
  let stop: ReturnType<typeof recording> | undefined;
  let finished = false;
  try {
    if (mode === "Replay") {
      const doc = await db.read(pieces[0]!.id);
      if (!doc.recording || doc.info.revision !== pieces[0]!.revision)
        throw Error("Missing recording");
      const c = surface(1, 1);
      await replay(
        c,
        doc.info,
        doc.recording,
        async (fraction) => {
          signal.throwIfAborted();
          if (save && !stop) stop = recording(screen);
          show(c);
          progress(fraction);
          await delay(fraction === 0 ? 220 : fraction === 1 ? 900 : 50);
        },
        signal,
      );
      c.width = 0;
    } else {
      const fade = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      do {
        for (const [i, p] of pieces.entries()) {
          signal.throwIfAborted();
          const c = await original(db, p);
          signal.throwIfAborted();
          if (save && !stop) stop = recording(screen);
          if (fade && i > 0) {
            for (let k = 1; k <= 12; k++) {
              show(c, k / 12);
              await delay(32);
            }
          } else show(c);
          progress((i + 1) / pieces.length);
          c.width = 0;
          await delay(mode === "Recap" ? 1200 : 6400);
        }
      } while (mode === "Exhibition");
    }
    finished = true;
  } finally {
    if (stop) {
      const video = await stop();
      if (finished && !signal.aborted) {
        if (!video) throw Error("Empty recording");
        downloadBlob(
          video,
          "ZenPaint-" +
            mode +
            (video.type.startsWith("video/mp4") ? ".mp4" : ".webm"),
        );
      }
    }
  }
}
