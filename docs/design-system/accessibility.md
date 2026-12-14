# Accessibility

Target: WCAG 2.2 AA on every door (architecture page 11.5), on top of the owner's rules X-1 to X-5, which are
stricter in places (disabled text must still be readable; 17 px body).

## Built into the tokens

| Rule | How the system meets it | Checked by |
|---|---|---|
| X-1 contrast | Every allowed colour pair is listed and measured at build time (652 pairs: light, dark, both Increase-contrast sets, text on glass over black and white; all 12 apps); the build fails below 4.5:1 (text) or 3:1 (graphics, borders, focus). See [colour.md](colour.md). | `tools/design/build_tokens.py`; page scan `tools/test/contrast.js` |
| X-2 text size | Body 17 px on the phone; caption 13 px is the floor; Larger text gives 18 px; sizes in `rem` follow the browser setting and 200 % zoom | type tokens; resize sweep |
| X-3 touch | Every control ≥ 44 × 44 (`--touch-min`); rows ≥ 60; hover never required | component sizes; `x3-touch` check |
| X-4 labels | Visible labels on fields; `aria-label` on every icon-only button, avatar-only segment and widget | component markup; automated scan |
| X-5 clipping | No fixed text heights; titles wrap between words; rows end with an ellipsis only on subtitles | clipping scan, pseudo-language in the resize sweep |

## Keyboard and focus

- Every control works with the keyboard in a logical order. Focus ring: 2 px `focus` colour, 2 px outside the
  control, shown for keyboard focus (`:focus-visible`), never removed.
- Segmented controls and tabs move with the arrow keys; Escape closes the top sheet or dialog; focus returns to
  the control that opened it.
- On every route change, focus moves to the screen's heading (architecture page 6.5).
- Widgets can be moved and resized in edit mode with buttons and the keyboard; dragging is optional.

## Screen readers

- Semantic HTML first: `button`, `a`, `nav`, `main`, `header`, `dialog`, lists, `role="switch"` on toggles,
  `role="radiogroup"` on segmented controls, `aria-current="page"` on the active navigation item.
- Rings and charts are `role="img"` with a full sentence label; charts also offer a data table.
- Toasts go through one `aria-live="polite"` region; blocking errors are inline with `role="alert"`.
- The Me / partner switch and the "Viewing Sam's diary" banner always say whose data it is in words.
- `lang` is set on the page and on any foreign-language fragment.

## Colour is never the only signal

Status labels have words; errors have an icon and a message; selected chips have a check icon; done rows have a
check tile; over-target rings say "over" in text.

## Transparency

Glass turns solid with the system's Reduce transparency setting, the in-app setting, or when the browser has no
blur; text on glass is checked over the worst backdrop ([glass.md](glass.md)).

## Motion

`prefers-reduced-motion` turns movement into short fades through one token (`--motion-distance: 0`); spinners
slow down; nothing flashes more than three times a second.

## Forms

Labels above fields, help text below, errors next to the field and announced, no time limits, number fields
without spinners (U-6), quick-amount chips as an alternative to typing.

## Testing each app

Per app, before release (TEAM pipeline step 5): contrast scan at 390, 820 and 1440 in both profiles and both
themes; touch-target and clipping scans; keyboard pass; VoiceOver (iPhone) and TalkBack (Android) pass; Larger
text and 200 % zoom pass. Report honestly what was not tested (P-6).
