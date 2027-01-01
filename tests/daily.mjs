import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, firefox } from "playwright";
const browser = await (
  process.env.BROWSER === "firefox" ? firefox : chromium
).launch();
const base = "http://127.0.0.1:5186/";
const errors = [];
function controls(p) {
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const ready = async () => {
    await p.locator("dialog").waitFor({ state: "detached" });
    await p.locator('[data-save="saved"]').waitFor();
  };
  return { button, click, ready };
}
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const { button, click, ready } = controls(p);
  await p.goto(base);
  await ready();
  assert.equal(await p.getByText("Saved", { exact: true }).count(), 0);
  const result = await p.evaluate(async () => {
    const { Sheet } = await import("/src/features/painting/sheet.ts");
    const { studies, studyFor, localDay } =
      await import("/src/features/painting/studies.ts");
    for (const s of studies) {
      const img = new Image();
      img.src = "/studies/" + s.id + ".jpg";
      await img.decode();
      if (Math.abs(img.width / img.height - s.ratio) > 0.01)
        throw Error(s.title);
    }
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 180;
    const sheet = new Sheet(canvas, false, 300, 180);
    sheet.show();
    const sample = (x, y) =>
      Array.from(canvas.getContext("2d").getImageData(x, y, 1, 1).data);
    const paint = (x, y, xx, yy, color, blend = false, wetness = 100) => {
      sheet.start(
        { x, y, t: 0, pressure: null },
        { medium: "gouache", size: 55, color, erase: false, blend, wetness },
        1,
      );
      sheet.move({ x: xx, y: yy, t: 380, pressure: null });
      sheet.end();
    };
    paint(50, 90, 250, 90, "#ffff00");
    const yellow = sample(145, 90);
    paint(145, 20, 145, 165, "#0000ff");
    const mixed = sample(145, 90);
    sheet.history();
    const undo = sample(145, 90);
    sheet.history(true);
    const redo = sample(145, 90);
    sheet.history();
    paint(145, 20, 145, 165, "#0000ff", false, 0);
    const dry = sample(145, 90);
    paint(70, 90, 175, 90, "#ff0000", true);
    const blend = sample(145, 90);
    // Simulate drying by advancing the surface clock between strokes.
    const drySheet = new Sheet(canvas, false, 300, 180);
    const point = { x: 145, y: 90, t: 0, pressure: null };
    const dab = (color) => {
      drySheet.start(
        point,
        { medium: "gouache", size: 45, color, erase: false },
        1,
      );
      drySheet.end();
    };
    dab("#ffff00");
    const nativeNow = performance.now.bind(performance);
    try {
      performance.now = () => nativeNow() + 26000;
      dab("#0000ff");
    } finally {
      performance.now = nativeNow;
    }
    if (sample(145, 90)[2] < 210) throw Error("Pigment still wet after drying");
    return {
      yellow,
      mixed,
      undo,
      redo,
      dry,
      blend,
      unique: new Set(studies.map((s, i) => studyFor(localDay() + i).id)).size,
    };
  });
  console.log(result);
  assert.equal(result.unique, 14);
  assert.deepEqual(result.yellow, result.undo);
  assert.deepEqual(result.mixed, result.redo);
  assert.ok(
    result.mixed[1] > result.mixed[2] && result.mixed[1] > result.mixed[0],
  );
  assert.ok(result.dry[2] > result.dry[1]);
  assert.notDeepEqual(result.dry, result.blend);
  await click("Brush library, Gouache");
  await click("Favorite Ink");
  await click("Create brush");
  await p.getByLabel("Brush name").fill("Rain wash");
  await p.getByLabel("Opacity", { exact: true }).press("ArrowLeft");
  await click("Create brush");
  await ready();
  await button("Favorite brushes").hover();
  await click("Ink");
  await ready();
  await click("Favorite brushes");
  await click("Rain wash");
  await ready();
  await p.reload();
  await ready();
  await button("Brush library, Rain wash").waitFor();
  await click("Palettes");
  await click("Coast");
  await ready();
  await click("Color #78a9b7");
  await p.waitForFunction(() => {
    const selected = document.querySelector(
      'button[aria-label="Color #78a9b7"]',
    );
    const ring = selected.parentElement.querySelector("span");
    return (
      Math.abs(
        selected.getBoundingClientRect().x - ring.getBoundingClientRect().x,
      ) < 1
    );
  });
  await p.mouse.move(0, 0);
  await click("Daily painting");
  await click("Earlier painting");
  await click("Later painting");
  await click("Paint along");
  await ready();
  await click("Next step");
  await ready();
  const canvas = p.locator("section canvas");
  await canvas.click();
  await ready();
  const fingerprint = async (p) =>
    p.evaluate(async () => {
      const { openLibrary } = await import("/src/features/painting/library.ts");
      const db = await openLibrary();
      const { info, pixels } = await db.resume();
      db.close();
      const sig = async (bytes) =>
        Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        ).join(".");
      const canvas = document.querySelector("section canvas");
      const onscreen = canvas
        .getContext("2d")
        .getImageData(0, 0, canvas.width, canvas.height).data;
      return {
        width: info.width,
        height: info.height,
        stored: await sig(pixels.data),
        rendered: await sig(onscreen),
      };
    });
  const exact = await fingerprint(p);
  await p.reload();
  await ready();
  await p.getByText("Step 2 of 4").waitFor();
  await click("Enlarge reference");
  await click("Close");
  await ready();
  await click("Hide guide");
  await ready();
  await click("Show guide");
  await ready();
  await click("Gallery");
  await click("Backups");
  assert.match(
    await p.getByTestId("backup-privacy").innerText(),
    /private notes.*strokes/i,
  );
  const pending = p.waitForEvent("download");
  await click("Export gallery");
  const file = await (await pending).path();
  const q = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const fresh = controls(q);
  await q.goto(base);
  await fresh.ready();
  await fresh.click("Gallery");
  await fresh.click("Backups");
  const input = q.getByLabel("Gallery backup file");
  const data = await readFile(file);
  data[data.length - 1] ^= 1;
  await input.setInputFiles({
    name: "bad.zengallery",
    mimeType: "application/octet-stream",
    buffer: data,
  });
  await q.getByRole("alert").waitFor();
  assert.equal(await q.locator("article").count(), 1);
  await input.setInputFiles(file);
  const study = q.getByRole("button", { name: /Open Study .* restored/ });
  await study.waitFor({ timeout: 12000 });
  assert.equal(await q.locator("article").count(), 3);
  await study.click();
  await fresh.ready();
  assert.deepEqual(
    await fingerprint(q),
    exact,
    "lossless restored daily painting",
  );
  await q.getByText("Step 2 of 4").waitFor();
  await fresh.click("Favorite brushes");
  await fresh.click("Rain wash");
  await fresh.ready();
  await fresh.click("Daily painting");
  await fresh.click("Free paint");
  await fresh.ready();
  assert.equal(await q.getByText(/Step 1 of/).count(), 0);
  await fresh.button("Show guide").waitFor();
  await p.bringToFront();
  const checkpoints = await p.evaluate(async () => {
    const { openLibrary } = await import("/src/features/painting/library.ts");
    const { dailyBackup } = await import("/src/features/painting/backup.ts");
    const db = await openLibrary();
    await dailyBackup(db);
    await dailyBackup(db);
    const days = await db.snapshots();
    const first = days[0];
    const blob = await db.snapshot(first.day);
    await db.checkpoint(first.day, 999, blob);
    const original = (await db.snapshots())[0].count;
    await db.checkpoint(first.day + 1, first.count, blob);
    await db.checkpoint(first.day + 2, first.count, blob);
    const remaining = await db.snapshots();
    const evicted = !(await db.snapshot(first.day));
    db.close();
    return {
      count: days.length,
      original,
      remaining: remaining.length,
      evicted,
    };
  });
  assert.equal(checkpoints.count, 1);
  assert.notEqual(checkpoints.original, 999);
  assert.equal(checkpoints.remaining, 2);
  assert.ok(checkpoints.evicted);
  await click("Backups");
  await click("Backups");
  await p
    .getByRole("button", { name: /Restore .* ·/ })
    .first()
    .click();
  await p
    .getByRole("button", { name: /Open Evening light restored/ })
    .waitFor({ timeout: 12000 });
  assert.deepEqual(errors, []);
  console.log(
    "Passed daily rotation, image decode, wet mix, favorites, presets, guide, free paint, archive integrity, cross-profile restore and daily recovery.",
  );
} finally {
  await browser.close();
}
