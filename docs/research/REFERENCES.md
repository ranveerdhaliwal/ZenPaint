# ZenPaint research ledger

[Style atlas and daily studies](STYLE-ATLAS.md)

## What the comparison suggests

- **Start with paint already on the brush.** CanvasJoy makes getting a mark down simple. Sumi gives a beginner a first move. Enogubako shows how a stroke can run out of paint. Pair those ideas by loading a fresh brush automatically on every lift.
- **Change the tools each day.** Paint My Day offers a private daily journal. Sketch a Day and doodl.day supply shared subject matter. Paint Swirl Daily supplies colors and a score. Test whether people return for a new material interaction even without a task to complete.
- **Realistic browser painting already exists.** HappyPaint, Rapier, Capy Canvas and Weekend Studio make that clear in their published features. The proposed advantage is immediacy, tactility and variety in one quiet interface. This remains a hypothesis.
- **Protect the work.** Take the low-pressure spirit of Buddha Board and keep art recoverable. Separate autosave, a portable editable file and a finished image. Keep donations outside this flow, as a voluntary link in About.

## What to validate before release

The following are proposed product decisions and checks. For subsequent implementation results, see the studio audit below. Source IDs point to the tables below.

### Web first

1. **Prove the first stroke.** Start with matte gouache, ink and scratchboard. They test textured pigment, pressure and subtraction with the same gesture. Compare R01, R02 and R03 against a simple textured brush. Try a TypeScript canvas with Pointer Events, native pressure when available and a speed curve for fingers and mice. Use extra pointer samples where supported (D13–D14). Compare a lightweight Canvas 2D path with a small WebGL2 experiment only where mixing, relief or diffusion needs it. Keep the initial mark immediate, then add settling. Target a 16.7 ms frame budget at 60 Hz. Record dropped frames, visible latency and heat on named devices.
2. **Make one studio.** Open a fresh sheet with a loaded brush on first visit. On return, restore the most recent page. Keep Free Paint and Daily Paint within one tap. Show a small painted tool sample, size, a few swatches, undo and Save. Keep redo, new sheet, gallery and additional colors easy to reach. Use a compact tray for switching setups and a canvas-only view. Preserve visible alternatives to gestures, keyboard focus, accessible names, a shape around the selected swatch and reduced motion.
3. **Protect the painting before adding more media.** Give each work a stable ID. Store versioned artwork dimensions, paper, setup, random seed, strokes, timing and lossless checkpoints locally in IndexedDB. Checkpoint completed marks in order and preserve the last good version on failure. Keep a thumbnail gallery. Save a portable project file with an embedded preview and final pixels so a changed brush engine cannot erase the original appearance. Test reimport in a clean browser, refreshing mid-session, storage denial and a full disk. Clearly show an unsaved state and offer direct file download if browser storage fails (D15–D16).
4. **Export the artwork.** Default to full-document PNG including paper. Offer JPEG with an explicit background, and transparent PNG where the effect makes sense. Use a separate export surface, check encoder output and never capture interface elements. Offer native file sharing when supported and a download fallback (D17–D19). Compare dimensions and corner marks at several zoom levels. Confirm a cancelled share leaves the work intact. For moving effects, capture the visible frame consistently.
5. **Validate the daily ritual.** Curate an initial set of 14 setups as static data. Map the local calendar date to a stable setup ID, palette, surface, gesture cue and seed. Same date, same setup. Keep the open sheet intact over midnight and timezone changes. Allow retries, previous days and duplication into Free Paint. Add pastel, watercolor and symmetry after the first three pass. Try the [sample week](STYLE-ATLAS.md) with beginners and experienced painters. Check whether they start unaided, voluntarily continue making marks, can find their saved piece and come back for another day without reminders.
6. **Keep the whole experience free.** Include every style, past day, save and export without ads, accounts, quotas imposed by the app, watermarks or unlocks. Offer a single optional donation link in About. Keep painting and export independent of any payment service. Static hosting and device-local work avoid a user-art backend. Make the local-only scope clear. A portable file is how work moves between devices initially.

### Any canvas on any display

**Keep the page separate from the view from day one** (D03, D20–D23). Offer square, portrait, landscape, match current space and arbitrary positive custom width and height. The current screen sets an initial suggestion only. Save document dimensions once. On resize, fit the entire sheet with a uniform scale and center it. Map every input point through the inverse view transform. Zoom and pan change only the view. Leave margins where needed. Never stretch, crop, rotate the artwork or clear the backing store on an orientation change. Make changing paper dimensions an explicit action on a copy.

**Design for continuous resizing.** Move tools between the bottom and side according to usable space. Respect safe areas, folding hinges, browser bars and the on-screen keyboard. Allow a two-finger pan or pinch without leaving a stray mark, with visible zoom and fit controls. If a resize interrupts a stroke, finish or cancel it cleanly before remapping coordinates. Keep physical input, view and export resolutions separate. When memory is tight, reduce preview resolution first. For oversized exports use tiled rendering and an incremental encoder or offer an explicit smaller size that preserves the ratio. Never silently downsample.

**Test the web build on real phones and tablets early.** Cross portrait and landscape sheets with mismatched viewports. Include 1×1 proportions, 4×3 tablets, 3×2, 16×9, 19.5×9 phones, 21×9, split view, foldables, unusual 347×913 and 10×1 panorama ratios and their inverses. Test iPad Safari with Pencil, iPhone Safari, Android phones and tablets with touch and pen, and desktop Safari, Chromium and Firefox. Mark all four corners and draw a central circle. Rotate, pinch, resize, background, restore, undo, export and reopen. Pass only when every mark survives as intended, a circle remains round, the pointer still lands under the tip, controls remain reachable and export retains its chosen dimensions.

**iOS and Android follow web validation.** Reuse the document format, style definitions, stroke samples and test images. Decide between a web container and native rendering from measured latency, memory, file handling and pen behavior. Verify native save, share, safe areas and recovery independently on each platform. Recheck store rules for voluntary support links before packaging.

## Scope and evidence

English-language discovery across browser apps, app stores, desktop painting tools, creative games, physical analogues, project repositories, art references and platform documentation. The sample includes 52 products or experiences, 25 open-source examples, 6 additional source-visible projects and 23 supporting references. It is a broad comparison, not a market census or a hands-on ranking. Product availability, adoption, performance and user satisfaction have not been independently established.

**For the product, code project and supporting reference tables** the date received and reviewed is 2026-12-28 (America/Los_Angeles). Verification is `reviewed` at the linked page, repository, listing or documentation level. Local test status is `untested`, with no measured result. Revision is the live page or branch as seen on that date, unpinned. No third-party brush engine was installed, copied into the app, run or adopted. Decisions apply to the stated use only. For future tests, append revision or commit hash, device, browser, inputs, measures, outcome and date to the relevant entry. Check transitive licenses, textures and branding separately before reuse.

## Studio audit and editor revisions

The references below were received or consulted on 2026-12-29. Local checks used Node 24.15.0, pnpm 11.2.2, Vitest 3.2.4 with browser and coverage-v8 3.2.4, and Playwright 1.61.1 in Chromium 149.0.7827.55 and Firefox 151.0 on Ubuntu 24.04.4. This directory had no Git revision. SHA-256 for the tested dependency lockfile was `6d8a3970fb451d92b39b3c7150257ee5afdfa1b1151c7cba293542da96c66c95`. Production build SHA-256 values were `b0a18779ccb005b2f7bd457ea7b17bbe979a800152238ce4a1c1ac589ba521b6` for JavaScript and `11d8210e2976c1f04e16836583e16a38fbc337772d5c3f02fc94b3fe0b49c05c` for CSS. Runtime checks used the development server and Vitest browser pages.

| Source and revision | Intended use | Verification and local result | Decision |
|---|---|---|---|
| [WebKit Pointer Events](https://webkit.org/blog/9674/new-webkit-features-in-safari-13/) · Safari 13 feature notes | Verify Safari support for pen pointer events | reviewed. Chromium input simulation measured a 24 px stroke at 0.15 pressure and a 67 px stroke at 0.90 in the final run. Safari and physical devices untested. | adopted standard Pointer Events with pen-only pressure and zero on release |
| [Apple Pencil comparison](https://www.apple.com/apple-pencil/) · live comparison on review date | Distinguish model support for pressure | reviewed Apple’s Pro and USB-C pressure rows. Hardware untested. | adopted model-specific guidance. Test with a compatible pressure-sensitive Pencil on iPad before release. |

## Phase 3 studio and daily studies

Received and reviewed on 2026-12-29. These entries update the earlier research dispositions. Tests use isolated browser profiles with Playwright 1.61.1, Node 24.15.0 and the ZenPaint Vite server in Ubuntu.

| Source and exact revision | Intended use | Verification and local result | Decision |
|---|---|---|---|
| [P42, Procreate Brush Studio Settings](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings) | Grain, wet mix, pressure, spacing | reviewed handbook. External product untested. Created and reselected a named brush in ZenPaint and restored it from a gallery archive. | adopted a few controls per brush with a local preview. No import of Procreate brush files. |
| [Procreate gestures](https://help.procreate.com/procreate/handbook/interface-gestures/gestures) | Simplify tablet undo and redo | reviewed documentation, untested on hardware | candidate for touch testing. Try two-finger undo and three-finger redo after checking accidental marks and palm input. Keep the explicit buttons. |
| [R03, spectral.js](https://github.com/rvanwijnen/spectral.js/) npm 3.0.0 · SHA-256 of installed spectral.js `dbaa1a8b44d2c734b48b6d44777b1f182c9740e9220d2cbded02002c8e6d271a` | Subtractive pigment pickup in wet areas and Blend | reviewed MIT notice and tested. Blue over wet yellow produced green in both engines. Dry overpaint remained blue. Undo and redo recovered the sampled colors. Chromium raster-only gouache benchmark for a 38 px tip at 2× averaged 0.184 ms per sample over 200 moves in one run. This excludes latency and display work. | adopted CPU mixing per sampled segment. Keep performance testing on physical devices. |
| [Art Institute of Chicago API guide](https://api.artic.edu/docs/) and [exact collection query](https://api.artic.edu/api/v1/artworks?ids=16568,24645,111436,56905,28560,64818,90048,25865,14620,80607,109780,16487,16571,27992&fields=id,title,artist_title,date_display,image_id,is_public_domain,thumbnail) | Identify openly reusable reference works and image URLs | reviewed API responses, checked `is_public_domain` was true on all 14 records. Browser tests decoded every local image and checked the aspect ratio. | adopted a 14-day rotation using the viewer’s local date. Curated palettes and four teaching prompts per piece are ZenPaint material. |

### Image sources

Each work below was received on 2026-12-29 for the daily study, reviewed against the museum record, tested for local decoding and adopted. The SHA-256 values match the downloaded files in `public/studies/<id>.jpg`. These images appear alongside the painting and stay outside the exported canvas.

| Museum record | Original IIIF image | Local SHA-256 |
|---|---|---|
| [16568 · Claude Monet, Water Lilies](https://www.artic.edu/artworks/16568) | [JPG](https://www.artic.edu/iiif/2/3c27b499-af56-f0d5-93b5-a7f2f1ad5813/full/843,/0/default.jpg) | `06367197ac8d6745537dcfe6722ff4b8ef2cb33e044168d8c471782b55f7dd39` |
| [24645 · Katsushika Hokusai, Under the Wave off Kanagawa (Kanagawa oki nami ura), also known as The Great Wave, from the series "Thirty-Six Views of Mount Fuji (Fugaku sanjūrokkei)"](https://www.artic.edu/artworks/24645) | [JPG](https://www.artic.edu/iiif/2/b3974542-b9b4-7568-fc4b-966738f61d78/full/843,/0/default.jpg) | `e0aa55ad5865f5ffa3e0fb7087e91a1e11ce5d7f13f392ba0f493c513b7f0f56` |
| [111436 · Paul Cezanne, The Basket of Apples](https://www.artic.edu/artworks/111436) | [JPG](https://www.artic.edu/iiif/2/52ac8996-3460-cf71-cb42-5c4d0aa29b74/full/843,/0/default.jpg) | `1046ce23a4917f050039be40a3b1c7c4d8b2326162647f0d470204f04530eef0` |
| [56905 · James McNeill Whistler, Nocturne: Blue and Gold—Southampton Water](https://www.artic.edu/artworks/56905) | [JPG](https://www.artic.edu/iiif/2/50034c7f-ce51-00f1-430e-a6f7efc233fc/full/843,/0/default.jpg) | `c0133be73f9a190d8b0e06bd8338a9b87d7e529b6917c0707966c30509baeca5` |
| [28560 · Vincent van Gogh, The Bedroom](https://www.artic.edu/artworks/28560) | [JPG](https://www.artic.edu/iiif/2/6644829f-f292-c5c4-a73c-0356a6fdbf0d/full/843,/0/default.jpg) | `cb5839d854aa1a092801939b8d732fa653f22a1c87fdbbd7248c9882250ce400` |
| [64818 · Claude Monet, Stacks of Wheat (End of Summer)](https://www.artic.edu/artworks/64818) | [JPG](https://www.artic.edu/iiif/2/a38e2828-ec6f-ece1-a30f-70243449197b/full/843,/0/default.jpg) | `5dfec50e6a4fb46aae4dde7d40f7f42bcc7cf8ba540ce749adba8c4c81fb4e93` |
| [90048 · Thomas Cole, Distant View of Niagara Falls](https://www.artic.edu/artworks/90048) | [JPG](https://www.artic.edu/iiif/2/18092196-50ae-3ff1-9205-1b3110e966c3/full/843,/0/default.jpg) | `590563d1366ff53ef031e338bc13efd5ed1c547cc2307ca84802b17c0e57bf88` |
| [25865 · Winslow Homer, The Herring Net](https://www.artic.edu/artworks/25865) | [JPG](https://www.artic.edu/iiif/2/5dca7347-c6dc-24dd-d073-d705b9cdc575/full/843,/0/default.jpg) | `baa1267de3942f5ca49f68beaaf156dd236725e34fe14fa1600a96b253e95b51` |
| [14620 · Claude Monet, Cliff Walk at Pourville](https://www.artic.edu/artworks/14620) | [JPG](https://www.artic.edu/iiif/2/b0effb1c-ff23-bbaa-f809-9fd94e31c1a0/full/843,/0/default.jpg) | `ab989ce864619f09c3cc92cc9b0cbbb25fb00654853372fedf368a886236176a` |
| [80607 · Vincent van Gogh, Self-Portrait](https://www.artic.edu/artworks/80607) | [JPG](https://www.artic.edu/iiif/2/47c5bcb8-62ef-e5d7-55e7-f5121f409a30/full/843,/0/default.jpg) | `6c3e1ea19d8f0c55a467c22d1b6ffed76d5754af7a7876a9e49da16cae8c69d9` |
| [109780 · George Wesley Bellows, Love of Winter](https://www.artic.edu/artworks/109780) | [JPG](https://www.artic.edu/iiif/2/18ab0c35-e35c-0216-9afd-f93357920db1/full/843,/0/default.jpg) | `ce87936092b8baff4ab95c9f593c5290acf30f8723d79ca7c58a3f6b2ab84f5b` |
| [16487 · Paul Cezanne, The Bay of Marseille, Seen from L'Estaque](https://www.artic.edu/artworks/16487) | [JPG](https://www.artic.edu/iiif/2/d4ca6321-8656-3d3f-a362-2ee297b2b813/full/843,/0/default.jpg) | `a20ee53aa8df29ecc49c0afbee4264bde28b4abadc9121a82c01c95c8f0ef8d6` |
| [16571 · Claude Monet, Arrival of the Normandy Train, Gare Saint-Lazare](https://www.artic.edu/artworks/16571) | [JPG](https://www.artic.edu/iiif/2/0f1cc0e0-e42e-be16-3f71-2022da38cb93/full/843,/0/default.jpg) | `5e964f623c8160b802f1acea849536612b1835a4bcade7125419d227f4a67f25` |
| [27992 · Georges Seurat, A Sunday on La Grande Jatte — 1884](https://www.artic.edu/artworks/27992) | [JPG](https://www.artic.edu/iiif/2/2d484387-2509-5e8e-2c43-22f9981972eb/full/843,/0/default.jpg) | `90197c037e6041fcae1c35606b921b5b626d868c2ff21cd653edb640b3f6e2dd` |

## Phase 2 brush studies

Received and reviewed 2026-12-28 for every entry below. These are technique references from live pages (Krita documentation 5.3.0). Local test status for the external products is untested. Decision for every entry is adopted as visual or interaction inspiration only. No external brush packs, artwork or brush code were imported. The independent implementation uses the [studio catalogue](BRUSHES.md). Browser checks verified that each brush left marks and survived undo and redo. Those checks do not establish physical accuracy.

| Reviewed source | Technique | Local decision |
|---|---|---|
| [Krita Sketch Brush](https://docs.krita.org/en/reference_manual/brushes/brush_engines/sketch_brush_engine.html) | Connections between nearby marks | Try short-range joins in Sketch web. |
| [Krita Hatching](https://docs.krita.org/en/reference_manual/brushes/brush_engines/hatching_brush_engine.html) | Page-fixed hatching | Anchor hatching and crosshatching to the sheet. |
| [Krita Spray](https://docs.krita.org/en/reference_manual/brushes/brush_engines/spray_brush_engine.html) | Distribution of particles around the tip | Vary radial density for spray and spatter. |
| [Procreate Brush Studio](https://help.procreate.com/procreate/handbook/brushes/brush-studio) | Shape, grain and taper controls | Separate paper relief from brush movement. |
| [ParticleShop](https://www.painterartist.com/en/product/particleshop/) | Particle and speckle brushes | Experiment with pointillism and trails of sparks. |
| [The Met on woodcut](https://www.metmuseum.org/perspectives/materials-and-techniques-printmaking-woodcut) | Carved relief as a printing surface | Suggest cut lines using directional gaps. |
| [The Met Store on marbling](https://store.metmuseum.org/blog/marbled-paper-makes-a-comeback) | Transfer of colors floating on a bath | Use a patterned approximation now. Defer fluid transport. |
| [V&A embroidery sampler](https://www.vam.ac.uk/shop/archive/beginners-embroidery-stitch-sampler-162151.html) | Stitch types including satin, cross and chain | Map stitches to repeated shapes along the path. |
| [Clip Studio Paint settings](https://help.clip-studio.com/en-us/manual_en/810_subtools/S.htm) | Spray of distributed brush tips | Try scattered botanicals and petals. |

## Products and experiences

### Calm painting and creative play

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| P01 | [Sumi](https://apps.apple.com/us/app/sumi-calm-ink-painting/id6834840508) | Guided ink studies, hints that fade, free painting on three papers. | reviewed | Closest interaction reference. Try one optional gesture cue and a blank sheet. |
| P02 | [Zen Brush 3](https://www.psoftmobile.net/en/zenbrush3.html) | Water, ink strength, spreading and blur. | reviewed | Let speed control the amount carried. Start with a tuned wetness. |
| P03 | [Serenity Sketch](https://serenitysketch.com/) | Finger painting with water and a guided journey through spaces. | reviewed | Allow short sessions without an assessment. |
| P04 | [Buddha Board](https://buddhaboard.com/) | Physical water painting that evaporates. | reviewed | Keep artwork by default. Reserve evaporation for an explicit effect with a capture option. |
| P05 | [One Brush Realm](https://kezno.itch.io/one-brush-realm) | Browser ink marks turn into landscape elements. | reviewed | Make a beginner’s first line interesting while preserving their path. |
| P06 | [Charming Hill](https://store.steampowered.com/app/3195940/Charming_Hill/) | Sandbox painting game pitched as approachable to beginners. | reviewed | Test with people who say they cannot draw. |
| P07 | [Silk](https://weavesilk.com/) | Color blending and symmetry controls. | reviewed | Try mirrored strokes as a daily setup. |
| P08 | [Inspirit](https://www.escapemotions.com/products/inspirit/about) | Animated mandalas and kaleidoscope painting. | reviewed | Give dynamic styles a clear still image to export. |
| P09 | [Thisissand](https://apps.apple.com/us/app/thisissand/id569414555) | Layered falling sand and sound. | reviewed | Try a slow pour and an optional soft sound. |
| P10 | [Flame Painter](https://www.escapemotions.com/products/flamepainter/about) | Particle-based brushes. | reviewed | Keep spark trails close to the pointer. |
| P11 | [Amberlight](https://www.escapemotions.com/products/amberlight/about) | Computer-generated particle images and animation. | reviewed | Explore fields that gently bend marks. |
| P12 | [Tux Paint](https://www.tuxpaint.org/features/) | Directional brushes, stamps and tool sounds. | reviewed | Make brush behavior discoverable by drawing. |
| P13 | [Colors Live](https://colorslive.com/) | Natural brushes, painting playback and community. | reviewed | Keep replay as a future idea. Prioritize saving the still. |

### Daily rituals and coloring

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| P14 | [Paint My Day](https://apps.apple.com/gb/app/paint-my-day-art-journal/id1635626522) | Private painting journal and memory gallery. | reviewed | Closest daily reflection reference. Make returning to a piece easy. |
| P15 | [Sketch a Day](https://apps.apple.com/us/app/sketch-a-day-daily-drawing/id1434232227) | Short daily prompts and a social drawing habit. | reviewed | Retain the shared starting point. Leave posting optional outside the app. |
| P16 | [doodl.day](https://doodl.day/) | A shared daily object, public archive and gallery in a browser. | reviewed | Give everyone a common starting point with many possible outcomes. |
| P17 | [Daily Paint Challenge](https://apps.apple.com/us/app/daily-paint-challenge/id6756925442) | Timed speed and precision tasks with a shared reset. | reviewed | Exclude targets, countdowns and rankings. |
| P18 | [Paint Swirl Daily](https://paint-swirl.com/paint-swirl-daily) | Mix colors for a daily postcard with scoring. | reviewed | Try a small, coherent palette with no correct answer. |
| P19 | [dailydraw by artbase](https://dailydraw.artbase.au/faq) | One theme per day across multiple media. | reviewed | Give people a physical gesture to try alongside an optional theme. |
| P20 | [Lake](https://www.lakecoloring.com/) | Coloring books from independent illustrators. | reviewed | Offer a prepared surface that still permits free marks. |

### Browser studios and lightweight canvases

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| P21 | [CanvasJoy](https://kt-apps.com/graffiti/) | Brush, color, thickness, undo, redo, PNG and share. | reviewed | Use as the simplicity benchmark for Free Paint. |
| P22 | [HappyPaint](https://www.happypaint.art/) | Browser pigment mixing, layers, wet paint and an iPad reliability caveat. | reviewed | Test tablet browsers early. Realistic mixing alone is a weak differentiator. |
| P23 | [Weekend Studio](https://weekendstudio.app/watercolor-painting) | Four watercolor wetness combinations inside a broader editor. | reviewed | Choose wetness per setup and hide technical settings. |
| P24 | [Rapier](https://rapier.website/watercolor) | WebGPU watercolor and a fallback brush on unsupported devices. | reviewed | Ensure older devices still get a satisfying approximation. |
| P25 | [Capy Canvas](https://capycanvas.art/) | Live watercolor, impasto, ink and a zen mode. | reviewed | Show a material preview and skip a professional tool shelf. |
| P26 | [Kleki](https://kleki.com/help/) | Browser painting with brushes, colors, filters and editing tools. | reviewed | Study undo, recovery and common browser conventions. |
| P27 | [Sumopaint](https://www.sumo.app/) | Drawing and photo editing with filters, text and symbols. | reviewed | Keep photo editing outside the painting loop. |
| P28 | [Magma](https://magma.com/) | Real-time shared canvases and jams. | reviewed | A shared daily setup avoids hosting user art or live sessions. |
| P29 | [AutoDraw](https://www.autodraw.com/) | Matches rough marks to ready-made drawings. | reviewed | Keep the painter’s own hand visible. |
| P30 | [Pixilart](https://www.pixilart.com/) | Online drawing and community art. | reviewed | Explore small pixel canvases with exact integer export. |

### Natural media and general drawing apps

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| P31 | [Enogubako](https://tsuzukit.com/enogubako/) | Pigment mixing, a depleting brush, water jar, stroke replay. | reviewed | Use a broken tail that reloads automatically on the next stroke. |
| P32 | [Glaze](https://www.glaze.art/paintingworkspace) | Individual bristles, painting surfaces and optical oil mixing. | reviewed | Test bristle separation during direction changes. |
| P33 | [Bloomwash](https://apps.apple.com/us/app/bloomwash-watercolor-studio/id6803271778) | Granulation, wet blooms, masking and pigment drying. | reviewed | Test the junction between two strokes. |
| P34 | [Tayasui Watercolor & Painting](https://apps.apple.com/us/app/tayasui-watercolor-painting/id671867510) | Wet and dry watercolor in a wider tool set. | reviewed | Offer a visible dry edge without a settings panel. |
| P35 | [Tayasui Sketches](https://www.tayasui.com/sketches/) | Watercolor, acrylic and tools designed to feel like drawing on paper. | reviewed | Compare distinct signatures across media. |
| P36 | [Art Set 4](https://apps.apple.com/us/app/art-set-4/id1418530800?platform=iphone) | Thick paint with etched marks and flowing watercolor. | reviewed | Try carving into earlier marks as a separate setup. |
| P37 | [Realistic Paint Studio](https://apps.apple.com/us/app/realistic-paint-studio/id1529593385) | An art station represented by familiar physical tools. | reviewed | Use painted swatches to explain materials. |
| P38 | [Paper](https://apps.apple.com/us/app/paper-sketch-draw-create/id506003812) | Gesture-led sketching and painting with few menus. | reviewed | Keep visible undo even when shortcuts exist. |
| P39 | [Sketchbook](https://www.sketchbook.com/) | Natural brushes and hideable palettes. | reviewed | Let controls recede while drawing. |
| P40 | [Infinite Painter](https://play.google.com/store/apps/details?id=com.brakefield.painter) | Brush customization and canvas interaction on Android. | reviewed | Check finger-only use before stylus refinements. |
| P41 | [Bristle Canvas](https://createwithbristle.com/help/introduction) | Brush design, painting media, effects and layers. | reviewed | Keep the complexity in authoring presets. |
| P42 | [Procreate](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings) | Brush Studio exposes spacing, jitter, shape and pressure behavior. | reviewed | Selected controls adopted in Phase 3. See local results above. |
| P43 | [Adobe Fresco](https://helpx.adobe.com/fresco/desktop/draw-paint-animate-and-share/live-brushes.html) | Live watercolor and oil brushes. | reviewed | Compare fluid settling with thick paint pickup. |
| P44 | [ArtRage](https://www.artrage.com/manuals/natural-media-tools/) | Natural-media tools model how materials behave. | reviewed | Match a recognisable cause and effect per medium. |
| P45 | [Rebelle](https://www.escapemotions.com/products/rebelle/about) | Realistic natural media including watercolor and thick oils. | reviewed | Visual benchmark for paint texture and flow. |
| P46 | [Corel Painter](https://www.painterartist.com/en/product/painter/) | Broad brush and texture customization. | reviewed | Build variety through curated setups. |
| P47 | [Krita](https://krita.org/en/) | Free painting software with a donation path. | reviewed | Keep support separate from making and exporting art. |
| P48 | [Ink Studio](https://praisesora.github.io/inkstudio/) | Free desktop drawing with color mixing and comics tools. | reviewed | Free access alone is insufficient differentiation. |
| P49 | [Concepts](https://concepts.app/en/) | Infinite canvas and editable vector strokes. | reviewed | Prefer bounded paper so composition and export agree. |
| P50 | [ibisPaint](https://ibispaint.com/product.jsp?lang=en) | A drawing product across desktop, phones and tablets. | reviewed | Check continuity of documents across form factors. |
| P51 | [MediBang Paint](https://medibangpaint.com/en/pc/) | Brushes, materials and halftone workflows. | reviewed | Explore fixed-screen comic shading. |
| P52 | [Clip Studio Paint](https://www.clipstudio.net/en/) | Dual brushes, gouache brushes and paper texture tools. | reviewed | Combine grain and tip shape into one ready-to-paint choice. |

## Code projects

### Permissive candidates for a first technical comparison

| ID | Source | Published license and relevance | Decision | Next action |
|---|---|---|---|---|
| R01 | [Paint Engine](https://github.com/alexandrewillame/paint-engine) | MIT. Speed changes acrylic width, dryness and release. | candidate | Compare slow drag, quick flick and tap with our gouache target. |
| R02 | [Perfect Freehand](https://github.com/steveruizok/perfect-freehand) | MIT. Pressure-sensitive outlines with simulated pressure. | candidate | Evaluate tapered ink on mouse and finger. Preserve actual pen pressure. |
| R03 | [Spectral.js](https://github.com/rvanwijnen/spectral.js/) | MIT. Pigment-like mixing with JS and GLSL paths. | tested, adopted | Phase 3 uses 3.0.0 for pigment mixing. See local results above. |
| R04 | [Fluid Paint](https://github.com/dli/paint) | MIT. Brush, shader and simulator files. | candidate | Study localized paint movement for the thick-paint experiment. |
| R05 | [Klecks](https://github.com/bitbof/klecks) | MIT for Klecks, separate terms for Kleki. Browser brush and editor code. | candidate | Inspect undo and smudge patterns. Exclude product branding and site code. |
| R06 | [Capy Canvas](https://github.com/capyatelier/capycanvas) | Original software and non-brand assets under MIT or Apache-2.0. Third-party terms vary. | candidate | Study document and display separation across web and native. |
| R07 | [WickBrush](https://github.com/Wicklets/WickBrush) | MIT. Custom brush tips on Canvas. | candidate | Compare textured tip spacing and pressure handling. |
| R08 | [p5.brush](https://github.com/acamposuribe/p5.brush) | MIT. Brush, fill and hatching controls. | candidate | Inspect how hatching follows a form. |

### Further open-source examples

| ID | Source | Published license and relevance | Decision | Next action |
|---|---|---|---|---|
| R09 | [libmypaint](https://github.com/mypaint/libmypaint) | ISC per README. C brush library and settings. | deferred | Study how motion drives brush properties before considering native code. |
| R10 | [Krita source](https://github.com/KDE/krita) | GPL-3.0 overall. Individual files vary. | deferred | Read engine design and keep implementation independent. |
| R11 | [Drawpile](https://github.com/drawpile/Drawpile) | GPL-3.0 collaborative drawing program. | deferred | Consider stroke recording only if replay becomes important. |
| R12 | [Lascaux Sketch](https://github.com/marcello3d/lascaux-sketch) | Zlib. WebGL drawing in TypeScript and React. | deferred | Compare canvas organization and rendering. |
| R13 | [Fabric Brush](https://github.com/tennisonchan/fabric-brush) | Permission grant in linked license. Crayon and ink brushes for Fabric.js. | deferred | Inspect broken dry marks. Check dependencies before reuse. |
| R14 | [Rough.js](https://github.com/rough-stuff/rough) | MIT. Hand-drawn shapes and fills. | deferred | Explore rough-edged paper shapes. |
| R15 | [Paper.js](https://github.com/paperjs/paper.js) | MIT. Vector paths on Canvas. | deferred | Evaluate ribbon and cut-paper geometry. |
| R16 | [Harmony](https://github.com/mrdoob/harmony) | GPL v3 or later. Procedural drawing. | deferred | Study marks linked to neighboring strokes. |
| R17 | [Piskel](https://github.com/piskelapp/piskel) | Apache-2.0. Browser pixel editor. | deferred | Check grid snapping and scaling. |
| R18 | [Mandala Maker](https://github.com/evoluteur/mandala-maker) | MIT. Mirrored paths, stroke cache and PNG or SVG output. | deferred | Explore radial repeats with undo as one action. |
| R19 | [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) | MIT. Interactive browser fluids. | deferred | Try short-lived currents with a settled image. |
| R20 | [Sandspiel](https://github.com/MaxBittker/sandspiel) | MIT. Falling powder sandbox. | deferred | Explore sand piles with bounded movement. |
| R21 | [Washes](https://github.com/castavridis/washes-js) | README reports MIT for the engine. Separate water, pigment and paper model. | deferred | Verify engine license file and compare pooling costs. |
| R22 | [Wet Edge](https://github.com/lambentLogic/wet-edge) | MIT code. WebGPU water transport and drying stages. | deferred | Use as a higher fidelity comparison for wet edges. |
| R23 | [Writing on Water](https://github.com/arsena21/writing-on-water) | MIT. Earlier WebGL watercolor and Wacom plugin experiment. | deferred | Study visual behavior only. |
| R24 | [Impasto](https://github.com/donghaxkim/impasto) | MIT. Photo to palette-knife rendering. | deferred | Study shape and lighting. This is an image renderer. |
| R25 | [tengubyte/sumi](https://github.com/tengubyte/sumi) | MIT. WebGL ink effects and splats for React. | deferred | Study ink splats separately from live drawing. |

### Source-visible projects with restrictions or questions

| ID | Source | Published license and relevance | Decision | Next action |
|---|---|---|---|---|
| R26 | [Mixbox](https://github.com/scrtwpns/mixbox) | CC BY-NC 4.0 with a separate commercial option. | rejected | Exclude from the default stack. A free donation model does not by itself settle reuse terms. |
| R27 | [mblode/color-mixer](https://github.com/mblode/color-mixer) | MIT for original code, depends on Mixbox. | rejected | Study the interaction only. |
| R28 | [p5.riso](https://github.com/antiboredom/p5.riso) | Custom Anti-Capitalist License. | deferred | Study color separations only until terms are reviewed. |
| R29 | [inkField](https://github.com/ileivoivm/inkField) | README explicitly excludes the engine from open source. | rejected | Consider the gesture recording idea only. |
| R30 | [Suya Nakış](https://github.com/FaramarzKowsari/suya-nakis) | Repository states all rights reserved. Marbling and comb tools. | rejected | Visual reference only. |
| R31 | [Satin Studio](https://github.com/Frankyface/satin-studio) | Browser embroidery editor. No reusable license established here. | deferred | Inspect stitch direction as a visual idea only. |

## Supporting references

### Implementation and licensing evidence

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| D01 | [Fluid Paint brush.js](https://github.com/dli/paint/blob/master/brush.js) | Bristle length, jitter and vertices. | reviewed | Compare flexible tip models. |
| D02 | [Fluid Paint simulator.js](https://github.com/dli/paint/blob/master/simulator.js) | Simulation component in the same project. | reviewed | Inspect cost and memory before a trial. |
| D03 | [Capy Canvas architecture](https://github.com/capyatelier/capycanvas/blob/main/docs/architecture.md) | Shared drawing data and renderer with platform shells. | reviewed | Separate document, view transform and platform I/O. |
| D04 | [Capy Canvas license](https://github.com/capyatelier/capycanvas/blob/main/LICENSE) | Dual grant with third-party exceptions. | reviewed | Check individual dependencies and asset origins. |
| D05 | [Fabric Brush license](https://github.com/tennisonchan/fabric-brush/blob/master/LICENSE) | Permission and notice terms. | reviewed | Check exact revision before importing. |
| D06 | [Paper.js license](https://github.com/paperjs/paper.js/blob/develop/LICENSE.txt) | MIT notice. | reviewed | Check included third-party code before reuse. |
| D07 | [Mixbox license](https://github.com/scrtwpns/mixbox/blob/master/LICENSE) | Noncommercial grant and separate licensing contact. | reviewed | Keep out of initial dependencies. |
| D08 | [p5.riso license](https://github.com/antiboredom/p5.riso/blob/master/LICENSE) | Terms include organizational restrictions. | reviewed | Avoid assuming permissive licensing. |

### Art and brush vocabulary

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| D09 | [Krita brush engines](https://docs.krita.org/en/reference_manual/brushes/brush_engines.html) | Bristle, chalk, color smudge, grid, hatching and other engines. | reviewed | Group the style catalogue by behavior. |
| D10 | [MoMA art terms](https://www.moma.org/collection/terms) | Index of techniques, media and movements. | reviewed | Distinguish visual styles from painting tools. |
| D11 | [MoMA screenprint](https://www.moma.org/collection/terms/screenprint) | Examples of screenprints in the collection. | reviewed | Try one clean color pass per stroke. |
| D12 | [MoMA woodcut](https://www.moma.org/collection/terms/woodcut) | Examples of woodcuts in the collection. | reviewed | Use a carved negative mark in a dark field. |

### Web platform and recovery

| ID | Source | Published feature or intended use | Decision | Next action |
|---|---|---|---|---|
| D13 | [MDN Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Using_Pointer_Events) | Multi-touch canvas input. | reviewed | Handle mouse, pen, touch and cancellation. |
| D14 | [MDN coalesced events](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents) | Merged pointer samples. | reviewed | Use when exposed with an ordinary event fallback. |
| D15 | [MDN IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) | Structured client-side data including blobs. | reviewed | Save local project checkpoints and thumbnails. |
| D16 | [MDN quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) | Storage pressure and origin deletion. | reviewed | Detect failed saves and offer independent file backup. |
| D17 | [MDN canvas toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) | Image encoding and MIME type selection. | reviewed | Test null results and check the returned file type. |
| D18 | [MDN share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) | Device share targets vary. | reviewed | Keep a download path available. |
| D19 | [MDN canShare](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare) | Capability check for the actual data. | reviewed | Check the generated file before offering Share. |
| D20 | [MDN ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) | Element size notifications. | reviewed | Recompute the view when available space changes. |
| D21 | [MDN visualViewport](https://developer.mozilla.org/en-US/docs/Web/API/Window/visualViewport) | Visible viewport geometry. | reviewed | Adapt to browser bars and keyboard changes. |
| D22 | [MDN env](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env) | Safe area and viewport segments. | reviewed | Protect controls from cutouts and hinges where supported. |
| D23 | [MDN canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas) | Bitmap limits vary by device and browser. | reviewed | Budget pixels independently from aspect ratio and handle allocation failure. |
