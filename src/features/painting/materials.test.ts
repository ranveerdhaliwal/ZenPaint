import { describe, it, expect } from "vitest";
import { dynamics, media, randomSource, type Tool } from "./materials";
const tool: Tool = { medium: "ink", size: 20, erase: false, color: "#332244" };
describe("brush dynamics", () => {
  it("thins faster strokes most noticeably in ink", () => {
    const [paint, ink, cut] = media.map((medium) => {
      const t = { ...tool, medium };
      return dynamics(t, 0.1, null) - dynamics(t, 2, null);
    });
    expect(ink!).toBeGreaterThan(paint!);
    expect(paint!).toBeGreaterThan(cut!);
  });
  it("uses real stylus pressure and keeps erasing predictable", () => {
    for (const medium of media) {
      const t = { ...tool, medium };
      expect(dynamics(t, 1, 0.85)).toBeGreaterThan(dynamics(t, 1, 0.15));
      expect(dynamics({ ...t, erase: true }, 1.5, 0.1)).toBe(1);
    }
  });
  it("keeps paper grain repeatable across sheets", () => {
    const a = randomSource(479),
      b = randomSource(479);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });
});
