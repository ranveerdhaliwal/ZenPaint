import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { initialTool, materials, type Tool, type Point } from "./materials";
import { Sheet } from "./sheet";
import { pointFromEvent } from "./input";
import s from "./Editor.module.css";

function render(
  canvas: HTMLCanvasElement,
  tool: Tool,
  editor: boolean,
  lines: Point[][] = [],
) {
  const sheet = new Sheet(
    canvas,
    materials[tool.medium].dark,
    canvas.width,
    canvas.height,
  );
  sheet.show();
  if (lines.length) {
    for (const points of lines) {
      sheet.start(points[0]!, tool, 1);
      for (const p of points.slice(1)) sheet.move(p);
      sheet.end();
    }
    return sheet;
  }
  const scale = canvas.width / 272;
  if (editor && materials[tool.medium].engine === "paint") {
    const start = { x: 112 * scale, y: 89 * scale, pressure: null, t: 0 };
    const color = tool.color === "#3e7472" ? "#dca34b" : "#3e7472";
    sheet.start(start, { ...initialTool("gouache"), size: 33, color }, scale);
    sheet.move({ ...start, x: 133 * scale, y: 17 * scale, t: 140 });
    sheet.end();
  }
  for (let j = 0; j <= 78; j++) {
    const t = j / 78,
      p = {
        x: (28 + 213 * t) * scale,
        y: (55 - Math.sin(t * 6.7) * 21) * scale,
        t: j * 9,
        pressure: 0.35 + 0.58 * Math.sin(t * Math.PI),
      };
    if (j) sheet.move(p);
    else sheet.start(p, tool, editor ? 1 : Math.min(1.3, 42 / tool.size));
  }
  sheet.end();
  return sheet;
}
const previews = new Map<string, string>();
export function sample(tool: Tool) {
  const cached = previews.get(tool.medium);
  if (cached && !tool.preset) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 272;
  canvas.height = 108;
  render(canvas, tool, false);
  const url = canvas.toDataURL();
  if (!tool.preset) previews.set(tool.medium, url);
  return url;
}
export function Preview({ tool }: { tool: Tool }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const active = useRef<number | null>(null);
  const sheet = useRef<Sheet | null>(null);
  function redraw() {
    sheet.current = render(ref.current!, tool, true, strokes.current);
  }
  useLayoutEffect(() => {
    redraw();
  }, [tool]);
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return pointFromEvent(
      e.nativeEvent,
      box,
      e.currentTarget.width / box.width,
    );
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    sheet.current?.end();
  }
  return (
    <div data-testid="preview" className={s.preview}>
      <canvas
        data-testid="brush-preview-canvas"
        ref={ref}
        width={408}
        height={162}
        aria-label="Test brush"
        onPointerDown={(e) => {
          if (active.current !== null || e.button !== 0) return;
          active.current = e.pointerId;
          const canvas = e.currentTarget;
          canvas.setPointerCapture(e.pointerId);
          if (!strokes.current.length) {
            sheet.current = new Sheet(
              canvas,
              materials[tool.medium].dark,
              canvas.width,
              canvas.height,
            );
            sheet.current.show();
          }
          if (strokes.current.length >= 16) {
            strokes.current.shift();
            redraw();
          }
          const p = point(e);
          strokes.current.push([p]);
          sheet.current!.start(p, tool, 1);
        }}
        onPointerMove={(e) => {
          if (active.current !== e.pointerId) return;
          const p = point(e);
          strokes.current.at(-1)!.push(p);
          sheet.current!.move(p);
        }}
        onPointerUp={end}
        onLostPointerCapture={end}
        onPointerCancel={end}
      />
      <div>
        <small>Try a stroke here</small>
        <button
          data-testid="preview-reset-preview"
          type="button"
          onClick={() => {
            strokes.current = [];
            redraw();
          }}
        >
          Reset preview
        </button>
      </div>
    </div>
  );
}
