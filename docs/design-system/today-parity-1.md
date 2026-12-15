# Today parity table, part 1 of 2

Every row of [docs/features/widgets.md](../features/widgets.md) and where it lives in the Today mockup (the same in all three looks)
([design/today-mockup.html](../../design/today-mockup.html)). See [today.md](today.md) for the design and
[today-parity-2.md](today-parity-2.md) for the other rows.

**Change:** Kept (same feature, new look) · Upgraded (does more) · Simplified (less, said why) · Moved (lives in
another place) · Retired (gone, needs the CEO's OK). "Settings sheet" is the widget's own sheet (gear in edit mode).
"Not drawn" means the design keeps it but the mockup does not show it yet; the verifier should check these.


## Laptop board: mechanics (Today page)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-001 | See the widget board on Today (12-column free-form grid, colSpan/rowSpan) | Today widget grid on every size: 4 / 8 / 12 columns, widgets S, M, L | Upgraded: one board for phone, tablet and laptop |
| WID-002 | Press and hold a widget to enter rearrange mode | Edit mode: press and hold 0.55 s, or the Edit button (in the banner row at rest; in Almanac on the phone only in the scrolled top bar); a quiet outline, no motion | Kept (Almanac phone: Edit moved, today.md decision 12) |
| WID-003 | Drag a widget to move it | Edit mode: drag to reorder; also Move earlier / later in the settings sheet | Upgraded: keyboard and screen-reader way to move |
| WID-004 | Resize a widget (columns and rows) | Edit mode: tap the widget, then Size (Small, Medium, Large) at the top of its sheet | Simplified: three fixed sizes, not free column and row spans |
| WID-005 | Remove a widget | Edit mode: minus badge outside the top-left corner; also Remove in the settings sheet | Kept |
| WID-006 | Finish rearranging | Edit bar: Done | Kept |
| WID-007 | Undo a layout change | Edit bar: Undo | Kept |
| WID-008 | Redo a layout change | Edit bar: Redo | Kept |
| WID-009 | Add a widget from the Add widget modal (list of widget types) | Add sheet (gallery): search, Suggested now, Widgets by app, each with S, M, L previews | Upgraded |
| WID-010 | Add more than one of the types that allow multiples (Photos) | Gallery: Photos is marked "add several"; Pledge one per pledge | Kept |
| WID-011 | Open the per-widget settings (gear) | Edit mode: tap the widget to open its settings sheet | Kept |
| WID-012 | Layout is saved per profile and restored on next visit | Saved per profile and per size class (phone, tablet, laptop keep their own layout) (not drawn in the mockup) | Upgraded |
| WID-013 | Widgets refresh live when their app data changes | Every widget and the Today blocks redraw on any change (a tick moves the rings, the banner sentence and review) | Kept |
| WID-014 | Laptop look (New look / Classic) restyles the board | None as a laptop-only switch: the whole app takes one of the three looks (Quiet precision, Almanac, Daylight) from Settings > Appearance (not drawn in the mockup); the old Classic look is gone | Retired: needs the CEO's OK (rule F-3) |

## Laptop widget: Today's schedule (schedule)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-015 | Show today's schedule blocks as a timeline with the current block highlighted | Schedule L: progress, 4 blocks around now, current block highlighted; M: current and next | Kept |
| WID-016 | Tick or untick a block from the widget | Schedule S, M, L: tick circle on each block | Kept |
| WID-017 | Open the Schedule app from the widget | Widget header link (every widget) | Kept |
| WID-018 | Schedule setting: Countdown on the current block | Settings sheet (Schedule) | Kept |
| WID-019 | Schedule setting: 'Up next' line | Settings sheet (Schedule) | Kept |
| WID-020 | Schedule setting: Missed dot | Settings sheet (Schedule) | Kept |
| WID-021 | Schedule setting: Progress bar | Settings sheet (Schedule) | Kept |
| WID-022 | Schedule setting: Events and tasks under their block | Settings sheet (Schedule) | Kept |
| WID-023 | Schedule setting: Skin steps under their block | Settings sheet (Schedule) | Kept |
| WID-024 | Schedule setting: Diet meals under their block | Settings sheet (Schedule) | Kept |
| WID-025 | Schedule setting: 'Anytime today' tasks | Settings sheet (Schedule) | Kept |
| WID-026 | Schedule setting: Calendar events | Settings sheet (Schedule) | Kept |
| WID-027 | Schedule setting: Tasks due today | Settings sheet (Schedule) | Kept |
| WID-028 | Schedule setting: Blocks whose time has passed | Settings sheet (Schedule) | Kept |
| WID-029 | Schedule setting: Ticked blocks | Settings sheet (Schedule) | Kept |
| WID-030 | Schedule setting: Time format | Settings sheet (Schedule) | Kept |
| WID-031 | Auto-scroll the widget to the current block (global toggle) | Settings sheet (Schedule): "Scroll to the current block"; L opens at the current block | Moved: per widget instead of global |

## Laptop widget: Chores due today (chores)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-032 | List chores due today with room, minutes and status | Chores M and L: rows with room, minutes and who | Kept |
| WID-033 | Tick a chore done from the widget | Chores S, M, L: tick circle | Kept |
| WID-034 | Move a chore later (Tomorrow / In 3 days / In a week) | Chores L: Later button; Tomorrow / In 3 days / In a week menu (not drawn in the mockup) | Kept: mockup moves to tomorrow in one tap |
| WID-035 | Undo a complete or a move | Toast Undo after a tick or a move | Kept |
| WID-036 | 'I have 15 / 30 / 60 min' picker to suggest chores that fit | Chores L: "I have" 15 / 30 / 60 min chips filter the list | Kept |
| WID-037 | Summary chips (counts) | Chores L: summary line (done, moved, each person this week) | Simplified: one line instead of chips |
| WID-038 | Open Chores | Widget header link | Kept |
| WID-039 | Chores setting: How many to list (3 / 6 / All) | Settings sheet (Chores) | Kept |
| WID-040 | Chores setting: Summary chips | Settings sheet (Chores) | Kept |
| WID-041 | Chores setting: 'I have' minutes picker | Settings sheet (Chores) | Kept |
| WID-042 | Chores setting: Move-to-later button | Settings sheet (Chores) | Kept |
| WID-043 | Chores setting: Room / minutes / status line | Settings sheet (Chores) | Kept |
| WID-044 | Chores setting: 'Open Chores' link | Settings sheet (Chores) | Kept |

## Laptop widget: Training logger (training)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-045 | Log today's workout inside the widget (weight, reps, effort per set) | Training L: weight and reps per set, tick per set; effort field (not drawn in the mockup) | Kept |
| WID-046 | Add or remove a set | Training L: + Set and - Set | Kept |
| WID-047 | Add 15 seconds to the rest timer | Training L: rest timer button (+15 s) | Kept |
| WID-048 | Copy last session's numbers | Training L: Same as last | Kept |
| WID-049 | Skip an exercise | Training L: Skip | Kept |
| WID-050 | Save the whole workout | Training L: Save | Kept |
| WID-051 | Open Training | Widget header link; Training M: Continue | Kept |
| WID-052 | Training setting: 'This week' strip | Settings sheet (Training) | Kept |
| WID-053 | Training setting: 'Open Training' link | Settings sheet (Training) | Kept |

## Laptop widget: Quick links (quicklinks)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-054 | Shortcut buttons to Training, Nutrition and Household with a status line each | Shortcuts widget (optional, off by default): S 2, M 4, L 8 apps, each with a status line | Kept: renamed Shortcuts |

## Laptop widget: Calendar and reminders (agenda)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-055 | See calendar events, reminders, tasks and chores across the week | Calendar M and L (and laptop right panel): week strip and day list | Kept |
| WID-056 | Choose whose calendar to see and add an event | Calendar L: Whose calendar (Both / Me / Sam) and Add event | Kept |
| WID-057 | Tithi and festival line | Calendar S and L: festival and lunar-day line ("Full moon on Thursday") | Upgraded: from regional data packs, worldwide |
| WID-058 | 'Next up' bar | Calendar L: "Next up" line | Simplified: a line instead of a bar |
| WID-059 | Week strip with day selection | Calendar M and L: week strip, tap a day (scrolls inside itself) | Kept |
| WID-060 | Selected day list | Calendar M: one event of the chosen day; L: two | Kept |
| WID-061 | Coming days list | Calendar L: "Coming" line | Kept |
| WID-062 | Calendar setting: Events and reminders | Settings sheet (Calendar) | Kept |
| WID-063 | Calendar setting: Tasks on the day they are due | Settings sheet (Calendar) | Kept |
| WID-064 | Calendar setting: Chores | Settings sheet (Calendar) | Kept |
| WID-065 | Calendar setting: Festival and tithi line | Settings sheet (Calendar) | Kept |
| WID-066 | Calendar setting: 'Next up' bar | Settings sheet (Calendar) | Kept |
| WID-067 | Calendar setting: Week strip | Settings sheet (Calendar) | Kept |
| WID-068 | Calendar setting: Dim events that have passed | Settings sheet (Calendar) | Kept |
| WID-069 | Calendar setting: Hide ticked items | Settings sheet (Calendar) | Kept |
| WID-070 | Calendar setting: Days ahead | Settings sheet (Calendar) | Kept |
| WID-071 | Calendar setting: Time format | Settings sheet (Calendar) | Kept |
| WID-072 | Calendar setting: Add button | Settings sheet (Calendar) | Kept |

## Laptop widget: Skin program (skin)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-073 | Tick all steps or untick all in a routine section | Skin L: Tick all button | Kept |
| WID-074 | Start a routine section (starts wait timers) | Skin L: Morning / Shower / Night picker; Start (wait timers) (not drawn in the mockup) | Kept |
| WID-075 | Wait timers between steps | Skin M and L: wait shown under each step; countdown (not drawn in the mockup) | Kept |
| WID-076 | Send a running-low product to Grocery | Skin L: running-low step has a basket button: send to Grocery | Kept |
| WID-077 | Log pimple count | Skin L: pimple count stepper (minus / plus) | Kept |
| WID-078 | Log how skin feels (Better / Same / Worse) | Skin L: Better / Same / Worse | Kept |
| WID-079 | Save or update tonight's tracking | Skin L: Save tonight, then Updated | Kept |
| WID-080 | 28-day map, product stock, 7 nights views | Skin app; on L when turned on in the sheet (not drawn in the mockup) | Simplified: opt-in on L, full views in the app |
| WID-081 | Photos taken today indicator | Skin S and M: "photo taken today" line (not drawn in the mockup) | Kept |
| WID-082 | Skin setting: Program progress | Settings sheet (Skin) | Kept |
| WID-083 | Skin setting: Streak badge | Settings sheet (Skin) | Kept |
| WID-084 | Skin setting: Product under each step | Settings sheet (Skin) | Kept |
| WID-085 | Skin setting: How much to use | Settings sheet (Skin) | Kept |
| WID-086 | Skin setting: Wait timers | Settings sheet (Skin) | Kept |
| WID-087 | Skin setting: Hide steps once done | Settings sheet (Skin) | Kept |
| WID-088 | Skin setting: Next 7 nights | Settings sheet (Skin) | Kept |
| WID-089 | Skin setting: Last 28 days map | Settings sheet (Skin) | Kept |
| WID-090 | Skin setting: Product stock | Settings sheet (Skin) | Kept |
| WID-091 | Skin setting: Nightly tracking | Settings sheet (Skin) | Kept |
| WID-092 | Skin setting: Next review countdown | Settings sheet (Skin) | Kept |
| WID-093 | Skin setting: Routine reminders | Settings sheet (Skin) | Kept |
| WID-094 | Skin setting: Running-low nudge | Settings sheet (Skin) | Kept |
| WID-095 | Skin setting: Time format | Settings sheet (Skin) | Kept |

## Laptop widget: Grocery, Budget, Pledge, Recent ticks

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-096 | Grocery: items left to buy, tick bought | Grocery S, M, L: count left, tick bought | Kept |
| WID-097 | Open Grocery | Widget header link | Kept |
| WID-098 | Grocery setting: Progress bar | Settings sheet (Grocery) | Kept |
| WID-099 | Grocery setting: Hide bought | Settings sheet (Grocery) | Kept |
| WID-100 | Grocery setting: 'Open Grocery' link | Settings sheet (Grocery) | Kept |
| WID-101 | Budget: spend vs category budgets | Budget S: spent of limit; M: top category; L: spent and pace (top three when on) | Kept |
| WID-102 | Budget quick add with Undo | Budget L: Add panel (amount + category chips); toast Undo | Kept |
| WID-103 | Budget Add / Recent / Bills panels | Budget L: Add / Recent / Bills segmented control | Kept |
| WID-104 | Pay or unpay a bill from the widget | Budget L: Pay / Unpay on each bill | Kept |
| WID-105 | Settle all (who owes whom) | Budget M: Settle all | Kept |
| WID-106 | Budget setting: Pace line | Settings sheet (Budget) | Kept |
| WID-107 | Budget setting: Top three categories | Settings sheet (Budget) | Kept |
| WID-108 | Budget setting: Who owes whom and Settle all | Settings sheet (Budget) | Kept |
| WID-109 | Budget setting: Add / Recent / Bills panel | Settings sheet (Budget) | Kept |
| WID-110 | Budget setting: Panel that opens first | Settings sheet (Budget) | Kept |
| WID-111 | Budget setting: 'Open Budget' link | Settings sheet (Budget) | Kept |
| WID-112 | Pledge: cards with tick, week stamps, prize, rest days | Pledge S: check in; M: prize; L: week stamps, rest days, prize meter | Kept |
| WID-113 | Open Pledge | Widget header link | Kept |
| WID-114 | Recent ticks: feed of what both people ticked across apps | Recent ticks widget S, M, L | Kept |

## Laptop widget: Photos (photos)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-115 | Add photos (shows space left) | Photos L: Add photos with space left | Kept |
| WID-116 | Caption a photo | Photos S, M, L: caption on the photo; edit caption in the enlarged view (not drawn in the mockup) | Kept |
| WID-117 | Mark a photo a favourite | Photos M and L: heart | Kept |
| WID-118 | Shuffle, play and pause the slideshow | Photos M: play / pause; L: shuffle | Kept |
| WID-119 | Next and previous photo | Photos M and L: previous and next | Kept |
| WID-120 | Zoom or enlarge a photo | Tap a photo to enlarge (sheet) (not drawn in the mockup) | Kept |
| WID-121 | Remove a photo | Enlarged view: Remove (not drawn in the mockup) | Kept |
| WID-122 | Move and zoom inside the frame, then Done or Reset | Enlarged view: move and zoom, Done, Reset (not drawn in the mockup) | Kept |
| WID-123 | Photos setting: Seconds per photo | Settings sheet (Photos) | Kept |
| WID-124 | Photos setting: Start playing on its own | Settings sheet (Photos) | Kept |
| WID-125 | Photos setting: Shuffle | Settings sheet (Photos) | Kept |
| WID-126 | Photos setting: Show | Settings sheet (Photos) | Kept |
| WID-127 | Photos setting: Layout | Settings sheet (Photos) | Kept |
| WID-128 | Photos setting: Photo fit | Settings sheet (Photos) | Kept |
| WID-129 | Photos setting: When filling keep the | Settings sheet (Photos) | Kept |
| WID-130 | Photos setting: Buttons | Settings sheet (Photos) | Kept |
| WID-131 | Photos setting: Show captions | Settings sheet (Photos) | Kept |
| WID-132 | Photos setting: Tap a photo to enlarge | Settings sheet (Photos) | Kept |

## Laptop widget: Notes and lists (notes)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-133 | Search notes and lists | Search tab (searches notes, lists and everything else) | Moved and Upgraded: one search for all of Home Hub |
| WID-134 | Jot a note or checklist ([ ] makes a checklist) | Notes L: Jot field ("[ ]" makes a checklist); also the add button's Ask or add sheet | Kept |
| WID-135 | Switch between Note and Checklist; Make it a note | Note sheet (open a note from the widget): Note / Checklist switch (not drawn in the mockup) | Moved |
| WID-136 | Tick checklist items; Clear ticked; Untick all | Notes S, M, L: tick; L: Clear ticked; Untick all in the note sheet (not drawn in the mockup) | Kept |
| WID-137 | Delete forever and Restore from Bin; Try again | Note sheet: Bin, Restore, Try again (not drawn in the mockup) | Moved |
| WID-138 | Assign an owner, set due-date reminder, share a list | Note sheet: owner, reminder, share (not drawn in the mockup) | Moved |
| WID-139 | Turn a note into a task | Notes L: Make a task | Kept |
| WID-140 | Back from a list to the list of lists | Notes L: list chips replace Back | Simplified: no back step needed |
| WID-141 | Notes setting: Show | Settings sheet (Notes) | Kept |
| WID-142 | Notes setting: Order | Settings sheet (Notes) | Kept |
| WID-143 | Notes setting: Pinned first | Settings sheet (Notes) | Kept |
| WID-144 | Notes setting: Text size | Settings sheet (Notes) | Kept |
| WID-145 | Notes setting: Columns | Settings sheet (Notes) | Kept |
| WID-146 | Notes setting: Formatting toolbar | Settings sheet (Notes) | Kept |

## Laptop widget: Water (water)

| ID | Feature (original) | Where it lives now | Change |
|---|---|---|---|
| WID-147 | Log a drink with one of three named buttons | Water M and L: three named buttons | Kept |
| WID-148 | Add or custom amount | Water L: custom amount (+) | Kept |
| WID-149 | Plan a drink time and mark it drunk | Water M and L: next planned drink, "Drank it"; Now card at the planned time | Upgraded: the Now card offers it |
| WID-150 | Auto-plan the day's drinks | Water L: Auto-plan | Kept |
| WID-151 | Snooze, skip or untick a planned drink | Water L: snooze and skip; untick with Undo | Kept |
| WID-152 | Undo last drink | Water S and L: Undo; toast Undo | Kept |
| WID-153 | 30-day chart with navigation | Water L: last 7 days bars; 30-day chart in the Water view and on L when turned on | Simplified: 7 days on L, 30 days in the app |
| WID-154 | Reminders bell and time picker | Water L: reminders bell; times in the sheet | Kept |
