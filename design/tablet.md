# Tablet layout

Reference: `design/tablet-mockup.html` (open one view with `?screen=<id>`, add `&theme=dark` for dark and `&o=p` or `&o=l` to force portrait or landscape).
Status: proposal, waiting for the CEO's OK. It builds on the approved navigation (`nav-mockup-v2.html`), the approved laptop pages (`laptop-pages-a.html`, `laptop-pages-b.html`), the phone designs and `motion.md`. Tokens, colours and type styles are unchanged (`tokens.json`).

Decision behind it (DECISIONS, 2026-12-22): small laptops of about 768–1100 px count as tablets and get their own layout. Earlier answer from the owner: tablets use a side rail.

## When the tablet layout applies

| Size class | When | Navigation |
|---|---|---|
| Phone | width ≤ 700 | Phone tab bar (unchanged) |
| Tablet, portrait class | 701–999 px | Icon rail. The sidebar opens over the page |
| Tablet, landscape class | 1000–1100 px, **or** 1101–1366 px on a touch-first screen (`pointer: coarse`, e.g. iPad landscape at 1180) | Docked sidebar, which can close to the rail |
| Laptop | ≥ 1101 px with a mouse or trackpad | Laptop sidebar (unchanged) |

- The class follows the window, not the device: an iPad in Split View or a narrow laptop window drops to the class that fits.
- Rotating, or resizing across 1000 px, keeps the open app, the scroll position and the open item. A side pane that no longer fits becomes a form sheet holding the same item.
- Touch targets are 44 × 44 px in the whole tablet layout, also on a small laptop with a trackpad. The layout is touch-first; a fine pointer does not shrink it. (`ui-check` measures 24 px on a fine pointer; the mockup is also checked for 44 px, see Checks.)

## Navigation: the choice

**Chosen: sidebar with an icon rail.** Portrait shows the rail (68 px) and the sidebar opens over the page. Landscape docks the sidebar (300 px) and it can close to the rail.

Drawn as `nav-closed`, `nav-open`; the alternative is `nav-tabbar`.

Why not the tab bar (iPadOS 18 floating bar with Today · Apps · Search · Profile):
- Every app is two taps away (Apps, then the app). With the rail, every app is always one tap away.
- The open app's colour has nowhere to show. In the rail and sidebar, the selected app takes its colour (standing rule: the navigation takes the open app's colour).
- It is a second navigation model to learn next to the laptop's sidebar. The rail is the laptop's own collapsed sidebar, so a person moving between laptop and tablet finds the same thing in the same place.
- The owner already answered "tablets use a side rail".
- What the tab bar does better: the page gets the full 820 px in portrait, instead of 752 px. On every page drawn, 752 px is enough.

### Rail (closed)

- 68 px wide, on the side colour, a 1 px line on its right. Every icon is a 44 × 44 button with a 22 px icon.
- Top to bottom: Show sidebar, Today, Search, then the Plan, Health and Home apps with a short line between groups, and the avatar at the bottom (opens the profile menu).
- The open app shows as a rounded fill in its soft colour, with the icon in its text colour.
- Long-press an icon (touch) or rest the pointer on it (trackpad) to see its name.
- In landscape at 820 px tall, the 17 buttons fit with no scrolling (2 px between groups).

### Sidebar (open)

- Content as approved: logo and name, the date with the weather, Today, Search, the Plan, Health and Home groups (each folds), and the profile row at the bottom. Rows are 44 px, the text 17 px; group headings 15 px semibold and the whole heading row is the fold button.
- Docked (landscape): 300 px, pushes the page. Hide sidebar closes it to the rail; the choice is remembered per device.
- Over the page (portrait): 320 px, with a scrim. It closes when an app is picked, on a tap on the scrim, a swipe to the left or Escape. The page behind is inert while it is open.
- The list scrolls when it is taller than the screen (landscape); the profile row stays pinned. On opening, the selected app is scrolled into view.
- On an iPad the system status bar already shows the time, so the sidebar's clock line shows only the date and the weather. A small laptop has no status bar and shows the time as on the laptop.

### Motion (adds to motion.md)

| Interaction | Duration | What moves |
|---|---|---|
| Rail ⇄ docked sidebar | 380 ms, smooth | The sidebar width (68 ⇄ 300) and the page's left edge move together; labels fade in the first 60% |
| Sidebar over the page (portrait) | 380 ms in, smooth; 240 ms out, ease-in | Slides from the left edge, with the scrim fading |
| Form sheet | 380 ms in, smooth; 240 ms out | Rises 24 px and fades in, with the scrim |
| Popover (profile, More, menus) | as laptop | Opacity, plus scale from 0.96 from its anchor |
| Rotation | system | The layout changes at once; nothing animates on its own |

Reduced motion: fades only (120–160 ms), as in motion.md.

## Shell rules (every app)

1. **Header.** A 34 px large title on the left, the app's main action and More (⋯) on the right, all 44 px. A second row holds the date or month switch, the person filter and the view tabs, in that order of priority.
2. **View tabs.** Segmented control, 48 px tall with 44 px segments. If every tab fits on one row, all show. If not, the first tabs show and the rest move into a **More** button at the end of the row, in the same order. Nothing is dropped: the More menu lists every tab that is not shown.
3. **Columns.** The laptop's main column and side column become:
   - landscape: two columns. The side column is 300–336 px and the main column takes the rest (about 500–560 px with the sidebar docked);
   - portrait: one column. The side column's urgent cards (money owed, waiting from the bank, asks, "Training day") move up under the summary; the rest goes to the end of the page, two cards a row.
4. **Split views.** A list and its open item sit side by side in landscape (list 300–480 px, item the rest). In portrait the list fills the page and the item opens as a form sheet, or full page for an editor (Notes).
5. **Sheets.** Every phone sheet and every laptop side sheet opens as a centred **form sheet**: 560 px wide, at most the screen height less 64 px, rounded 22 px, with Cancel on the left, the title in the middle and the action on the right of its bar. A tap on the scrim does what Cancel does (and asks first if something was typed). Large editors (a recipe, a programme) use a page sheet: 92% of the width in portrait, 720 px in landscape.
6. **Popovers.** Menus open as popovers anchored to their button (More, Show, the profile). Rows are 44 px. A tap outside closes them and does nothing else.
7. **Today's right panel.** On the laptop it is the user's choice; on a tablet it opens as a form sheet in portrait and as a 340 px side pane in landscape (the board narrows to 8 columns).
8. **Type.** iPadOS styles: body 17 px, secondary 15 px, captions 13–14 px (13 px floor). Totals and big numbers keep the laptop's size or larger.
9. **Lists.** Inset grouped lists, rows 56 px or more, ticks are 44 px buttons with a 24 px circle.
10. **Keyboard.** A tablet with a keyboard keeps every laptop shortcut (Ctrl K for Search, Ctrl N for Quick add, Ctrl , for Settings).

## Per app: how the laptop page collapses

| App | Landscape (≈ 880 px with sidebar docked) | Portrait (752 px) |
|---|---|---|
| **Today** | 12-column board as on the laptop, 3 columns: Your day Tall on the left, Training Wide beside it, then Large, Medium and Small widgets. Right panel: side pane, board narrows to 8 columns | 8-column board, 2 columns: Training Wide across the top, Your day Tall on the left beside Diet and To-Do, then pairs; two Smalls share a half. Right panel: form sheet. Edit mode keeps the size menu on every widget; the widget gallery opens as a form sheet |
| **To-Do** | List beside the side column (Done today ring, Up next). The open task: side pane in place of the side column | One column: New task field, Overdue, Today, Done today; the ring and Up next go above the list as one compact card. Task opens as a form sheet. 7 tabs → Today, Upcoming, This week, Someday + More (All, Done, Board). Board view: 2 × 2 quadrants, scrolls |
| **Schedule** | Day timeline beside the side column (Your day ring, Tasks, Free time today). Block opens as a side pane | Timeline full width; Your day ring above it; Tasks and Free time today in two columns at the end. Block opens as a form sheet. Week as hour grid: landscape only; in portrait it shows 3 days at a time with a day switch |
| **Calendar** | Month grid with event names (one line, short names, all-day bars wrap to two lines), 100 px rows. Two header rows: title with Both/Alex/Sam, Show, Add, More; then the month switch, Today and Month/Week/Day/List | Month grid with dots coloured by person and all-day bars, plus a legend; the chosen day's events listed under the grid. Week: 4 days at a time. Event opens as a form sheet (landscape too, so the grid keeps its width) |
| **Clock** | Big time and next items beside the side column (Running, Focus today); World in a row of three | One column: time, next items, Running and Focus today side by side, World as a row of three. 7 tabs → Overview, Reminders, Timers, Focus + More (Stopwatch, World, History). A ringing reminder is a form sheet with 44 px Snooze and Stop |
| **Notes** | Split view: the list (300 px) with each note's Post-it colour as its icon tile, beside the open note on paper of its colour; the colour picker (7 swatches, 44 px each) at the end of the note. 6 tabs fit | A board of Post-its, 3 a row, each in the colour its person chose: title, first lines or first items, date, count, pin and the shared-with avatar. A tap opens the note full page (same editor and picker); a list view button switches to the plain list. 6 tabs → All, Checklists, Notes, Templates + More (Archive, Recently deleted) |
| **Training** | Two columns: the day's exercises, warm-up and cardio (300 px) with the check-in under them, beside the open exercise (rest timer, sets table, actions, next-time tip). Today's goals and This week go under the open exercise | One column: the open exercise first (rest timer, sets table with 44 px fields and Done buttons), then the day's list, then check-in and goals in two columns. Guided session is full screen in both |
| **Diet** | Main column (summary ring, macros in 2 × 2, meals, quick logs) beside the side column (Training day, Energy, Habits, Running low) | One column: summary with the 4 macros in a row, meals, quick logs, then Training day, Energy, Habits, Running low two a row. 5 tabs fit. Log food is a form sheet |
| **Water** | Day line and drink buttons beside the side column (This week chart, hot-day tip, Household) | One column: day line, the due drink, the 4 drink buttons in a row, then This week and Household side by side, Drinks today at the end |
| **Skin** | Tonight's routine beside the side column (We changed tonight, 28-day map, Running low) | One column: "We changed tonight" card first, then the routine, Photos and Pattern found side by side, the 28-day map, Running low. Photos open in a page sheet; the vault always asks Face ID or the passcode |
| **Pledge** | Today's pledges beside the side column (Still time today, Last week, cheers) | One column: the ring, "Still time today", the pledges, then Last week and cheers side by side |
| **Grocery** | List (both stores stacked, then Skipped) beside the side column: Send to my store and Start shopping as full-width buttons, the open item, Asks. 8 tabs fit | One column: the trip, the two buttons, family asks as one banner, the add field, FreshMart then Bulk Club. The item opens as a form sheet. 8 tabs → List, Shopping, Meals, Staples, Pantry + More (Cook, Family, Automations). Shopping mode is full screen with the running total pinned at the bottom |
| **Chores** | List (Late, Today, Done today, Later this week) beside the side column (This week fair share, Missing supplies) | One column: This week fair share as a compact strip at the top, the list, Missing supplies at the end. Everyone/Alex/Sam and Add a chore stay in the header |
| **Budget** | Two columns, 2 to 1: total, Categories, Coming up beside Sam owes you, From the bank, Today and Yesterday. Header row 2: month switch and Mine/Shared/Both; row 3: tabs | One column: total, the two alert cards side by side, Categories, then Coming up beside Today. 12 tabs → landscape Today, Overview, Transactions, Bills, Accounts + More; portrait Today, Overview, Transactions, Bills + More. Add expense is a form sheet (`budget-sheet`) |
| **Search** | As the laptop: centred panel (880 px) with results beside the preview | Centred panel 680 px, one column: the Top Hit as a card with its actions (Change date, Open, Mark done), then grouped results, then "Add …" as the last group |
| **Profile menu** | Popover above the sidebar's profile row | Popover beside the rail's avatar. Rows: account, Household, Appearance, Notifications, Wren voice, Settings, Help, Sign out. On a small laptop it also lists Full screen and Close window (as on the laptop); an iPad does not, the system owns those |
| **Settings** | Split view: sections list beside the open section | Sections list; a section opens full page with a Back button |

Every control on the laptop page keeps a place on the tablet: moved, folded into More, or opened from a sheet, never removed (standing rule: never lose a feature). Each app's builder proves it with the control-by-control comparison before shipping.

## Notes: Post-it colours

- Seven colours: Lemon, Peach, Rose, Lilac, Sky, Mint and Plain. Each person picks any colour for each note or list (DECISIONS: colour-coded like Post-it notes). A new note takes the colour the person used last.
- Light paper: `#FFF0A3` `#FFDCC6` `#FFD5E5` `#E6DCFF` `#D4E7FF` `#D3F1DC` `#F5F5F7`. Dark paper: `#4A4221` `#4A3326` `#4A2A3A` `#372F52` `#23384F` `#213F2D` `#2A2A2D`.
- Text on the paper is always the near-black or near-white ink, never the app colour, so it passes AA on every colour (checked in both themes).
- The colour is never the only clue: each list row also has its kind icon (checklist, note, locked), and the swatches have names for VoiceOver.
- Proposal: these are new tokens and need the owner's OK (tokens are locked).

## Checks (mockup)

- `node tools/test/ui-check.js "design/tablet-mockup.html?screen=<id>&full=1[&theme=dark]" --widths 820,1180 --no-toast`, for all 13 screens, light and dark. `&full=1` lets the frame grow with the page, so text below the fold is checked too. Results: `/home/claude/work/review/tablet/ui-check.txt` (not in the repo).
- 44 px audit of every visible control, both orientations: `targets44.js` (kept outside the repo with the screenshots).
- Not tested: real iPad Safari, real rotation, VoiceOver, Larger text, and the motion (the mockup is static).

## Open questions for the CEO

1. Tab bar or sidebar on tablets: this proposal picks the sidebar with a rail (reasons above).
2. Small laptops with a trackpad: keep 44 px rows (proposed) or allow a denser 36 px option in Settings?
3. The seven Post-it colours (new tokens).
