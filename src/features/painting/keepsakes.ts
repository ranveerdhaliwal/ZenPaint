import type { Library, Painting } from "./library";
import { mark } from "./marks";
import { dayLabel } from "./studies";
import { downloadBlob } from "./download";
export const sizes = {
  Poster: [3000, 3750],
  "Phone wallpaper": [1440, 3200],
  "Desktop wallpaper": [3840, 2160],
  Square: [3000, 3000],
} as const;
export type Size = keyof typeof sizes;
export function surface(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}
export async function original(db: Library, p: Painting) {
  const { info, pixels } = await db.read(p.id);
  if (info.revision !== p.revision || !(pixels instanceof ImageData))
    throw Error("Artwork changed");
  const c = surface(p.width, p.height);
  c.getContext("2d")!.putImageData(pixels, 0, 0);
  return c;
}
export function fit(
  ctx: CanvasRenderingContext2D,
  c: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.min(w / c.width, h / c.height);
  ctx.drawImage(
    c,
    x + (w - c.width * scale) / 2,
    y + (h - c.height * scale) / 2,
    c.width * scale,
    c.height * scale,
  );
}
export function seal(ctx: CanvasRenderingContext2D, initials: string) {
  if (!initials.trim()) return;
  const { width: w, height: h } = ctx.canvas;
  const size = Math.min(w, h) * 0.073;
  ctx.save();
  ctx.translate(w - size * 0.95, h - size * 0.95);
  ctx.rotate(-0.05);
  ctx.scale(size, size);
  ctx.fillStyle = "#a63420";
  ctx.fillRect(-0.5, -0.5, 1, 1);
  ctx.strokeStyle = ctx.fillStyle = "#fff2da";
  ctx.lineWidth = 0.025;
  ctx.strokeRect(-0.425, -0.425, 0.85, 0.85);
  ctx.scale(0.01, 0.01);
  ctx.font = "bold 47px Georgia";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials, 0, 4, 72);
  ctx.restore();
}
export type Options = {
  mode: string;
  size: Size;
  signature: string;
  captions: boolean;
};
export async function compose(
  db: Library,
  pieces: Painting[],
  options: Options,
  preview = false,
) {
  const [width, height] = sizes[options.size],
    scale = preview ? 720 / Math.max(width, height) : 1;
  const c = surface(Math.round(width * scale), Math.round(height * scale)),
    ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f5efdf";
  ctx.fillRect(0, 0, c.width, c.height);
  const gap = Math.min(c.width, c.height) * 0.055;
  const w = c.width - 2 * gap,
    h = c.height - 2 * gap;
  const n = pieces.length;
  const cols =
    n === 2
      ? w > h
        ? 2
        : 1
      : Math.min(n, Math.max(1, Math.round(Math.sqrt((n * w) / h))));
  const rows = Math.ceil(n / cols);
  const sx = w / cols,
    sy = h / rows;
  ctx.imageSmoothingQuality = "high";
  for (const [i, p] of pieces.entries()) {
    const x =
      gap +
      sx *
        ((i % cols) +
          0.5 +
          (Math.floor(i / cols) === rows - 1 ? (cols * rows - n) / 2 : 0));
    const y = gap + sy * (Math.floor(i / cols) + 0.5);
    const label = options.captions ? Math.min(sy * 0.13, sx * 0.09) : 0;
    ctx.save();
    ctx.translate(x, y - label / 2);
    if (options.mode === "Color" || options.mode === "Garden") {
      const factor = Math.min(sx / 160, (sy - label) / 120);
      ctx.scale(factor, factor);
      ctx.translate(-80, -60);
      mark(ctx, p, options.mode === "Garden");
    } else {
      const image = await original(db, p);
      fit(
        ctx,
        image,
        -sx * 0.47,
        -(sy - label) * 0.47,
        sx * 0.94,
        (sy - label) * 0.94,
      );
      image.width = 0;
    }
    ctx.restore();
    if (label) {
      ctx.fillStyle = "#42362c";
      ctx.font = label * 0.52 + "px Georgia";
      ctx.textAlign = "center";
      const day = p.journal?.day;
      ctx.fillText(
        p.name +
          (day !== undefined
            ? " · " + dayLabel(day, { dateStyle: "medium" })
            : ""),
        x,
        y + sy * 0.5 - label * 0.32,
        0.9 * sx,
      );
    }
  }
  seal(ctx, options.signature);
  return c;
}
export async function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error("Could not create image")),
      "image/png",
    ),
  );
}
export async function poster(db: Library, works: Painting[], options: Options) {
  const image = await compose(db, works, options);
  downloadBlob(await png(image), "ZenPaint-" + options.mode + ".png");
  image.width = 0;
}

// Print a separate document so controls, dates and personal notes cannot leak into a page.
export async function printBook(
  db: Library,
  works: Painting[],
  options: Options,
) {
  const frame = document.createElement("iframe");
  frame.title = "Print sketchbook";
  frame.style.cssText =
    "position:fixed;width:1px;height:1px;left:0;bottom:0;border:0;pointer-events:none";
  document.body.appendChild(frame);
  const urls: string[] = [];
  const clear = () => {
    frame.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
  };
  try {
    const doc = frame.contentDocument!,
      win = frame.contentWindow!;
    const css = doc.createElement("style");
    css.textContent =
      "@page{margin:14mm} body{margin:0;color:#35291e}figure{margin:0;text-align:center;break-after:page;break-inside:avoid} figure:last-child{break-after:auto}img{width:100%;height:86vh;object-fit:contain}figcaption{margin-top:6mm;font:14pt Georgia}";
    doc.head.appendChild(css);
    for (const p of works) {
      const image = await original(db, p);
      seal(image.getContext("2d")!, options.signature);
      const fig = doc.createElement("figure"),
        tag = doc.createElement("img");
      tag.src = URL.createObjectURL(await png(image));
      urls.push(tag.src);
      image.width = 0;
      fig.appendChild(tag);
      if (options.captions) {
        const caption = doc.createElement("figcaption");
        caption.textContent =
          p.name +
          (p.journal?.day !== undefined
            ? " · " + dayLabel(p.journal.day, { dateStyle: "medium" })
            : "");
        fig.appendChild(caption);
      }
      doc.body.appendChild(fig);
      await tag.decode();
    }
    win.addEventListener("afterprint", clear, { once: true });
    win.print();
    window.setTimeout(clear, 300000);
  } catch (e) {
    clear();
    throw e;
  }
}
