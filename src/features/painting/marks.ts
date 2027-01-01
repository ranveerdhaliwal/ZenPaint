import { randomSource } from "./materials";
import { swatches } from "./journal";
import type { Painting } from "./library";
type Context = CanvasRenderingContext2D;

// A single physical mark on a 160 × 120 card. The same geometry is used in the poster.
export function mark(ctx: Context, p: Painting, garden = false) {
  const seed = parseInt((p.journal?.origin || p.id).slice(0, 8), 16);
  const rand = randomSource(seed),
    colors = swatches(p);
  if (!colors[0]) return;
  ctx.save();
  ctx.translate(80, 60);
  ctx.rotate((rand() - 0.5) * 0.32);
  if (garden) {
    const lean = rand() * 20 - 10,
      petals = 5 + Math.floor(rand() * 7);
    ctx.beginPath();
    ctx.moveTo(lean, 51);
    ctx.quadraticCurveTo(-lean, 36, 0, -14);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#536758";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = side === 1 ? "#586c57" : "#819678";
      ctx.beginPath();
      ctx.ellipse(
        side * 10,
        23 + side * 8,
        15,
        5,
        -side * 0.65,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.translate(0, -12);
    for (let i = 0; i < petals; i++) {
      ctx.rotate((2 * Math.PI) / petals);
      ctx.fillStyle = colors[i % Math.min(colors.length, 3)]!;
      for (let n = 0; n < 8; n++) {
        ctx.globalAlpha = 0.19;
        ctx.beginPath();
        ctx.ellipse(
          rand() * 4 - 2,
          -18,
          6 + rand() * 5,
          13 + rand() * 9,
          (rand() - 0.5) * 0.3,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#483f34";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9bc74";
    for (let i = 0; i < 20; i++) {
      ctx.rotate(2.4);
      ctx.fillRect(rand() * 8, 0, 2, 2);
    }
  } else {
    const medium = p.journal?.medium,
      ink = medium === "ink" || medium === "fountain",
      wet = medium === "watercolor" || medium === "glaze",
      powder =
        medium === "chalk" ||
        medium === "pastel" ||
        medium === "charcoal" ||
        medium === "crayon";
    const lift = rand() * 24 - 12;
    ctx.lineCap = wet ? "round" : "butt";
    if (powder) {
      for (let n = 0; n < 3400; n++) {
        const u = rand(),
          v = rand() + rand() - 0.9;
        ctx.globalAlpha = 0.2 + 0.65 * rand();
        ctx.fillStyle =
          colors[
            v < 0.25 ? 0 : v < 0.6 ? 1 % colors.length : 2 % colors.length
          ]!;
        ctx.fillRect(
          u * 120 - 60,
          Math.cos(4 * u) * 10 + v * 32,
          rand() * 2.4 + 0.5,
          rand() * 2 + 0.4,
        );
      }
    }
    for (let i = 0; i < (powder ? 18 : 190); i++) {
      const f = rand(),
        y = (f - 0.5) * (ink ? 35 : 55);
      const start = -60 + rand() * 12 + Math.abs(y) * 0.26,
        end = 60 - rand() * (ink ? 20 : 11);
      ctx.beginPath();
      ctx.moveTo(start, y + 13);
      ctx.bezierCurveTo(
        -17,
        y - 26 + lift,
        4,
        y + 14 + lift,
        end,
        ink ? y * 0.22 - 18 : y - 18,
      );
      ctx.strokeStyle =
        colors[
          f < 0.59 ? 0 : f < 0.88 ? 1 % colors.length : 2 % colors.length
        ]!;
      ctx.lineWidth = wet ? 6 + rand() * 8 : rand() * 2.3 + 0.3;
      ctx.globalAlpha = powder
        ? 0.15
        : wet
          ? 0.025 + rand() * 0.04
          : 0.24 + rand() * 0.62;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rand() < 0.6 ? "#fff9e7" : "#544739";
      ctx.fillRect(rand() * 100 - 50, rand() * 30 - 15, rand() * 1.5, 0.55);
    }
  }
  ctx.restore();
}
