# Spacing rules for shared web components

Apply this to a reusable component and its variants first. Keep existing visual branding. The numbers are CSS pixels at default zoom.

## Shared scale

| Token | Value | Use |
| --- | ---: | --- |
| space-1 | 4 | Optical adjustment or icon-to-badge gap |
| space-2 | 8 | Label to field, icon to text, related controls |
| space-3 | 12 | Form rows and adjacent actions |
| space-4 | 16 | Compact section gaps, card padding |
| space-5 | 20 | Standard section gaps |
| space-6 | 24 | Standard panel padding |
| space-8 | 32 | Separation between major page sections |

Expose tokens once, then alias them by purpose. Use the closest existing tokens in each repo. Keep radius, line height, canvas geometry and animation distance independent of spacing.

## Ownership

- Give one parent ownership of each gap. Use padding for the perimeter and flex or grid gap between children. Reset default margins on headings, paragraphs and forms inside components.
- Use border-box sizing. Align the heading, form, preview, divider and action row to the same content edges. When a form needs a narrower measure, apply that width to the whole panel.
- Keep one inset on all four sides of a dialog. Measure from the inner border to the first and last visible control boxes, including the close button. Use the same gap above and below each section. Keep the divider inside exactly one section.
- Keep header controls centered on the heading line box. Give text fields and primary actions a consistent 44 px height, with room to grow for longer text. Aim for 44 × 44 px touch targets. Increase the hit area independently of the icon. Avoid overlapping neighboring hit areas.
- Keep a modal within 94vw and 92dvh. Respect device safe areas once at the outer edge. Use a single vertical scroll owner when space is short. Let lists scroll independently only when the surrounding controls stay visible. Keep focus indicators clear of clipping.
- Preserve the primary action and close control at every width. Stack columns before shrinking labels. Avoid fixed content heights, spacer elements, compensating negative margins and arbitrary per-screen nudges.

## Responsive defaults

| Condition | Panel inset on all sides | Section gap | Control gap |
| --- | ---: | ---: | ---: |
| Default | 24 | 20 | 8–12 |
| Up to 770 px wide | 16 | 16 | 8–12 |
| Landscape up to 530 px high | 12 | 12 | 8 |

Use the compact landscape rule last. Bind the inset and section gap to semantic variables such as `--panel-inset` and `--panel-gap` so every dialog receives the same values. Use container queries for embedded layouts whose available width differs from the viewport.

## Acceptance checks

1. Inspect desktop, tablet portrait, 390 × 844, 375 × 720, 320 × 568 and short landscape. Repeat with long names, empty states, errors, a visible keyboard and 200% text zoom.
2. Verify equal computed padding and zero horizontal overflow. When content fits, compare the visible top and bottom insets with a tolerance of 1 CSS pixel for rounding. When it scrolls, verify the first and last controls can be fully revealed with their insets.
3. Check keyboard focus, Escape, reduced motion and touch. A tooltip should stay in view, have a descriptive accessible name on its trigger and avoid activating a control on long press.
4. Test component states using the same rules. Changing a tab, validation state or button label should leave the outer alignment intact.

ZenPaint uses the shared scale in `src/styles.css`, the dialog shell in `Panels.module.css` and the brush form in `Editor.module.css`. Automated inset checks live in `tests/workshop.mjs`.
