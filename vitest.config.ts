import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ["react","react-dom","react-dom/client","react/jsx-dev-runtime","lucide-react","spectral.js"] },
  resolve:{dedupe:["react","react-dom"]},
  test: {
    fileParallelism:false,
    browser: {
      enabled: true,
      provider: "playwright",
      headless: true,
      screenshotDirectory: "test-results/failures",
      instances: [{ browser: "chromium" }],
    },
    coverage: {
      provider: "v8",
      reportsDirectory: "test-results/coverage",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.d.ts", "**/*.test.*"],
    },
  },
});
