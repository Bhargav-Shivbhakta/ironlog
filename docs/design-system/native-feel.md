# Native feel: like Apple's own apps

Owner direction (2026-12-14): Home Hub should feel like Apple's built-in apps (Health, Fitness, Reminders,
Calendar, Wallet, Notes) and "blend into the system". We follow Apple's **published** Human Interface Guidelines
patterns ([apple-research.md](apple-research.md)). We use **none of Apple's proprietary assets**: no SF Symbols,
no Apple logos or app icons, no copied screenshots. Icons stay Lucide ([icons.md](icons.md)); the app colours
are our own picks in the system style ([colour.md](colour.md)).

## What we copy, and how

| Apple pattern | Home Hub | Where |
|---|---|---|
| System font (SF Pro) with its own tracking | `-apple-system, BlinkMacSystemFont` first; Inter elsewhere | [type.md](type.md) |
| Default text styles (Large Title 34, Title 1 28, Title 2 22, Title 3 20, Headline/Body 17, Callout 16, Subhead 15, Footnote 13) | the same, with our 13 px floor (Caption 1 and 2 become 13) | [type.md](type.md) |
| Grouped backgrounds: `#F2F2F7` with white cells; black with `#1C1C1E` cells in dark | `bg` / `surface` in both themes | [colour.md](colour.md) |
| Vivid system colours with increased-contrast versions | vivid `accent`, text-safe `ink`, a `contrast` set for Increase Contrast | [colour.md](colour.md) |
| Large title that collapses into a compact title in a glass bar on scroll | `.lt` heading in the content; the bar is clear at the top and turns to glass with the small title after 36 px of scroll | [components-navigation.md](components-navigation.md) |
| Liquid Glass on the navigation and controls layer only | tab bar, nav bars, sidebar, toolbars, sheets, popovers, menus, floating buttons; never on content | [glass.md](glass.md) |
| Scroll edge effect | a short fade under the bar and above the tab bar | [glass.md](glass.md) |
| Tab bar with icons and labels; shrinks while scrolling down; Search as its own item at the end | floating glass capsule at the bottom edge, 4 sections + More, and a round Search button | [components-navigation.md](components-navigation.md) |
| Sidebar on iPad and Mac, inspector on the right | rail (Medium), sidebar (Expanded, Large), the right panel | [layout.md](layout.md) |
| Inset grouped lists: rounded sections, hairline separators inset from the icon, taller rows | `radius-lg` 18, rows 60 px, 0.5 px separators, coloured icon tiles | [components-surfaces.md](components-surfaces.md) |
| Sheets with a grabber and detents; half sheets inset from the edges with a big radius | inset 8 px, `radius-sheet` 34, medium and large detents | [components-surfaces.md](components-surfaces.md) |
| Concentric corners | inner radius = outer radius − the padding between | [foundations.md](foundations.md) |
| Grouped toolbar buttons, monochrome on glass; only the primary action tinted | one glass group (avatar, search, panel), and one filled Add button | [components-navigation.md](components-navigation.md) |
| Segmented controls, switches, steppers (− and +) | the same; never up/down arrows (U-6) | [components.md](components.md) |
| Swipe actions, context menus, pull-down menus | the same, always with a visible alternative | [components-surfaces.md](components-surfaces.md) |
| Health and Fitness summary cards and rings | summary cards (coloured icon and label, time, one big number with a small unit) and vivid rings | [components-surfaces.md](components-surfaces.md) |
| Reduce Transparency, Increase Contrast, Dynamic Type | `prefers-reduced-transparency`, `prefers-contrast: more`, the in-app switches, Larger text | [accessibility.md](accessibility.md) |

## Where we differ from Apple, and why

| Apple | Home Hub | Why |
|---|---|---|
| Caption 1 12 pt, Caption 2 11 pt | 13 px minimum | X-2 (owner) |
| Secondary label colour is about 3.4:1 on white | `ink-2` `#3C3C43` and `ink-3` `#636366` reach 4.5:1 | X-1 (owner) |
| Accent text is the vivid colour | small accent text uses the text-safe `ink` (Apple's increased-contrast tone, deepened where needed) | X-1 |
| White glyphs on every app icon | white only where it reaches 3:1, else black (orange, green, yellow, mint, cyan, lime) | WCAG non-text contrast |
| The iOS 26 tab bar floats a little above the bottom | ours floats 8 px above the bottom edge, never mid-screen | L-7 |
| Section headers in title case | sentence case ("Today's meals") | writing.md (easier to translate); neither uses all caps |
| Glass text sometimes relies on blur | the glass alone (without blur) already gives 4.5:1 over black or white | X-1, measured by the build |

## Android, Windows and other browsers

Home Hub is a web app, so the same look is used everywhere, with Inter instead of SF Pro. Things that can't match
a native app exactly:

| Area | What happens |
|---|---|
| Font | SF Pro only on Apple devices; Inter elsewhere (very close in shape and size). |
| Haptics | No taps or ticks on iPhone (Safari has no vibration API); Android can buzz briefly through `navigator.vibrate` for confirmations, off by default. |
| Gestures | Swipe actions and pull-to-refresh are ours and can clash with the browser's back swipe at the very left edge, so swipes start 24 px in. Long-press context menus also exist as right-click and a "More" button. |
| Sheets | Dragging a sheet between detents is ours, not the system's; it follows the finger but can feel a little different. |
| Glass | `backdrop-filter` works in Safari, Chrome and Edge; elsewhere the solid fallback shows (same layout). |
| System settings | Reduce Transparency, Increase Contrast and Reduce Motion follow the system where the browser reports them; each also has an in-app switch. Dynamic Type doesn't reach web pages, so "Larger text" stands in. |
| Status bar and home bar | Respected through safe areas (L-7); the status bar colour comes from the manifest's `theme_color`. |
| Dark mode | Only Training is dark (U-4), even when the system is in dark mode. Open question for later. |
