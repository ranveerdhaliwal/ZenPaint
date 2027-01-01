# ZenPaint

A quiet painting studio for the browser. Start with an empty canvas, mix wet colors, or spend a few minutes painting alongside a work from a museum collection. Free to use, with no account or server required.

![ZenPaint studio with a gouache landscape of mountains, pines and a lake at sunset](docs/screenshots/studio.jpg)

[Run locally](#run-locally) · [Explore all 100 brushes](docs/research/BRUSHES.md) · [Keyboard shortcuts](#keyboard-shortcuts) · [Back up your work](#save-and-export)

## Try a brush

Choose **New** for a fresh sheet of ivory or charcoal paper. Try a blue stroke across fresh yellow gouache, then drag **Blend** through the crossing. Leave the paint for about 20 seconds and try again to feel the difference as it dries.

| Brush library | Custom brush editor |
| --- | --- |
| [![Brush library with painted samples of gouache, ink, scratchboard, watercolor and more](docs/screenshots/brushes.jpg)](docs/screenshots/brushes.jpg) | [![A custom chisel tip with a live preview and sliders for softness, roundness and angle](docs/screenshots/editor.jpg)](docs/screenshots/editor.jpg) |

- **Find a favorite.** Search the library or filter by medium. Star a brush to keep it in the top bar.
- **Make your own.** Open **Create brush** to adapt a preset or start from scratch. Draw in the preview pad and watch your marks change as you adjust the tip, spacing, taper, grain or wet mix.
- **Paint by feel.** Use a mouse, touch or a pressure-sensitive pen. Hover, focus or press and hold a tool for help. Hide the controls when you want the canvas to yourself.

## Daily painting

Each day pairs a public-domain artwork with a brush and eight colors. Pick **Free paint** to use the palette on your own, or **Paint along** for four short steps. You can hide the reference and keep the instructions visible.

| A study with Claude Monet | The daily archive |
| --- | --- |
| [![The daily study pairs Water Lilies with oil paint and a palette of eight colors](docs/screenshots/daily.jpg)](docs/screenshots/daily.jpg) | [![The archive shows dated studies by Monet, Seurat, Cézanne, Bellows, Van Gogh and Homer](docs/screenshots/archive.jpg)](docs/screenshots/archive.jpg) |

The initial collection rotates through [14 works from the Art Institute of Chicago](docs/research/REFERENCES.md#image-sources). Every past date stays available in **Daily → Archive**. Choose a month, pick a painting, and return to your own study through **Gallery**. The reference image stays out of your exported painting.

## Your painting journal

Open **Gallery → Year in Color**. Each work contributes its own textured mark, drawn from the pigments on the sheet. Unpainted days take no space. Two paintings on the same afternoon each get a mark. Painting an older daily prompt uses the day you first painted it.

- Switch between **Year in Color**, **Garden**, **Mosaic** and **Sketchbook**. Filter by month, year, seasonal group, collection, favorite or color. **Use palette** starts a fresh sheet with the selection's common pigments.
- Tap a mark to revisit the painting, borrow its colors, start another attempt or compare it with another work. In **Daily**, you can also borrow your latest palette or revisit an earlier attempt at the same study.
- The notebook icon on a Gallery card opens its page. In **Details**, add an older work by setting its date, write a private note, choose a featured pigment, assign a collection, favorite a painting or hide it from the journal. A hidden painting stays in Gallery.
- **Keepsakes** previews a high-resolution PNG for the current view, one painting or a comparison. Choose a poster, square or wallpaper. Add initials to stamp the download without changing your painting. **Print sketchbook** uses the original artwork, one per page. Titles and dates are optional.
- **Exhibition** loops through the selection. **Recap** plays it once. Open an individual recording for **Replay**. Video downloads use the available browser encoder and run in real time, so leave the tab visible. Older paintings begin replay at the image we have, followed by newly recorded strokes.

## Run locally

Use Node.js 24 and pnpm 11.2.2.

```sh
git clone https://github.com/ranveerdhaliwal/ZenPaint.git
cd ZenPaint
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5186](http://localhost:5186/). The opening mountain study is drawn locally. A new canvas can be up to 4,096 pixels on either side and 8,388,608 pixels in total.

## Save and export

ZenPaint autosaves each completed stroke, undo and redo in your browser. Use the same browser profile and address to return to your gallery. The gallery stays on that device.

| Goal | Action |
| --- | --- |
| Share a finished image | **Export → PNG** for full quality or **JPEG** for a smaller file |
| Continue a painting elsewhere | Export a **ZenPaint project** and use **Gallery → Import project** on the other device |
| Back up all paintings, brushes and favorites | **Gallery → Backups → Export gallery** |
| Recover a library | **Gallery → Backups → Restore from file** adds copies and merges brush presets |

The studio keeps the two latest daily snapshots in the same browser while you use it. **Keep a separate exported backup** before clearing browser data or changing devices. A `.zenpaint` project stores a lossless image, paper, tool, guide and journal details, plus a recording when available. Reopened paint is dry and undo history starts fresh. Newer projects with replay use format v2 and require this version of ZenPaint or later. You can still open v1 projects. Repeated gallery restores add safe copies while keeping one mark per original until a copy is painted on.

**Projects and gallery backups contain private notes and recorded strokes**, including work later covered by paint. Share a finished PNG or JPEG when you only want to share what is visible. A replay can reveal earlier marks. The project size limit is 128 MiB per painting. If browser storage fills up, keep the tab open and export your artwork.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `B` · `M` · `E` | Brush · Blend · Eraser |
| `[` · `]` | Decrease or increase brush size |
| `,` · `.` | Previous or next brush |
| `Ctrl/Cmd + Z` · `Ctrl/Cmd + Shift + Z` | Undo or redo |
| `Ctrl/Cmd + S` | Open Export |
| `Esc` | Close a panel or restore hidden tools |

## Development

ZenPaint uses React, TypeScript and Vite. The [painting engine](src/features/painting) draws into textured image buffers and uses [Spectral.js](public/THIRD-PARTY-NOTICES.txt) for pigment mixing. Wet paint transfers between strokes until it dries. IndexedDB stores changed 256-pixel tiles and painting metadata in one transaction.

```sh
pnpm exec playwright install chromium firefox
pnpm build
pnpm test
pnpm test:coverage
```

With the development server running, use a second terminal for the browser workflows and raster benchmark.

```sh
pnpm test:browser
BROWSER=firefox pnpm test:browser
node tests/brush-time.mjs
```

The [studio audit](docs/STUDIO-AUDIT.md) covers automated checks and remaining device tests. Physical iPad and stylus performance still need verification.

[Design research](docs/research/REFERENCES.md) · [Style atlas](docs/research/STYLE-ATLAS.md) · [Spacing guide](docs/UI-SPACING.md)
