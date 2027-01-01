import { expect, it } from "vitest";
import { fresh } from "./library";
import { initialTool, paper } from "./materials";
import {
  frequent,
  timeline,
  painted,
  pigments,
  validEntry,
  season,
  isoDay,
} from "./journal";
import { localDay } from "./studies";

it("ranks actual pigment ahead of almost transparent paper edges", () => {
  const { image } = paper(80, 40, false);
  const copy = new ImageData(image.data.slice(), 80, 40);
  for (let i = 0; i < copy.data.length; i += 4) copy.data[i + 1]! -= 1;
  for (let i = 0; i < 80; i++) copy.data.set([25, 90, 145, 255], 4 * i);
  expect(pigments(copy, image)[0]).toBe("#195a91");
});
const blank = () => fresh(50, 20, "A", initialTool("ink"), false);
it("samples even a tiny neutral detail against either texture", () => {
  for (const dark of [true, false]) {
    const { image } = paper(300, 400, dark);
    const edited = new ImageData(image.data.slice(), 300, 400);
    expect(pigments(edited, image)).toEqual([]);
    edited.data.set([110, 110, 110, 255], 3228);
    expect(pigments(edited, image)).toEqual(["#6e6e6e"]);
  }
});
it("keeps dates across edits, excludes empty works and groups repeated restores by origin", () => {
  const a = blank(),
    b = blank();
  const day = localDay(new Date(2028, 1, 29));
  a.journal = painted(a, ["#aa0000"], "ink", day);
  b.journal = painted(b, ["#aa0000", "#eeeeee"], "ink", day);
  a.journal = painted(a, ["#ab0000"], "oil", day + 45);
  expect(a.journal.day).toBe(day);
  expect(isoDay(day)).toBe("2028-02-29");
  expect(season(day)).toBe("Dec – Feb");
  const copy = { ...a, id: crypto.randomUUID() };
  const list = timeline([blank(), copy, b, a]);
  expect(list.length).toBe(2);
  expect(list).toContain(a);
  expect(frequent(list)).toHaveLength(2);
  a.journal.hidden = true;
  expect(timeline([a, copy, b])).toEqual([b]);
  expect(validEntry({ ...b.journal, colors: ["invalid"] })).toBe(false);
  expect(validEntry({ ...b.journal, day: Infinity })).toBe(false);
});
