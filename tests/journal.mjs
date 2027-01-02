import { chromium, firefox } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
await mkdir("test-results", { recursive: true });
const browser = await (
  process.env.BROWSER === "firefox" ? firefox : chromium
).launch();
const errors = [];
try {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1360, height: 840 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const id = (k) => p.getByTestId(k);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const ready = async () => {
    await id("panel").waitFor({ state: "detached" });
    await p.locator('[data-save="saved"]').waitFor();
  };
  const canvas = p.locator("section canvas");
  const journal = async () => {
    await click("Gallery");
    await id("gallery-year").tap();
    await id("journal").waitFor();
  };
  const shot = async (name) => {
    assert.deepEqual(
      await p
        .locator("button,input,select,textarea,canvas,progress,[role=alert]")
        .evaluateAll((els) =>
          els
            .filter((el) => !el.dataset.testid)
            .map((el) => el.outerHTML.slice(0, 90)),
        ),
      [],
    );
    await p.waitForFunction(() =>
      [...document.querySelectorAll('[data-testid="journal-mark"]')].every(
        (c) => {
          const { top, bottom } = c.getBoundingClientRect();
          return bottom <= 0 || top >= window.innerHeight || c.width > 1;
        },
      ),
    );
    await p.screenshot({ path: "test-results/" + name + ".png" });
  };
  const draw = async (i) => {
    const r = await canvas.boundingBox();
    await p.mouse.move(r.x + 0.2 * r.width, r.y + 0.5 * r.height);
    await p.mouse.down();
    for (let k = 1; k <= 18; k++)
      await p.mouse.move(
        r.x + (0.2 + 0.032 * k) * r.width,
        r.y + (0.5 + 0.21 * Math.sin(i + k * 0.32)) * r.height,
      );
    await p.mouse.up();
    await ready();
  };
  await p.goto("http://127.0.0.1:5186/");
  await ready();
  await journal();
  await id("journal-empty").waitFor();
  await id("panel-close").click();
  await click("New sheet");
  await id("new-sheet-name").fill("Sea glass");
  await id("new-sheet-width").fill("520");
  await id("new-sheet-height").fill("370");
  await click("Create canvas");
  await ready();
  await draw(1);
  await click("Undo");
  await ready();
  await journal();
  await id("journal-empty").waitFor();
  await id("panel-close").click();
  await click("Redo");
  await ready();
  await click("Palettes");
  await click("Orchard");
  await ready();
  await id("swatches-select").nth(4).tap();
  await draw(3);
  await journal();
  await id("journal-entry").click();
  await id("journal-details").click();
  await id("journal-note").fill("An afternoon by the sea");
  await id("journal-collection").fill("Coast");
  await id("journal-date").fill("2025-03-25");
  await id("journal-favorite").click();
  await id("journal-save").click();
  await id("painting-note").waitFor();
  await id("panel-close").click();
  await ready();
  function inspectProject(data) {
    const end = data.indexOf(10);
    const header = JSON.parse(data.subarray(0, end).toString());
    assert.equal(header.version, 2);
    assert.equal(header.journal.note, "An afternoon by the sea");
    assert.equal(header.journal.collection, "Coast");
    const after = end + 1 + header.pngSize;
    const lines = data
      .subarray(after + (typeof header.base === "number" ? header.base : 0))
      .toString()
      .trim()
      .split("\n");
    assert.equal(lines.length, 2);
    for (const line of lines) assert.ok(JSON.parse(line).points.length > 1);
    return data.subarray(end + 1, after);
  }
  let png;
  for (const format of ["ZenPaint project", "PNG", "JPEG"]) {
    await click("Export");
    assert.match(
      await id("project-privacy").innerText(),
      /private notes.*strokes.*starting image/is,
    );
    assert.equal(
      await p
        .getByRole("button", { name: "Export ZenPaint project" })
        .getAttribute("aria-describedby"),
      "project-privacy",
    );
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      click("Export " + format),
    ]);
    const data = await readFile(await file.path());
    if (format === "ZenPaint project") png = inspectProject(data);
    if (format === "PNG") assert.ok(png.equals(data));
    if (format === "JPEG") assert.equal(data.readUInt16BE(0), 0xffd8);
    assert.equal(
      data.includes("An afternoon by the sea"),
      format === "ZenPaint project",
    );
    await ready();
  }
  await click("Gallery");
  await id("gallery-expand").click();
  assert.equal(
    await id("gallery-backup").getAttribute("aria-describedby"),
    "backup-privacy",
  );
  assert.match(
    await id("backup-privacy").innerText(),
    /private notes.*strokes.*starting images.*hidden/is,
  );
  const [backup] = await Promise.all([
    p.waitForEvent("download"),
    id("gallery-backup").click(),
  ]);
  const archive = await readFile(await backup.path());
  let offset = 68 + archive.readUInt32BE(0);
  const index = JSON.parse(archive.subarray(68, offset).toString());
  assert.equal(index.format, "zenpaint-gallery-1");
  assert.equal(index.entries.length, 2);
  const entries = index.entries.map(({ size }) => {
    const blob = archive.subarray(offset, offset + size);
    offset += size;
    return blob;
  });
  assert.equal(offset, archive.length);
  const privateEntries = entries.filter((data) =>
    data.includes("An afternoon by the sea"),
  );
  assert.equal(privateEntries.length, 1);
  assert.ok(inspectProject(privateEntries[0]).equals(png));
  await id("panel-close").click();
  await ready();
  await journal();
  await id("journal-entry").click();
  await id("painting-note").waitFor();
  await id("journal-again").click();
  await ready();
  await draw(4);
  await p.reload();
  await ready();
  await journal();
  await id("journal-entry").nth(1).waitFor();
  await shot("year");
  async function video(action) {
    if (action === "Timelapse") {
      assert.equal(
        await id("player-save").getAttribute("aria-describedby"),
        "timelapse-privacy",
      );
      assert.match(
        await id("timelapse-privacy").innerText(),
        /starting image.*painted over/i,
      );
    }
    const [download] = await Promise.all([
      p.waitForEvent("download", { timeout: 15000 }),
      id("player-save").click(),
    ]);
    const clip = await readFile(await download.path());
    assert.ok(!clip.includes("An afternoon by the sea"));
    assert.ok(clip.byteLength > 1000);
    const result = await p.evaluate(
      async ([base64, type]) => {
        const tag = document.createElement("video");
        tag.muted = true;
        tag.src = "data:video/" + type + ";base64," + base64;
        await tag.play();
        await new Promise((resolve, reject) => {
          tag.onended = resolve;
          tag.onerror = reject;
          setTimeout(() => reject(Error("Playback timeout")), 12000);
        });
        return [tag.videoWidth, tag.videoHeight, tag.currentTime];
      },
      [clip.toString("base64"), download.suggestedFilename().split(".").pop()],
    );
    assert.deepEqual(result.slice(0, 2), [1920, 1080]);
    assert.ok(result[2] > 0.15);
    console.log(action, clip.length, result);
  }
  await id("journal-exhibition").click();
  await id("player-pause").click();
  await id("player-pause").click();
  await shot("exhibition");
  await id("player-close").click();
  await id("journal-recap").click();
  await id("player-speed").selectOption("2");
  await video("Recap");
  await id("player-close").click();
  await id("journal-entry").first().click();
  await id("journal-replay").click();
  await id("player-speed").selectOption("2");
  await video("Timelapse");
  await id("player-close").click();
  await id("journal-back").click();
  await id("journal-filter").click();
  await id("journal-scope").selectOption("star");
  assert.equal(await id("journal-entry").count(), 1);
  await id("journal-recap").click();
  await video("One painting");
  await id("player-close").click();
  await id("journal-reset").click();
  await id("journal-period").selectOption("2025");
  assert.equal(await id("journal-entry").count(), 1);
  await id("journal-period").selectOption("2025-03");
  assert.equal(await id("journal-entry").count(), 1);
  await id("journal-period").selectOption("Mar – May");
  assert.ok((await id("journal-entry").count()) >= 1);
  await id("journal-filter").click();
  await id("journal-entry").first().click();
  await id("journal-color").first().click();
  assert.ok((await id("journal-entry").count()) >= 1);
  await id("journal-reset").click();
  await id("journal-filter").click();
  for (const width of [320, 390, 639, 640, 768, 1023, 1024, 1360]) {
    await p.setViewportSize({ width, height: 800 });
    for (const mode of ["Mosaic", "Garden", "Sketchbook", "Color"]) {
      await id("journal-view").selectOption(mode);
      const bounds = await id("journal").evaluate((j) => {
        const el = j.parentElement,
          q = el.getBoundingClientRect(),
          r = j.getBoundingClientRect(),
          css = getComputedStyle(el);
        return [
          el.scrollWidth - el.clientWidth,
          Math.abs(q.right - r.right - (r.left - q.left)),
          Math.abs(parseFloat(css.paddingLeft) - (r.left - q.left)),
        ];
      });
      assert.ok(
        bounds.every((v) => v <= 1),
        JSON.stringify({ width, mode, bounds }),
      );
    }
    if (width === 390) await shot("journal-mobile");
  }
  await id("journal-entry").first().click();
  assert.equal(
    await id("painting-note").textContent(),
    "An afternoon by the sea",
  );
  await id("journal-compare").selectOption({ index: 1 });
  assert.equal(await id("journal-open").count(), 2);
  await shot("comparison");
  await id("journal-export").click();
  await id("keepsake-seal").fill("RD");
  await id("keepsake-labels").click();
  await id("poster-preview").waitFor();
  await shot("keepsakes");
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    id("poster-download").click(),
  ]);
  const bytes = await readFile(await download.path());
  assert.equal(bytes.readUInt32BE(16), 3840);
  assert.equal(bytes.readUInt32BE(20), 2160);
  assert.ok(!bytes.includes("An afternoon by the sea"));
  await p.evaluate(() => {
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node.tagName === "IFRAME")
            node.contentWindow.print = () => {
              window.printed =
                node.contentDocument.querySelectorAll("figure img").length;
              node.contentWindow.dispatchEvent(new Event("afterprint"));
            };
    }).observe(document.body, { childList: true });
  });
  await id("print-sketchbook").click();
  await p.waitForFunction(() => window.printed === 2);
  await id("keepsake-back").click();
  await id("journal-compare").selectOption("");
  await id("journal-export").click();
  await id("keepsake-seal").fill("RD");
  const [signed] = await Promise.all([
    p.waitForEvent("download"),
    id("signed-download").click(),
  ]);
  const stamp = await readFile(await signed.path());
  assert.ok(!stamp.includes("An afternoon by the sea"));
  assert.equal(stamp.readUInt32BE(16), 520);
  assert.equal(stamp.readUInt32BE(20), 370);
  await id("keepsake-back").click();
  await id("reuse-palette").tap();
  await ready();
  await click("Palettes");
  await p.getByText("From my paintings").waitFor();
  await id("panel-close").click();
  await click("Daily painting");
  await id("daily-borrow").click();
  await id("daily-free-paint").click();
  await ready();
  await draw(2);
  await click("Daily painting");
  await id("daily-revisit").click();
  await id("journal-again").click();
  await ready();
  await draw(6);
  await click("Daily painting");
  await id("daily-revisit").click();
  await id("journal-previous").click();
  assert.equal(await id("journal-open").count(), 2);
  await id("panel-close").click();
  await click("Gallery");
  await id("gallery-item").first().waitFor();
  await shot("gallery-final");
  await p.setViewportSize({ width: 320, height: 740 });
  await shot("gallery-small");
  await id("gallery-year").click();
  await id("journal-view").selectOption("Garden");
  await shot("garden");
  await id("journal-export").click();
  await id("keepsake-size").selectOption("Phone wallpaper");
  await id("poster-preview").waitFor();
  await shot("wallpaper");
  const start = Date.now();
  const [wallpaper] = await Promise.all([
    p.waitForEvent("download", { timeout: 15000 }),
    id("poster-download").click(),
  ]);
  console.log("Wallpaper export ms", Date.now() - start);
  const file = await readFile(await wallpaper.path());
  assert.ok(!file.includes("An afternoon by the sea"));
  assert.equal(file.readUInt32BE(16), 1440);
  assert.equal(file.readUInt32BE(20), 3200);
  assert.deepEqual(errors, []);
  console.log(
    "Passed journal history, gallery views, date, notes, filtering, comparison, palette reuse and responsive geometry",
  );
} finally {
  await browser.close();
}
