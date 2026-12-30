import { clamp, type Point } from "./materials";
// Pointer-up carries zero pressure. Keep a pen release from widening the end.
export function pointFromEvent(
  sample: PointerEvent,
  rect: Pick<DOMRect, "left" | "top">,
  scale: number,
): Point {
  return {
    x: (sample.clientX - rect.left) * scale,
    y: (sample.clientY - rect.top) * scale,
    t: sample.timeStamp,
    pressure: sample.pointerType === "pen" ? clamp(sample.pressure) : null,
  };
}
export function smoothPoint(
  a: Point,
  p: Point,
  amount: number,
  scale: number,
): Point {
  const distance = Math.hypot(p.x - a.x, p.y - a.y);
  const f = amount ? 1 - Math.exp(-distance / (scale * amount * 0.24)) : 1;
  return { ...p, x: a.x + (p.x - a.x) * f, y: a.y + (p.y - a.y) * f };
}
