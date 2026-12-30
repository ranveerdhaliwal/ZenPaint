import { materials, initialTool, type Tool, type Medium } from "./materials";
export const tips = ["Round", "Chisel", "Square", "Bristle"] as const;
export const liquids = new Set<Medium>([
  "gouache",
  "oil",
  "watercolor",
  "glaze",
  "acrylic",
]);
// The editor and imported brush validation use the same limits.
export const ranges = {
  size: ["Size", 1, 100, 38, " px"],
  opacity: ["Opacity", 1, 100, 100, "%"],
  pressure: ["Pen pressure", 0, 100, 100, "%"],
  grain: ["Paper grain", 0, 200, 100, "%"],
  wetness: ["Wet mix", 0, 100, 0, "%"],
  spacing: ["Spacing", 3, 200, 100, "%"],
  smoothing: ["Smoothing", 0, 100, 0, "%"],
  softness: ["Softness", 0, 100, 12, "%"],
  angle: ["Angle", 0, 180, 0, "°"],
  squash: ["Roundness", 10, 100, 100, "%"],
  scatter: ["Scatter", 0, 100, 0, "%"],
  variation: ["Size jitter", 0, 100, 0, "%"],
  taper: ["Start taper", 0, 100, 0, "%"],
} as const;
export type Dial = keyof typeof ranges;
export const dials = Object.keys(ranges) as Dial[];
export function value(tool: Tool, key: Dial) {
  if (key === "wetness")
    return tool.wetness ?? (liquids.has(tool.medium) && !tool.tip ? 80 : 0);
  return tool[key] ?? ranges[key][3];
}
export function controls(tool: Tool) {
  const m = tool.medium,
    path = materials[m].engine === "path";
  const main: Dial[] = ["size", "opacity"];
  if (!["pixel", "tile", "quilt"].includes(m)) main.push("pressure");
  main.push("smoothing");
  const stroke: Dial[] = [];
  if (tool.tip) stroke.push("spacing", "scatter", "variation", "taper");
  else if (
    path &&
    ![
      "mirror",
      "kaleido",
      "rosette",
      "rainbow",
      "music",
      "contour",
      "sketch",
    ].includes(m)
  )
    stroke.push("spacing");
  const paint: Dial[] = path ? [] : ["grain", "wetness"];
  const shape: Dial[] = tool.tip ? ["softness", "squash", "angle"] : [];
  return { main, stroke, shape, paint };
}
function tipShape(tip: NonNullable<Tool["tip"]>) {
  return {
    tip,
    squash: tip === "Chisel" ? 25 : 100,
    angle: tip === "Chisel" ? 35 : 0,
  };
}
export function startTip(tip: NonNullable<Tool["tip"]>, color: string): Tool {
  return {
    ...initialTool("gouache"),
    color,
    spacing: 10,
    grain: 50,
    ...tipShape(tip),
    softness: 12,
  };
}
export function changeTip(tool: Tool, tip: NonNullable<Tool["tip"]>): Tool {
  return { ...tool, ...tipShape(tip) };
}
