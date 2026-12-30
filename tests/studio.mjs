import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium, firefox } from "playwright";
const browser = await (
  process.env.BROWSER === "firefox" ? firefox : chromium
).launch();
const errors = [];
await mkdir("test-results", { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1360, height: 820 },
    hasTouch: true,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("http://127.0.0.1:5186/");
  const sheet = page.locator("section canvas");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  const pixel = () =>
    sheet.evaluate((c) =>
      Array.from(
        c.getContext("2d").getImageData(c.width / 2, c.height / 2, 1, 1).data,
      ),
    );
  const shot = (name) =>
    page.screenshot({ path: "test-results/" + name + ".png" });
  await sheet.waitFor();
  await shot("start");

  const saved = async () => {
    await page
      .getByRole("dialog")
      .waitFor({ state: "detached", timeout: 4000 });
    await page
      .locator('[data-save="saved"]')
      .waitFor({ state: "attached", timeout: 5000 });
  };
  const exact = () => sheet.evaluate((c) => c.toDataURL());
  const brush = async (name) => {
    await page.getByRole("button", { name: /Brush library/ }).click();
    await page.getByLabel("Search brushes").fill(name);
    await click(name);
    await saved();
  };
  const download = async (format) => {
    await click("Export");
    const file = page.waitForEvent("download", { timeout: 5000 });
    await click("Export " + format);
    return (await file).path();
  };
  await saved();
  const example = await pixel();
  await click("New sheet");
  await page.getByLabel("Painting name").fill("Night study");
  await page.getByLabel("Width (px)").fill("4096");
  await page.getByLabel("Height (px)").fill("4096");
  assert.equal(
    await page.getByRole("button", { name: "Create canvas" }).isDisabled(),
    true,
  );
  await page.getByLabel("Width (px)").fill("1259");
  await page.getByLabel("Height (px)").fill("743");
  await click("Charcoal");
  await click("Create canvas");
  await saved();
  assert.notDeepEqual(await pixel(), example);
  for (const name of ["Gouache", "Ink", "Scratchboard", "Daisies", "Neon"]) {
    await brush(name);
    const before = await exact();
    const rect = await sheet.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    await page.mouse.move(x - 240, y + Math.sin(-4.8) * 70);
    await page.mouse.down();
    for (let i = -29; i <= 30; i++)
      await page.mouse.move(x + i * 8, y + 70 * Math.sin(i * 0.16));
    await page.mouse.up();
    const painted = await exact();
    assert.notEqual(painted === before, true, name);
    await click("Undo");
    assert.equal((await exact()) === before, true, "undo " + name);
    await click("Redo");
    assert.equal((await exact()) === painted, true, "redo " + name);
    await click("Eraser");
    await page.mouse.click(x, y);
    assert.notEqual((await exact()) === painted, true, "eraser " + name);
    await page.keyboard.press("Control+z");
    assert.equal((await exact()) === painted, true, "undo erase " + name);
    await click("Brush");
    await saved();
  }
  const painted = await exact();
  await page.reload();
  await saved();
  assert.equal((await exact()) === painted, true, "reloaded autosave");
  await page.getByRole("button", { name: "Brush library, Neon" }).waitFor();
  await click("Gallery");
  await page.getByRole("button", { name: "Open Night study" }).waitFor();
  await shot("gallery");
  await click("Open Evening light");
  await saved();
  assert.deepEqual(await pixel(), example);
  await click("Gallery");
  await click("Open Night study");
  await saved();
  assert.equal((await exact()) === painted, true, "gallery restore");
  await click("Gallery");
  await click("Rename Night study");
  await page.getByLabel("Painting name").fill("Sunrise");
  await click("Save name");
  await saved();
  await click("Gallery");
  await click("Duplicate Sunrise");
  await saved();
  assert.equal((await exact()) === painted, true, "duplicate");
  await click("Gallery");
  await click("Open Sunrise");
  await saved();
  await click("Gallery");
  await click("Delete Sunrise copy");
  await click("Delete");
  await page
    .getByRole("button", { name: "Open Sunrise copy" })
    .waitFor({ state: "detached" });
  await click("Close");
  await click("Hide tools");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal((await exact()) === painted, true, "after resize");
  const bytes = await readFile(await download("PNG"));
  assert.equal(bytes.subarray(1, 4).toString(), "PNG");
  assert.equal(bytes.readUInt32BE(16), 1259);
  assert.equal(bytes.readUInt32BE(20), 743);
  assert.equal(
    (await readFile(await download("JPEG"))).readUInt16BE(0),
    0xffd8,
  );
  const project = await download("ZenPaint project");
  await click("Gallery");
  await page.getByLabel("Project file").setInputFiles(project);
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 4000 });
  await saved();
  assert.equal((await exact()) === painted, true, "project import");
  await click("Next brush");
  await click("Previous brush");
  const b = await sheet.boundingBox();
  await page.touchscreen.tap(b.x + b.width * 0.25, b.y + b.height * 0.25);
  assert.notEqual((await exact()) === painted, true);
  await saved();
  await shot("phone");
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [667, 375],
    [820, 1120],
    [375, 812],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const clipped = await page.evaluate(() =>
      Array.from(document.querySelectorAll("button,input"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const target = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          );
          return (
            r.left < 0 ||
            r.right > innerWidth ||
            r.top < 0 ||
            r.bottom > innerHeight ||
            !el.contains(target)
          );
        })
        .map((el) => el.ariaLabel || el.textContent),
    );
    assert.deepEqual(clipped, [], width + "px: " + clipped);
  }

  const count = await page.evaluate(async () => {
    const { Sheet } = await import("/src/features/painting/sheet.ts");
    const { media, materials, initialTool } =
      await import("/src/features/painting/materials.ts");
    for (const m of media) {
      const c = document.createElement("canvas");
      c.width = 375;
      c.height = 235;
      const sheet = new Sheet(c, materials[m].dark, c.width, c.height);
      sheet.show();
      const start = c.toDataURL();
      const pt = (k) => ({
        x: 90 + k * 3,
        y: 105 + Math.sin(k * 0.12) * 27,
        t: k * 8,
        pressure: 0.75,
      });
      sheet.start(pt(0), initialTool(m), 1);
      for (let k = 1; k <= 67; k++) sheet.move(pt(k));
      const region = sheet.end();
      const painted = c.toDataURL();
      if (!region || painted === start) throw Error("Missing marks in " + m);
      sheet.history();
      if (c.toDataURL() !== start) throw Error("Undo failed in " + m);
      sheet.history(true);
      if (c.toDataURL() !== painted) throw Error("Redo failed in " + m);
    }
    return media.length;
  });
  assert.equal(count, 100);
  console.log("Verified", count, "brushes with undo and redo");
  // A newer save in this tab must not be overwritten by an older tab.
  const stale = await page.context().newPage();
  await stale.goto(page.url());
  await stale.locator('[data-save="saved"]').waitFor({ state: "attached" });
  await sheet.click({ position: { x: 95, y: 75 } });
  await saved();
  const newest = await exact();
  await stale.locator("section canvas").click({ position: { x: 70, y: 50 } });
  await stale.getByRole("alert").waitFor({ timeout: 4000 });
  await page.reload();
  await saved();
  assert.equal((await exact()) === newest, true, "conflicting write blocked");
  await stale.getByRole("button", { name: "Save a copy" }).click();
  await stale.locator('[data-save="saved"]').waitFor({ state: "attached" });
  await stale.close();
  const denied = await browser.newPage();
  await denied.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw Error("blocked");
      },
    });
  });
  await denied.goto("http://127.0.0.1:5186/");
  await denied.getByRole("alert").waitFor({ timeout: 4000 });
  await denied
    .getByRole("button", { name: "Export", exact: true })
    .first()
    .click();
  await denied
    .getByRole("button", { name: "Export PNG" })
    .waitFor({ timeout: 4000 });
  assert.deepEqual(errors, []);
  console.log(
    "Passed autosave, exact pixel recovery, gallery management, export, import, resize, touch and storage denial",
  );
} finally {
  await browser.close();
}
