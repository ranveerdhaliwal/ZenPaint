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

The studio keeps the two latest daily snapshots in the same browser while you use it. **Keep a separate exported backup** before clearing browser data or changing devices. A `.zenpaint` project stores a flattened, lossless image with paper, tool and guide settings. Reopened paint is dry and undo history starts fresh.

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
