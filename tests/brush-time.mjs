// Isolated raster benchmark against the Vite development server.
// Excludes browser composition, input latency and history snapshots.
import { chromium } from "playwright";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5186/");
  await page.locator("section canvas").waitFor();
  console.table(
    await page.evaluate(async () => {
      const { Stroke } = await import("/src/features/painting/brush.ts");
      const { paper } = await import("/src/features/painting/materials.ts");
      const { image, grain } = paper(1800, 1080, false);
      const surface = {
        pixels: image,
        previous: image.data.slice(),
        wet: new Float32Array(1800 * 1080),
        previousWet: new Float32Array(1800 * 1080).fill(
          performance.now() + 20000,
        ),
        base: new ImageData(1800, 1080),
        grain,
        coverage: new Uint8Array(1800 * 1080),
      };
      const results = [];
      for (const [size, scale] of [
        [38, 2],
        [100, 2],
        [100, 3],
      ]) {
        const s = new Stroke(
          surface,
          { medium: "gouache", size, color: "#336699", erase: false },
          { x: 50, y: 550, t: 0, pressure: null },
          scale,
          2,
        );
        const start = performance.now();
        for (let j = 1; j <= 200; j++)
          s.add({
            x: 50 + 8 * j,
            y: 550 + Math.sin(j / 18) * 80,
            t: j * 6,
            pressure: null,
          });
        results.push({
          size,
          scale,
          meanMs: (performance.now() - start) / 200,
        });
      }
      return results;
    }),
  );
} finally {
  await browser.close();
}
