# Type

## Font

| Device | Font | Licence | Why |
|---|---|---|---|
| iPhone, iPad, Mac | **SF Pro**, the system font, through `-apple-system, BlinkMacSystemFont` | part of the operating system; nothing shipped | the owner wants the apps to blend into the system (revision 2). The system applies SF's own tracking at every size, as Apple's apps do. |
| Android, Windows, Linux | **Inter** (variable, 400–700) | SIL Open Font License 1.1 | the closest free match to SF in shape and size, so the app looks the same everywhere; tabular figures |
| Other scripts (Devanagari, Arabic, Hebrew, Thai, CJK …) | the matching **Noto Sans** family | SIL Open Font License 1.1 | covers almost every script; the Locale engine adds only the family a language needs |
| Last fallback | `system-ui`, `Segoe UI`, `Roboto`, `Helvetica Neue`, `Arial`, `sans-serif` | system | |

Stack: `-apple-system, BlinkMacSystemFont, Inter, "Noto Sans", system-ui, "Segoe UI", Roboto, "Helvetica Neue",
Arial, sans-serif`.

`system-ui` comes **after** Inter on purpose: on Android and Windows `system-ui` is Roboto or Segoe UI, which look
different, while the owner asked for the same look there. If the owner prefers each platform's own font, move
`system-ui` up to third place (one line in `tokens.json`).

**Production self-hosts Inter and Noto** (woff2, subset, `font-display: swap`): no third-party request (EU
privacy, THIRD-PARTY.md §2) and offline use. Apple devices download nothing. Manrope and Barlow are retired.

In the test sandbox neither SF nor Google Fonts is available; pages rendered with a locally installed Inter, and
were also checked with Liberation Sans (an Arial/Helvetica metric twin).

## Scale: Apple's default text styles

| Style | Size / line | Weight | Apple style | Use |
|---|---|---|---|---|
| `display` | 48 / 52 (56 at Expanded) | 700 | (none; like Fitness numbers) | the one big number in a ring or hero |
| `title-l` | **34 / 41** | 700 | Large Title | the large title at the top of each screen |
| `title-1` | 28 / 34 | 700 | Title 1 | paywall app name, big summary numbers |
| `title-2` | 22 / 28 | 700 | Title 2 | section titles that lead a screen |
| `title-3` | 20 / 25 | 600 | Title 3 | sheet and dialog titles |
| `headline` | 17 / 22 | 600 | Headline | card titles, the compact nav-bar title |
| `body` | **17 / 22** | 400 | Body | running text, list-row titles (X-2) |
| `callout` | 16 / 21 | 400 | Callout | sidebar items, secondary paragraphs |
| `subhead` | 15 / 20 | 400 | Subheadline | field labels, list section headers, meter labels |
| `footnote` | 13 / 18 | 400 | Footnote | row subtitles, help text, errors |
| `caption` | **13** / 18 | 500 | Caption 1 and 2 (12 and 11 at Apple) | the smallest text anywhere: tab labels, timestamps |
| `label` / `label-s` | 17 / 22, 15 / 20 | 600 | (button text) | buttons; small buttons, chips, segments, tabs |

Apple's minimum is 11 pt; **ours is 13 px** (X-2), so Caption 1 and 2 are raised to 13. Tracking is left to the
font (0), with a small tightening only on `display` and `title-l`.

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
- Row subtitles wrap onto a second line; they never cut off data with an ellipsis (X-5). Body text never truncates.
  Only widget item lines, whose full text is one tap away in the app, may end with an ellipsis.
- Nothing is clipped by a fixed height (X-5): text containers grow.
