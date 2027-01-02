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
    assert.deepEqual(
      await p
        .locator("button,input,canvas")
        .evaluateAll((els) =>
          els
            .filter((el) => !el.dataset.testid)
            .map((el) => el.outerHTML.slice(0, 90)),
        ),
      [],
    );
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
  await check(
    "failed copy retains the draft, export, undo and switch protection",
    async (p) => {
      await p.goto(url);
      await ready(p);
      await p.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args) {
          if (this.name === "gallery" && !window.allowSaves)
            throw new DOMException("Storage full", "QuotaExceededError");
          return put.apply(this, args);
        };
      });
      const before = await pixels(p);
      await p.locator("section canvas").click({ position: { x: 80, y: 78 } });
      await p.getByTestId("save-error").waitFor();
      const marked = await pixels(p);
      assert.ok(marked !== before);
      await btn(p, "Save a copy").click();
      await p.getByTestId("save-error").waitFor();
      await p.getByTestId("workspace-show").click();
      assert.match(
        await p.getByTestId("export-panel").innerText(),
        /^Evening light ·/,
      );
      const [file] = await Promise.all([
        p.waitForEvent("download", { timeout: 15000 }),
        btn(p, "Export ZenPaint project").click(),
      ]);
      await p.getByRole("dialog").waitFor({ state: "hidden" });
      assert.equal(file.suggestedFilename(), "Evening light.zenpaint");
      await btn(p, "New sheet").click();
      p.once("dialog", (d) => d.dismiss());
      await btn(p, "Create canvas").click();
      await p.getByTestId("panel-close").click();
      assert.ok((await pixels(p)) === marked);
      await btn(p, "Undo").click();
      assert.ok(
        (await pixels(p)) === before,
        "undo failed to recover initial pixels",
      );
      await btn(p, "Redo").click();
      await p.evaluate(() => (window.allowSaves = true));
      await btn(p, "Save a copy").click();
      await ready(p);
      await p.reload();
      await ready(p);
      assert.ok((await pixels(p)) === marked);
      await btn(p, "Gallery").click();
      await btn(p, "Open Evening light copy").waitFor();
      await btn(p, "Open Evening light").click();
      await p.getByRole("dialog").waitFor({ state: "hidden" });
      await ready(p);
      assert.ok(
        (await pixels(p)) === before,
        "reopening original should retain pixels",
      );
    },
  );
  await check("temporary favorites survive a canvas switch", async (p) => {
    await p.addInitScript((k) => localStorage.setItem(k, "{bad"), key);
    await p.goto(url);
    await ready(p);
    await p.getByTestId("favorites-favorite-brushes").click();
    await p.getByTestId("favorites-button").click();
    await btn(p, "New sheet").click();
    await btn(p, "Create canvas").click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await ready(p);
    await p.getByTestId("favorites-favorite-brushes").click();
    assert.match(await p.getByTestId("favorites-button").innerText(), /Unstar/);
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), "{bad");
  });
  await check(
    "failed note survives Escape and refused navigation until explicit discard",
    async (p) => {
      await p.goto(url);
      await ready(p);
      await btn(p, "Gallery").click();
      await p.getByTestId("gallery-details").click();
      await p.getByTestId("journal-details").click();
      const peer = await p.context().newPage();
      await peer.goto(url);
      await ready(peer);
      await peer
        .locator("section canvas")
        .click({ position: { x: 80, y: 78 } });
      await ready(peer);
      await p.getByTestId("journal-note").fill("keep my draft");
      await p.getByTestId("journal-save").click();
      await p.getByTestId("journal-error").waitFor();
      p.once("dialog", (d) => d.dismiss());
      await p.keyboard.press("Escape");
      assert.ok(await p.getByTestId("journal-note").isVisible());
      p.once("dialog", (d) => d.dismiss());
      await p.getByTestId("panel-close").click();
      assert.equal(
        await p.getByTestId("journal-note").inputValue(),
        "keep my draft",
      );
      p.once("dialog", (d) => d.accept());
      await p.getByTestId("panel-close").click();
      await p.getByRole("dialog").waitFor({ state: "hidden" });
    },
  );
  await check("closing Gallery cancels a slow open", async (p) => {
    await p.goto(url);
    await ready(p);
    await btn(p, "New sheet").click();
    await p.getByTestId("new-sheet-name").fill("Do not replace");
    await btn(p, "Create canvas").click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await ready(p);
    await btn(p, "Gallery").click();
    await p.evaluate(() => {
      const keys = IDBObjectStore.prototype.getAllKeys;
      IDBObjectStore.prototype.getAllKeys = function (...args) {
        const request = keys.apply(this, args);
        if (this.name === "tiles") {
          IDBObjectStore.prototype.getAllKeys = keys;
          request.addEventListener("success", (event) => {
            event.stopImmediatePropagation();
            window.release = () => request.onsuccess(event);
          });
        }
        return request;
      };
    });
    await btn(p, "Open Evening light").click();
    await p.waitForFunction(() => typeof window.release === "function");
    await p.getByTestId("panel-close").click();
    await p.locator("section canvas").click({ position: { x: 80, y: 78 } });
    await ready(p);
    const image = await pixels(p);
    await p.evaluate(async () => {
      window.release();
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    await ready(p);
    assert.ok((await pixels(p)) === image);
  });
  await check(
    "duplicate uses the same revision for title and pixels",
    async (p) => {
      await p.goto(url);
      await ready(p);
      const peer = await p.context().newPage();
      await peer.goto(url);
      await ready(peer);
      await btn(p, "Gallery").click();
      await p.getByTestId("gallery-duplicate").waitFor();
      await peer
        .locator("section canvas")
        .click({ position: { x: 80, y: 78 } });
      await ready(peer);
      const updated = await pixels(peer);
      await btn(peer, "Gallery").click();
      await peer.getByTestId("gallery-edit").click();
      await peer.getByTestId("gallery-title").fill("Renamed");
      await peer.getByTestId("gallery-save-name").click();
      await ready(peer);
      await p.getByTestId("gallery-duplicate").click();
      await p.getByRole("dialog").waitFor({ state: "hidden" });
      await ready(p);
      assert.ok((await pixels(p)) === updated);
      await btn(p, "Gallery").click();
      await btn(p, "Open Renamed copy").waitFor();
    },
  );
  await check(
    "save alert leaves the canvas and controls accessible",
    async (p) => {
      await p.addInitScript(() =>
        Object.defineProperty(window, "indexedDB", {
          get() {
            throw Error("Storage blocked");
          },
        }),
      );
      await p.goto(url);
      await p.getByTestId("save-error").waitFor();
      for (const [width, height] of [
        [568, 320],
        [320, 720],
        [844, 390],
        [1360, 840],
      ]) {
        await p.setViewportSize({ width, height });
        const result = await p.getByTestId("save-error").evaluate((alert) => {
          const r = alert.getBoundingClientRect();
          const canvas = document
            .querySelector("section canvas")
            .getBoundingClientRect();
          const toolbar = document
            .querySelector('[role="toolbar"]')
            .getBoundingClientRect();
          return (
            r.top >= canvas.bottom &&
            r.bottom <= toolbar.top &&
            canvas.height > 50 &&
            r.left >= 0 &&
            r.right <= innerWidth
          );
        });
        assert.ok(result, "alert overlapping at " + width);
      }
    },
  );
  await check(
    "undo preserves an older painting’s journal when it has no replay",
    async (p) => {
      await p.goto(url);
      await ready(p);
      await p.evaluate(async () => {
        const { openLibrary } =
          await import("/src/features/painting/library.ts");
        const db = await openLibrary();
        const { info } = await db.resume();
        await db.annotate(info, {
          origin: info.id,
          day: 19700,
          colors: ["#123456"],
          featured: "#123456",
          note: "Legacy entry",
        });
        db.close();
      });
      await p.reload();
      await ready(p);
      await p
        .getByTestId("painting-canvas")
        .click({ position: { x: 80, y: 78 } });
      await ready(p);
      await btn(p, "Undo").click();
      await ready(p);
      await btn(p, "Gallery").click();
      await p.getByTestId("gallery-year").click();
      await p.getByTestId("journal-entry").click();
      assert.equal(
        await p.getByTestId("painting-note").textContent(),
        "Legacy entry",
      );
      await p.getByRole("button", { name: "Color #123456" }).waitFor();
    },
  );
  await check(
    "damaged replay blocks gallery downloads and leaves other projects exportable",
    async (p) => {
      await p.goto(url);
      await ready(p);
      await p.evaluate(async () => {
        const { openLibrary, fresh } =
          await import("/src/features/painting/library.ts");
        const db = await openLibrary();
        const { info } = await db.resume();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        const bad = fresh(64, 64, "Torn paper", info.tool, false);
        await db.save(bad, canvas, undefined, false, {
          base: "paper",
          lines: [new Blob(['{"tool":\n'])],
        });
        await db.select(info.id);
        db.close();
      });
      const downloads = [];
      p.on("download", (file) => downloads.push(file.suggestedFilename()));
      await btn(p, "Gallery").click();
      await btn(p, "Backups").click();
      const error = p.getByTestId("gallery-error");
      await error.waitFor({ timeout: 12000 });
      assert.match(await error.innerText(), /Torn paper/);
      await btn(p, "Export gallery").click();
      await p
        .locator('[data-testid="gallery-backup"]:enabled')
        .waitFor({ timeout: 12000 });
      assert.match(await error.innerText(), /Torn paper/);
      assert.deepEqual(downloads, []);
      assert.equal(await p.getByTestId("gallery-recover").count(), 0);
      await btn(p, "Open Evening light").click();
      await btn(p, "Export").click();
      const [file] = await Promise.all([
        p.waitForEvent("download", { timeout: 15000 }),
        btn(p, "Export ZenPaint project").click(),
      ]);
      assert.equal(file.suggestedFilename(), "Evening light.zenpaint");
      assert.deepEqual(downloads, ["Evening light.zenpaint"]);
    },
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
