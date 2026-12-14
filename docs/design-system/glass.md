# Glass

A material like Apple's Liquid Glass (owner, revision 2; [apple-research.md](apple-research.md) §1). Glass is
**only for the navigation and controls layer** that floats above content. Content (cards, list sections, fields,
widgets, the app background) is always solid, so reading never depends on what is behind.

## Where glass is used

| Surface | Shape |
|---|---|
| Nav bar (all sizes) | full width; **clear at the top** while the large title shows, glass with the small title once content scrolls under it |
| Tab bar (Compact) | floating capsule 8 px above the bottom edge (L-7), plus a round Search button at its end |
| Side rail (Medium), sidebar (Expanded, Large) | floating panel, `radius-xl`, 8 px from the edges |
| Toolbars | one glass capsule per group of related buttons (avatar, search, panel) |
| Sheets, popovers, menus | inset from the edges, large radius |
| Floating and docked controls | Training's session bar, the round Search button |
| **Never** | cards, list sections, widgets, fields, chips, buttons, toasts, the right panel's cards |

## How it is made

```css
.glass {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-surface) var(--glass-tint), transparent);
  backdrop-filter: var(--glass-filter);              /* saturate(1.8) blur(20px | 28px) */
}
.glass-bar   { box-shadow: inset 0 1px 0 var(--glass-highlight); }
.glass-float { border-radius: var(--radius-xl);
               box-shadow: inset 0 1px 0 var(--glass-highlight), 0 0 0 1px var(--glass-edge), var(--glass-shadow); }
```

Like Apple's, the glass **has no colour of its own** (regular variant): white glass in light, dark glass in
Training. The app's colour shows only in **the one primary action** (the filled Add button uses `--color-button`)
and in the active tab, which sits on a solid pill. Icons and labels on glass are monochrome (`ink`, `ink-2`).

| Token | Light | Dark (Training) |
|---|---|---|
| `--glass-tint` (opacity of the surface colour) | 80 % | 80 % |
| with Increase contrast | 95 % | 95 % |
| `--glass-filter` | `saturate(1.8) blur(20px)` on Compact, `blur(28px)` from Medium up | same |
| `--glass-highlight` (top inner line) | white 75 % | white 12 % |
| `--glass-edge` (hairline) | black 8 % | white 6 % |
| `--glass-shadow` (floating pieces) | soft 32 px shadow | deep 36 px shadow |

**Scroll edge effect:** a short fade (18 px) under the nav bar and above the tab bar, so content softens as it
passes under them.

## Readable over anything (X-1)

Text on glass is measured against the **worst case behind it**. Blending is per colour channel and monotonic, so
the extremes are a pure black and a pure white backdrop: text that passes over both passes over any photo,
chart or card that scrolls behind. The build checks `ink` and `ink-2` over both, ignoring blur (blur only helps):

| Theme | Tint | Smallest that passes | Worst ratio |
|---|--:|--:|--:|
| Light | 80 % | 66 % | 6.81 (`ink-2` over black) |
| Dark | 80 % | 73 % | 5.90 (`ink-2` over white) |

The generated table in [colour.md](colour.md) also covers Increase contrast.

- Only `ink` and `ink-2` text and monochrome icons sit directly on glass. Accent-coloured text (`ink`), `ink-3`
  and status colours go on a solid pill, chip, field or button placed on the glass.
- If a tint is ever lowered below what passes, the build fails.

## Fallbacks

| When | What happens |
|---|---|
| The browser has no `backdrop-filter` | glass becomes the solid surface colour |
| Reduce transparency (`prefers-reduced-transparency`, or the in-app switch `data-transparency="reduce"`) | solid |
| Increase contrast (`prefers-contrast: more`, or `data-contrast="more"`) | 95 % and stronger greys |

## Keep it light on phones

- Compact uses a smaller blur (20 px). **Never glass on glass:** when the nav bar turns to glass on scroll, the
  toolbar group inside it drops its own glass and becomes plain icons on the bar.
- At most three glass pieces on screen on Compact (nav bar, toolbar group, tab bar); when a sheet opens, the bars
  under the scrim turn solid so only the sheet blurs.
- No glass inside scrolling lists; no animated blur; glass pieces move with `transform` only.
- Performance check per door (S-3) on a mid-range phone with glass on.

## In the preview

The Glass section of [`design/preview.html`](../../design/preview.html) shows glass over black, white and
colour stripes, a popover, Diet scrolled under glass bars at Compact, Medium and Expanded, a Compact inset bottom
sheet with the bars turned solid, a Medium inset side sheet, and Training's dark glass with the docked session bar
and a side sheet. The switches at the top show Reduce transparency and Increase contrast.
