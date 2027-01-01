# Studio verification

## Journal, keepsakes and playback · 2026-12-31

The working tree is based on e1d8e448f34a658628335edc38215da70770533f. Verification used Node 24.15.0, pnpm 11.2.2, Vitest 3.2.4 and Playwright 1.61.1 in Ubuntu. SHA-256 of pnpm-lock.yaml was `6d8a3970fb451d92b39b3c7150257ee5afdfa1b1151c7cba293542da96c66c95`. Built JavaScript SHA-256 was `58593866345d5b051a3c69ac6c31f98818e11b8946b227faf6a5b8995ed18c31` and CSS was `2a7cb7a18a5b42774236b0344983680f98cc1c7b46e059b4bed76ee6695f49e1`. Browser workflows target the corresponding Vite dev server with isolated contexts.

- 156 Chromium tests passed. TypeScript, Vite build, Prettier for changed source and tests, and Git whitespace checks passed. The app has no lint script.
- Chromium 149.0.7827.55 and Firefox 151.0 exercised the studio, guides, workshop and recovery flows. The original brush/pixel tests remain in place. The new two-tab test also checks that editing notes on a newer gallery entry cannot silently update the stale painting's revision.
- Journal views reuse the Gallery dialog. It owns the outer inset (16 px compact, 24 px wide and 12 px in short landscape). Sections use 16 px, inline actions use 8 px, and labels use 4 px. The paper owns its own inset. Measurements compared the content rails within 1 CSS pixel at 320, 390, 639, 640, 768, 1023, 1024 and 1360. The dock was checked separately at ten sizes.
- The replay test drives the brush catalog with seeded pointer samples, verifies undo and redo, then checks the final canvas against a replay after project export, import and gallery restore. A separate older raster test covers the starting image and rejects a truncated recording. Project images remain authoritative. Reopening starts dry. Legacy brush history cannot be recovered.
- Additional disposable checks used a 365-item fixture of 100 × 72 canvases. Opening Gallery through the first visible journal marks took 0.64–1.48 seconds in two Chromium runs, with 32 marks rendered initially. These numbers do not measure a year of large paintings. A print check rendered three generated sketchbook pages as a Chromium A4 PDF and confirmed the private note was absent. The regular browser test intercepts the print dialog.
- The journal browser test decodes downloaded video through the end, including a one-painting recap. It checks a 3840 × 2160 comparison, a signed original and a 1440 × 3200 wallpaper. Availability and format depend on the browser's MediaRecorder support. Physical printing, Apple Pencil hardware, Safari and mobile device performance remain unverified.

## 2026-12-31 review

Merge e1d8e448f34a658628335edc38215da70770533f, Node 24.15.0 and pnpm 11.2.2. Original suite passed. New tests failed on the original paths and passed after recovery fixes. The palette optimization is a set lookup for custom brush IDs and favorites. Color swatch lookup is unchanged in the merge. Browser runs use fresh Chromium contexts. Physical styluses and tablets were not tested.

The dock measured equal opposite edges (±1 CSS pixel) at widths 320, 390, 639, 640, 768, 1023, 1024, 1360, 568 landscape and 844 landscape. Regular portrait and desktop vertical/horizontal insets were 12/16 px. Existing dense exceptions measured 12/7 at 320 and 3/5 and 4/12 in short landscape. The center of each tested control remained reachable.

Use Node 24 and locked pnpm. Run pnpm test and pnpm build. With an isolated Vite server on port 5186 run pnpm test:browser against the matching checkout. Test with disposable browser storage only.

The Code Foundations 0.1.0 failed-read rule applies to local brush presets. Keep unreadable originals intact and expose temporary changes. Do not replace a user's stored collection from fallback state. Verify the stored bytes after refusal, archive restoration and exact pixels after reopening. Scope component data-testid selectors to the relevant tool, dialog or gallery item. Keep brush computation independent of layout.

### Sharing artwork

Both editable export dialogs identify private notes and recorded strokes before the download. The journal test exports the same painting in all three formats and verifies that only the project includes its synthetic note. The daily suite also checks the gallery backup disclosure.
