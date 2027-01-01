import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
const browser = await (
  process.env.BROWSER === "firefox" ? firefox : chromium
).launch();
const url = "http://127.0.0.1:5186/";
const errors = [];
const key = "zenpaint.brushes.1";
const ready = (p) =>
  p.locator('[data-save="saved"]').waitFor({ state: "attached" });
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const pixels = (p) =>
  p.locator("section canvas").evaluate((c) => c.toDataURL());
async function check(name, fn) {
  const context = await browser.newContext({
    hasTouch: true,
    reducedMotion: "reduce",
  });
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  const p = await context.newPage();
  p.setDefaultTimeout(4500);
  try {
    await fn(p);
    console.log("Passed", name);
  } catch (e) {
    errors.push(name + " " + e.message.slice(0, 350));
  } finally {
    await context.close();
  }
}
try {
  await check("studio layout", async (p) => {
    await p.goto(url);
    await ready(p);
    for (const [width, height] of [
      [320, 720],
      [390, 800],
      [639, 800],
      [640, 800],
      [768, 1024],
      [1023, 800],
      [1024, 800],
      [1360, 860],
      [568, 320],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      const report = await p.getByRole("toolbar").evaluate((dock) => {
        const r = dock.getBoundingClientRect(),
          style = getComputedStyle(dock);
        const controls = [
          ...document.querySelectorAll(
            "header button,footer button,footer label,main>button",
          ),
        ].filter((b) => b.offsetWidth);
        const clipped = controls
          .filter((b) => {
            const q = b.getBoundingClientRect();
            return (
              q.x < 0 ||
              q.right > innerWidth + 1 ||
              q.bottom > innerHeight + 1 ||
              !b.contains(
                document.elementFromPoint(
                  q.x + q.width / 2,
                  q.y + q.height / 2,
                ),
              )
            );
          })
          .map((b) => b.ariaLabel || b.title || b.innerText);
        const kids = Array.from(dock.children, (c) =>
          c.getBoundingClientRect(),
        );
        return {
          clipped,
          insets: [
            Math.min(...kids.map((k) => k.top)) - r.top - 1,
            r.bottom - Math.max(...kids.map((k) => k.bottom)) - 1,
            Math.min(...kids.map((k) => k.left)) - r.left - 1,
            r.right - Math.max(...kids.map((k) => k.right)) - 1,
          ].map(Math.round),
          gap: style.gap,
        };
      });
      console.log(width, report);
      if (
        report.clipped.length ||
        Math.abs(report.insets[0] - report.insets[1]) > 1 ||
        Math.abs(report.insets[2] - report.insets[3]) > 1
      )
        errors.push("dock " + width);
    }
  });
  await check("corrupt favorites, gallery export and recovery", async (p) => {
    await p.addInitScript((key) => localStorage.setItem(key, "{bad"), key);
    await p.goto(url);
    await ready(p);
    await p.getByText(/Saved brushes could not/).waitFor();
    await p.getByTestId("favorites-favorite-brushes").tap();
    await p.getByTestId("favorites-button").tap();
    await p.getByText(/Brush changes are temporary/).waitFor();
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), "{bad");
    await btn(p, "Gallery").click();
    await btn(p, "Backups").click();
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      btn(p, "Export gallery").click(),
    ]);
    assert.ok(download.suggestedFilename().endsWith(".zengallery"));
    p.once("dialog", (d) => d.accept());
    await p
      .locator('input[accept=".zengallery"]')
      .setInputFiles(await download.path());
    await p.getByRole("article").nth(1).waitFor();
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), "{bad");
  });
  await check("failed hydration does not write a replacement", async (p) => {
    await p.goto(url);
    await ready(p);
    await p.evaluate(async () => {
      const { openLibrary } = await import("/src/features/painting/library.ts");
      const db = await openLibrary();
      await db.select("missing");
      db.close();
    });
    await p.reload();
    await p.locator("section canvas").waitFor();
    await p.locator('[data-save="saved"],[data-save="error"]').waitFor();
    assert.deepEqual(
      await p.evaluate(async () => {
        const { openLibrary } =
          await import("/src/features/painting/library.ts");
        const db = await openLibrary();
        const result = [
          (await db.list()).length,
          await db.resume().then(
            () => true,
            () => false,
          ),
        ];
        db.close();
        return result;
      }),
      [1, false],
    );
  });
  await check("reopening the original from a conflicted copy", async (p) => {
    await p.goto(url);
    await ready(p);
    const peer = await p.context().newPage();
    await peer.goto(url);
    await ready(peer);
    await peer.locator("section canvas").click({ position: { x: 30, y: 30 } });
    await ready(peer);
    const latest = await pixels(peer);
    await p.locator("section canvas").click({ position: { x: 75, y: 65 } });
    await btn(p, "Save a copy").click();
    await ready(p);
    const copy = await pixels(p);
    await btn(p, "Gallery").click();
    await btn(p, "Open Evening light").click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    assert.ok((await pixels(p)) === latest && latest !== copy);
  });
  await check("stale brush favorite cannot replace another tab", async (p) => {
    await p.goto(url);
    await ready(p);
    const peer = await p.context().newPage();
    await peer.goto(url);
    await ready(peer);
    await peer.getByTestId("favorites-favorite-brushes").click();
    await peer.getByTestId("favorites-button").click();
    await p.waitForFunction((k) => !!localStorage.getItem(k), key);
    const stored = await p.evaluate((k) => localStorage.getItem(k), key);
    await btn(p, "Next brush").click();
    await p.getByTestId("favorites-favorite-brushes").click();
    await p.getByTestId("favorites-button").click();
    await p.getByTestId("brush-warning").waitFor();
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), stored);
  });
  await check(
    "annotating newer work never authorizes a stale canvas to replace it",
    async (p) => {
      await p.goto(url);
      await ready(p);
      const peer = await p.context().newPage();
      await peer.goto(url);
      await ready(peer);
      await peer
        .locator("section canvas")
        .click({ position: { x: 35, y: 40 } });
      await ready(peer);
      const latest = await pixels(peer);
      await btn(p, "Gallery").click();
      await p.getByTestId("gallery-details").click();
      await p.getByTestId("journal-details").click();
      await p.getByTestId("journal-note").fill("Keep the newer stroke");
      await p.getByTestId("journal-save").click();
      await p.getByTestId("painting-note").waitFor();
      await p.getByTestId("panel-close").click();
      await p.locator("section canvas").click({ position: { x: 110, y: 50 } });
      await p.getByTestId("save-error").waitFor({ timeout: 1800 });
      await peer.reload();
      await ready(peer);
      assert.ok((await pixels(peer)) === latest);
    },
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
