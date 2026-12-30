# Studio audit · December 29, 2026

This review covers the local ZenPaint implementation through the brush editor and archive changes. The workspace had no Git baseline. The next external refactor is outside this review.

## Findings and changes

| Area | Finding | Change and regression check |
| --- | --- | --- |
| Brush creation | The only base selector also selected a working brush and dismissed the dialog. | Editor.tsx holds a separate draft per base, including an independent tip. Switching away from Split load and back preserves the edited opacity. Closing without creating leaves the active tool alone. |
| Pen input | A zero-pressure pen event fell through to the speed-based fallback, which could widen a stroke at lift. | input.ts handles points for the preview and studio. materials.ts centralizes pen response. Tests exercise zero, light and heavy pressure and the mouse and touch fallbacks. |
| Preview and engine | The previous sample component was unused, and editor-specific rendering depended on a placeholder preset ID. | Removed the obsolete component, shared preview rendering and separated distance-based custom stamps in tip.ts. Tests compare sparse and dense points, brush dimensions and all 100 built-in strokes with undo and redo. |
| Import and brush controls | Slider ranges and validation were maintained separately. | brushSettings.ts defines limits and defaults. presets.ts checks those limits plus duplicate and broken preset references. Tests include older project headers. |
| Gallery and backup | Backup scheduling used module-wide state, potentially masking a failed or independent library. Project and gallery downloads repeated object URL handling. | Scheduling is per library, retries after failures and shares concurrent work. Gallery.tsx, useDailyBackup.ts and download.ts separate responsibilities. The database connection closes on studio unmount. Test databases cover stale revisions, checksum failures, retention and restoration. |
| Daily painting | A sliding 14-day limit eventually hid older dates. Hiding the guide also removed the steps. | The archive keeps the original schedule by artwork ID, starting with the first previously accessible day. Calendar tests cover year and leap-day boundaries. The reference has a separate saved visibility setting. |
| Layout and help | A narrow form floated inside a wide dialog. Native titles offered little help on touch screens. | Shared modal insets, a single aligned editor grid, and contextual keyboard and pointer help. See [spacing rules](UI-SPACING.md). |

## Test evidence

The production build and all 144 Vitest checks passed. Vitest 3.2.4 runs the engine, component and storage suites in Chromium, using real canvas and IndexedDB APIs. V8 measured the following across application TypeScript and TSX, including the entry point. Declaration and test files are excluded.

| Lines | Statements | Branches | Functions |
| ---: | ---: | ---: | ---: |
| 96.80% | 96.80% | 90.94% | 88.43% |

The earlier three-test suite measured 18.31% line coverage on the pre-editor implementation after removal of the unused sample. The source and test mix changed between runs. CSS and separate Playwright workflows are outside these percentages.

Chromium and Firefox passed the full studio, daily and workshop workflows. Chromium also exercised emulated touch holds and pressure through browser input events. The final run measured 24 and 67 changed pixels across the same gesture at 0.15 and 0.90 pressure. This measures software response under one canvas scale and input speed.

## Remaining checks

- Use Safari on an actual compatible iPad with a pressure-sensitive Pencil. Check light starts, rapid lifts, palm contact, latency, touch holds and the keyboard over the editor.
- The Vitest report still has gaps in the entry point, gallery file chooser handlers, some save failures and pointer cancellation. Playwright covers several of those paths, including denied storage, file round trips and stale tabs.
- The date archive preserves access while the 14 works repeat. Future catalog changes should preserve the mapping for previously offered dates.
- Browser storage can be lost. Interrupted imports can leave unpublished tile data if the process is terminated during staging. Detected restore failures clean up staged copies. Test process termination separately before promising crash recovery.

[Source records, revisions and build hashes](research/REFERENCES.md#studio-audit-and-editor-revisions)
