# Type

## Font

| Role | Font | Licence | Why |
|---|---|---|---|
| Interface (Latin, Greek, Cyrillic, Vietnamese) | **Inter** (variable, weights 400–700) | SIL Open Font License 1.1 | Designed for screens; very readable at 13–17 px; tabular figures; close in feel to Apple's system font; already used across the current app, so nothing new to license. |
| Other scripts (Devanagari, Arabic, Hebrew, Thai, CJK …) | the matching **Noto Sans** family | SIL Open Font License 1.1 | Google's Noto covers almost every script and is drawn to sit with Inter-like sans fonts. The Locale engine adds only the family a person's language needs. |
| Fallback | `-apple-system`, `Segoe UI`, `Roboto`, `Helvetica Neue`, `Arial`, `sans-serif` | system fonts, nothing shipped | The page stays usable if the font hasn't loaded. |
| Numbers in code or ids (rare) | `ui-monospace`, `SF Mono`, `Menlo`, `Consolas` | system | |

Stack: `Inter, "Noto Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.

**Production self-hosts the fonts** (woff2, subset, `font-display: swap`, cached for good) instead of loading them
from Google Fonts: no third-party request per visit, which matters for EU privacy (THIRD-PARTY.md §2 notes a German
court ruling on Google Fonts) and for offline use. The OFL lets us bundle the files; the licence text ships with
them (G-1, add to THIRD-PARTY.md and `LICENSES/` in Phase 1). Manrope and the Barlow families used today are
retired.

The preview loads Inter from Google Fonts for convenience only. In the test sandbox Google Fonts is blocked; the
preview was also checked with the fallback forced to Liberation Sans (the free metric twin of Arial and Helvetica)
and nothing clipped or wrapped badly.

## Scale (phone sizes)

| Style | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 44 / 48 | 700 | The one big number on a hero card |
| `title-l` | 30 / 36 | 700 | Large title of a landing page ("Today") |
| `title-1` | 24 / 30 | 700 | Section page titles, paywall app name |
| `title-2` | 20 / 26 | 600 | App bar title, card titles that lead a screen |
| `title-3` | 18 / 24 | 600 | Sheet and dialog titles, empty-state title |
| `headline` | 17 / 24 | 600 | Card titles, list section headers |
| `body` | **17 / 24** | 400 | All running text and list-row titles (X-2) |
| `callout` | 16 / 22 | 400 | Sidebar items, secondary paragraphs |
| `subhead` | 15 / 20 | 500 | Field labels, meter labels, widget text |
| `footnote` | 14 / 19 | 400 | Row subtitles, help text, errors |
| `caption` | **13** / 18 | 500 | The smallest text anywhere: nav labels, timestamps, eyebrows |
| `label` | 17 / 22 | 600 | Button text |
| `label-s` | 15 / 20 | 600 | Small buttons, chips, segmented control, tabs |

At Expanded and Large three titles grow: `display` 52/56, `title-l` 34/40, `title-1` 26/32. Body stays 17 px at
every size (readability is the owner's first rule).

Tracking is slightly negative and grows tighter with size (`-0.011em` at 17 px, `-0.022em` at 44 px), as Inter
recommends.

## Larger text

Settings has a "Larger text" switch (per device). It sets `data-text-size="large"` on `<html>`, which multiplies
every type size by 1.0588: body 17 → 18 px, caption 13 → 13.8 px. Sizes are in `rem`, so the browser's own text
setting and 200 % zoom also scale everything; layouts must hold at both (architecture page 11.5).

## Numbers

- Use tabular figures (`font-variant-numeric: tabular-nums`, class `num`) wherever numbers change or line up:
  totals, times, weights, prices, rings.
- Format through the Locale engine (`locale.fmt`): thousands separators, decimal commas, 12/24-hour time.
- Units always follow the number with a space: `120 g`, `2.5 L`, `60 kg`, `7:30 pm`.

## Wrapping

- Titles (`h1`–`h4`) use `text-wrap: balance`, `overflow-wrap: normal`, `word-break: normal`, `hyphens: manual`:
  they wrap between words, never inside one (X-2).
- App bar titles are single words or short phrases chosen to fit (writing.md); if one ever doesn't fit, it
  ends with an ellipsis and the full title is the screen's heading below.
- Row subtitles may end with an ellipsis; the full text is one tap away. Body text never truncates.
- Nothing is clipped by a fixed height (X-5): text containers grow.
