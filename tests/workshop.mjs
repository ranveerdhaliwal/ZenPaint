import assert from "node:assert/strict";
import { chromium, firefox } from "playwright";
const engine = process.env.BROWSER === "firefox" ? firefox : chromium;
const browser = await engine.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 1160, height: 780 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.url());
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const ready = async () => {
    await p.locator("dialog").waitFor({ state: "detached" });
    await p.locator('[data-save="saved"]').waitFor();
  };
  await p.clock.setFixedTime(new Date("2027-03-12T12:00:00Z"));
  await p.goto("http://127.0.0.1:5186/");
  await ready();
  const tip = p.getByRole("tooltip");
  await button("Blend").hover();
  await tip.waitFor();
  assert.match(await tip.innerText(), /mix colors/);
  await p.keyboard.press("Escape");
  await tip.waitFor({ state: "detached" });
  await button("Brush").focus();
  await p.keyboard.press("Tab");
  await tip.waitFor();
  await p.mouse.move(20, 180);
  await click("New sheet");
  await click("Landscape");
  await click("Create canvas");
  await ready();
  if (engine === chromium) {
    const cdp = await p.context().newCDPSession(p);
    const bounds = await button("Blend").boundingBox();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: bounds.x + 10, y: bounds.y + 10 }],
    });
    await tip.waitFor();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    assert.equal(await button("Brush").getAttribute("aria-pressed"), "true");
    const canvas = p.locator("section canvas"),
      rect = await canvas.boundingBox();
    const mark = async (force, y) => {
      const send = (type, x) =>
        cdp.send("Input.dispatchMouseEvent", {
          type,
          x: rect.x + x * rect.width,
          y: rect.y + rect.height * y,
          button: "left",
          buttons: type === "mouseReleased" ? 0 : 1,
          pointerType: "pen",
          force,
        });
      await send("mousePressed", 0.25);
      for (let i = 1; i <= 15; i++) await send("mouseMoved", 0.25 + i / 30);
      await send("mouseReleased", 0.75);
      await ready();
    };
    await mark(0.15, 0.25);
    await mark(0.9, 0.75);
    const thickness = await canvas.evaluate((c) => {
      const line = c
        .getContext("2d")
        .getImageData(c.width / 2, 0, 1, c.height).data;
      const counts = [0, 0];
      for (let y = 0; y < c.height; y++)
        if (line[y * 4 + 1] < 200) counts[y >= c.height / 2 ? 1 : 0]++;
      return counts;
    });
    assert.ok(
      thickness[1] > thickness[0] * 1.5 && thickness[0] > 0,
      String(thickness),
    );
    console.log("Pen stroke pixel widths", thickness);
  }
  await button("Eraser").tap();
  assert.equal(await button("Eraser").getAttribute("aria-pressed"), "true");
  await click("Brush");
  await click("Brush library, Gouache");
  await click("Create brush");
  const base = p.getByLabel("Base brush");
  await base.selectOption("twoTone");
  await p.getByLabel("Brush name").fill("Sundial");
  await p.getByLabel("Opacity", { exact: true }).press("ArrowLeft");
  await click("From scratch");
  await click("Chisel");
  await click("Stroke");
  await p.getByLabel("Scatter").press("ArrowRight");
  await base.selectOption("twoTone");
  assert.equal(
    await p.getByLabel("Opacity", { exact: true }).inputValue(),
    "99",
  );
  await click("From scratch");
  await click("Stroke");
  assert.equal(await p.getByLabel("Scatter").inputValue(), "1");
  const pad = p.getByLabel("Test brush");
  const original = await pad.evaluate((c) => c.toDataURL());
  await pad.tap();
  assert.ok((await pad.evaluate((c) => c.toDataURL())) !== original);
  await click("Reset preview");
  assert.equal(await p.getByTestId("brush-preview-canvas").count(), 1);
  for (const [width, height] of [
    [1160, 780],
    [820, 1180],
    [390, 844],
    [375, 720],
    [320, 568],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height });
    const dialog = p.getByRole("dialog");
    const report = await dialog.evaluate((node) => {
      const container = node.firstElementChild;
      const style = getComputedStyle(container);
      const title = container.firstElementChild.getBoundingClientRect(),
        box = container.getBoundingClientRect();
      const last = container.lastElementChild.getBoundingClientRect();
      return {
        overflow: container.scrollWidth - container.clientWidth,
        top: style.paddingTop,
        bottom: style.paddingBottom,
        offset: Math.abs(title.top - box.top - (box.bottom - last.bottom)),
        scroll: container.scrollHeight - container.clientHeight,
      };
    });
    assert.equal(report.top, report.bottom);
    assert.ok(report.overflow < 2, JSON.stringify({ width, report }));
    if (height >= 720)
      assert.ok(
        report.offset < 2 && report.scroll < 2,
        JSON.stringify({ width, report }),
      );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Create brush");
  await ready();
  await p.reload();
  await ready();
  await button("Brush library, Sundial").waitFor();
  await click("Daily painting");
  await click("Daily archive");
  const month = p.getByLabel("Archive month");
  const oldest = month.locator("option").last();
  await month.selectOption(await oldest.getAttribute("value"));
  const earliest = p.getByRole("button", { name: /16.*The Great Wave/ });
  await earliest.click();
  await click("Paint along");
  await ready();
  await click("Next step");
  await click("Hide reference");
  await ready();
  assert.equal(await button("Enlarge reference").count(), 0);
  await p.reload();
  await ready();
  await p.getByText("Step 2 of 4").waitFor();
  await click("Show reference");
  await button("Enlarge reference").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Passed tooltips, draft switching, custom tips, preview pad, responsive modal insets, archive history and reference persistence",
  );
} finally {
  await browser.close();
}
