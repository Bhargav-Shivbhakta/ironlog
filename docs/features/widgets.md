# Widgets feature list
Every Hub widget: the laptop board (assets/app.js WIDGET_TYPES and *-widget.js) and the phone home screen (assets/phone-home.js, zones xs, s, m, l). IDs are WID-nnn. Personal data is never recorded here; features are described generically. Phone widget rows state what each size is intended to show; verifiers must confirm exact contents against the code (phone-home.js widget renderers).

## Laptop board: mechanics (Today page)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-001 | See the widget board on Today (12-column free-form grid, colSpan/rowSpan) | Laptop board | Board | WIDGET_TYPES, renderWidgetBoard (assets/app.js) | apps/hub widget layout, per profile | - | Laptop only; phone uses the phone home screen |
| WID-002 | Press and hold a widget to enter rearrange mode | Laptop board | Press and hold; hint 'Press and hold a widget to rearrange, resize, or remove it' | widget edit mode | apps/hub | - | Laptop |
| WID-003 | Drag a widget to move it | Laptop board | Drag | drag handlers | apps/hub | - | Laptop |
| WID-004 | Resize a widget (columns and rows) | Laptop board | Resize handle | colSpan/rowSpan | apps/hub | - | Laptop |
| WID-005 | Remove a widget | Laptop board | Remove / x on widget | widget remove | apps/hub | - | Laptop |
| WID-006 | Finish rearranging | Laptop board | Done | exit edit mode | apps/hub | - | Laptop |
| WID-007 | Undo a layout change | Laptop board | Undo; Ctrl+Z | layout history | apps/hub | - | Laptop |
| WID-008 | Redo a layout change | Laptop board | Redo; Ctrl+U | layout history | apps/hub | - | Laptop |
| WID-009 | Add a widget from the Add widget modal (list of widget types) | Laptop board | Add widget | add-widget modal, WIDGET_TYPES | apps/hub | - | Laptop |
| WID-010 | Add more than one of the types that allow multiples (Photos) | Laptop board | Add widget | multiple flag | apps/hub | - | Laptop |
| WID-011 | Open the per-widget settings (gear) | Laptop board | Gear on widget | widget settings panel, widget-settings-extra.js | apps/hub | - | Laptop |
| WID-012 | Layout is saved per profile and restored on next visit | Laptop board | - | persist layout | apps/hub (Firestore) plus local copy | - | Laptop |
| WID-013 | Widgets refresh live when their app data changes | Laptop board | - | per-widget paint functions, fscache.js | per-app stores | All apps | Laptop |
| WID-014 | Laptop look (New look / Classic) restyles the board | Laptop board | Settings > Window look | laptop-look.js, laptop-widgets.js | hub-lap-look | - | Laptop only |

## Laptop widget: Today's schedule (schedule)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-015 | Show today's schedule blocks as a timeline with the current block highlighted | Laptop board | Board | WIDGET_TYPES.schedule | schedule-profiles/{P} | Schedule | Default size large |
| WID-016 | Tick or untick a block from the widget | Laptop board | Block tick | schedToggle | schedule-profiles/{P}/data/* | Schedule, Pledge | Laptop |
| WID-017 | Open the Schedule app from the widget | Laptop board | Header link | openApp | - | Schedule | Laptop |
| WID-018 | Schedule setting: Countdown on the current block | Laptop board | Gear > Countdown on the current block | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-019 | Schedule setting: 'Up next' line | Laptop board | Gear > 'Up next' line | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-020 | Schedule setting: Missed dot | Laptop board | Gear > Missed dot | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-021 | Schedule setting: Progress bar | Laptop board | Gear > Progress bar | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-022 | Schedule setting: Events and tasks under their block | Laptop board | Gear > Events and tasks under their block | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-023 | Schedule setting: Skin steps under their block | Laptop board | Gear > Skin steps under their block | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-024 | Schedule setting: Diet meals under their block | Laptop board | Gear > Diet meals under their block | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-025 | Schedule setting: 'Anytime today' tasks | Laptop board | Gear > 'Anytime today' tasks | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-026 | Schedule setting: Calendar events | Laptop board | Gear > Calendar events | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-027 | Schedule setting: Tasks due today | Laptop board | Gear > Tasks due today | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-028 | Schedule setting: Blocks whose time has passed | Laptop board | Gear > Blocks whose time has passed | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-029 | Schedule setting: Ticked blocks | Laptop board | Gear > Ticked blocks | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-030 | Schedule setting: Time format | Laptop board | Gear > Time format | schedule widget settings | apps/hub widget options | Schedule, Skin, Diet, To-Do, Calendar | Laptop widget settings (gear) |
| WID-031 | Auto-scroll the widget to the current block (global toggle) | Laptop board | Settings > Schedule widget auto-scroll | schedule auto-scroll pref | hub appearance | Schedule | Laptop |

## Laptop widget: Chores due today (chores)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-032 | List chores due today with room, minutes and status | Laptop board | Board | WIDGET_TYPES.chores | apps/chores/data/* | Chores | Laptop |
| WID-033 | Tick a chore done from the widget | Laptop board | Chore tick | completeChoreFromWidget | apps/chores | Chores, Schedule, Pledge | Laptop |
| WID-034 | Move a chore later (Tomorrow / In 3 days / In a week) | Laptop board | Move to later | snoozeChoreFromWidget | apps/chores | Chores | Laptop |
| WID-035 | Undo a complete or a move | Laptop board | Undo | undoChoreFromWidget | apps/chores | Chores | Laptop |
| WID-036 | 'I have 15 / 30 / 60 min' picker to suggest chores that fit | Laptop board | Time picker | chore minutes filter | widget option | Chores | Laptop |
| WID-037 | Summary chips (counts) | Laptop board | Chips | chores summary | apps/chores | Chores | Laptop |
| WID-038 | Open Chores | Laptop board | Open Chores link | openApp | - | Chores | Laptop |
| WID-039 | Chores setting: How many to list (3 / 6 / All) | Laptop board | Gear > How many to list (3 / 6 / All) | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-040 | Chores setting: Summary chips | Laptop board | Gear > Summary chips | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-041 | Chores setting: 'I have' minutes picker | Laptop board | Gear > 'I have' minutes picker | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-042 | Chores setting: Move-to-later button | Laptop board | Gear > Move-to-later button | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-043 | Chores setting: Room / minutes / status line | Laptop board | Gear > Room / minutes / status line | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-044 | Chores setting: 'Open Chores' link | Laptop board | Gear > 'Open Chores' link | chores widget settings | apps/hub widget options | - | Laptop widget settings (gear) |

## Laptop widget: Training logger (training)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-045 | Log today's workout inside the widget (weight, reps, effort per set) | Laptop board | Weight, Reps, Effort fields | ptLoad, ptSave, ptRow, ptPaint, ptWire | profiles/{P} | Training | Laptop |
| WID-046 | Add or remove a set | Laptop board | + set / - set | ptRow | profiles/{P} | Training | Laptop |
| WID-047 | Add 15 seconds to the rest timer | Laptop board | +15s rest | pt rest timer | widget state | Training | Laptop |
| WID-048 | Copy last session's numbers | Laptop board | Same as last | pt same-as-last | profiles/{P} | Training | Laptop |
| WID-049 | Skip an exercise | Laptop board | Skip | pt skip | profiles/{P} | Training | Laptop |
| WID-050 | Save the whole workout | Laptop board | Save workout | ptSave, trSave | profiles/{P} | Training, Schedule (linkGymDone), Pledge | Laptop |
| WID-051 | Open Training | Laptop board | Open Training link | openApp | - | Training | Laptop |
| WID-052 | Training setting: 'This week' strip | Laptop board | Gear > 'This week' strip | training widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-053 | Training setting: 'Open Training' link | Laptop board | Gear > 'Open Training' link | training widget settings | apps/hub widget options | - | Laptop widget settings (gear) |

## Laptop widget: Quick links (quicklinks)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-054 | Shortcut buttons to Training, Nutrition and Household with a status line each | Laptop board | Link buttons | WIDGET_TYPES.quicklinks | - | Training, Diet, Chores | Laptop |

## Laptop widget: Calendar and reminders (agenda)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-055 | See calendar events, reminders, tasks and chores across the week | Laptop board | Board | calendar-widget.js | apps/calendar | Calendar, To-Do, Chores | Laptop |
| WID-056 | Choose whose calendar to see and add an event | Laptop board | Who and add button | agenda who | hub-cal-who | Calendar | Laptop |
| WID-057 | Tithi and festival line | Laptop board | Tithi & festivals block | panchang helper | calendar data | Calendar | Laptop |
| WID-058 | 'Next up' bar | Laptop board | Next up block | agenda next | apps/calendar | Calendar | Laptop |
| WID-059 | Week strip with day selection | Laptop board | Week strip | agenda week | apps/calendar | Calendar | Laptop |
| WID-060 | Selected day list | Laptop board | Selected day block | agenda day | apps/calendar | Calendar | Laptop |
| WID-061 | Coming days list | Laptop board | Coming days block | agenda coming | apps/calendar | Calendar | Laptop |
| WID-062 | Calendar setting: Events and reminders | Laptop board | Gear > Events and reminders | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-063 | Calendar setting: Tasks on the day they are due | Laptop board | Gear > Tasks on the day they are due | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-064 | Calendar setting: Chores | Laptop board | Gear > Chores | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-065 | Calendar setting: Festival and tithi line | Laptop board | Gear > Festival and tithi line | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-066 | Calendar setting: 'Next up' bar | Laptop board | Gear > 'Next up' bar | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-067 | Calendar setting: Week strip | Laptop board | Gear > Week strip | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-068 | Calendar setting: Dim events that have passed | Laptop board | Gear > Dim events that have passed | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-069 | Calendar setting: Hide ticked items | Laptop board | Gear > Hide ticked items | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-070 | Calendar setting: Days ahead | Laptop board | Gear > Days ahead | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-071 | Calendar setting: Time format | Laptop board | Gear > Time format | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |
| WID-072 | Calendar setting: Add button | Laptop board | Gear > Add button | agenda settings | apps/hub widget options | Calendar, To-Do, Chores | Laptop widget settings (gear) |

## Laptop widget: Skin program (skin)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-073 | Tick all steps or untick all in a routine section | Laptop board | Tick all / Untick all | skin widget | skin-profiles/{P} | Skin, Schedule, Pledge | Laptop |
| WID-074 | Start a routine section (starts wait timers) | Laptop board | Start {section} | skin start | skin-profiles/{P} | Skin | Laptop |
| WID-075 | Wait timers between steps | Laptop board | Timer chips | skin timers | widget state | Skin | Laptop |
| WID-076 | Send a running-low product to Grocery | Laptop board | Send to Grocery | sendItemToGrocery | apps/grocery-v4 | Skin, Grocery | Laptop |
| WID-077 | Log pimple count | Laptop board | Log pimple count | skin tracking | skin-profiles/{P} | Skin | Laptop |
| WID-078 | Log how skin feels (Better / Same / Worse) | Laptop board | Better / Same / Worse | skin tracking | skin-profiles/{P} | Skin | Laptop |
| WID-079 | Save or update tonight's tracking | Laptop board | Save / Update | skin tracking | skin-profiles/{P} | Skin | Laptop |
| WID-080 | 28-day map, product stock, 7 nights views | Laptop board | Maps; < > | skin widget views | skin-profiles/{P} | Skin | Laptop |
| WID-081 | Photos taken today indicator | Laptop board | Photos taken today | skin photos | skin-profiles/{P} | Skin | Laptop |
| WID-082 | Skin setting: Program progress | Laptop board | Gear > Program progress | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-083 | Skin setting: Streak badge | Laptop board | Gear > Streak badge | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-084 | Skin setting: Product under each step | Laptop board | Gear > Product under each step | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-085 | Skin setting: How much to use | Laptop board | Gear > How much to use | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-086 | Skin setting: Wait timers | Laptop board | Gear > Wait timers | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-087 | Skin setting: Hide steps once done | Laptop board | Gear > Hide steps once done | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-088 | Skin setting: Next 7 nights | Laptop board | Gear > Next 7 nights | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-089 | Skin setting: Last 28 days map | Laptop board | Gear > Last 28 days map | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-090 | Skin setting: Product stock | Laptop board | Gear > Product stock | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-091 | Skin setting: Nightly tracking | Laptop board | Gear > Nightly tracking | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-092 | Skin setting: Next review countdown | Laptop board | Gear > Next review countdown | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-093 | Skin setting: Routine reminders | Laptop board | Gear > Routine reminders | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-094 | Skin setting: Running-low nudge | Laptop board | Gear > Running-low nudge | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |
| WID-095 | Skin setting: Time format | Laptop board | Gear > Time format | skin widget settings | apps/hub widget options | Skin, Grocery | Laptop widget settings (gear) |

## Laptop widget: Grocery, Budget, Pledge, Recent ticks

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-096 | Grocery: items left to buy, tick bought | Laptop board | Board | grKick | apps/grocery-v4 | Grocery | Laptop |
| WID-097 | Open Grocery | Laptop board | Open Grocery link | openApp | - | Grocery | Laptop |
| WID-098 | Grocery setting: Progress bar | Laptop board | Gear > Progress bar | grocery widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-099 | Grocery setting: Hide bought | Laptop board | Gear > Hide bought | grocery widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-100 | Grocery setting: 'Open Grocery' link | Laptop board | Gear > 'Open Grocery' link | grocery widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-101 | Budget: spend vs category budgets | Laptop board | Board | linkBudget | budget-profiles/{P}, budget-shared | Budget | Laptop |
| WID-102 | Budget quick add with Undo | Laptop board | Add / Undo | budget quick add | budget-profiles/{P} | Budget | Laptop |
| WID-103 | Budget Add / Recent / Bills panels | Laptop board | Panel tabs | budget widget | budget-profiles/{P} | Budget | Laptop |
| WID-104 | Pay or unpay a bill from the widget | Laptop board | Bill pay / unpay | linkPayBill, linkUnpayBill | budget-profiles/{P} | Budget, Schedule | Laptop |
| WID-105 | Settle all (who owes whom) | Laptop board | Settle all | budget settle | budget-shared | Budget | Laptop |
| WID-106 | Budget setting: Pace line | Laptop board | Gear > Pace line | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-107 | Budget setting: Top three categories | Laptop board | Gear > Top three categories | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-108 | Budget setting: Who owes whom and Settle all | Laptop board | Gear > Who owes whom and Settle all | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-109 | Budget setting: Add / Recent / Bills panel | Laptop board | Gear > Add / Recent / Bills panel | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-110 | Budget setting: Panel that opens first | Laptop board | Gear > Panel that opens first | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-111 | Budget setting: 'Open Budget' link | Laptop board | Gear > 'Open Budget' link | budget widget settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-112 | Pledge: cards with tick, week stamps, prize, rest days | Laptop board | Board; tick | plKick, mutate | apps/pledge-v3/data/state | Pledge | Laptop |
| WID-113 | Open Pledge | Laptop board | Open Pledge link | openApp | - | Pledge | Laptop |
| WID-114 | Recent ticks: feed of what both people ticked across apps | Laptop board | Board | ticklog.js | hub-profiles/{P}/data/tickLog | All apps | Laptop |

## Laptop widget: Photos (photos)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-115 | Add photos (shows space left) | Laptop board | Add photos | photos widget | stored images in Hub data | - | Several Photos widgets allowed; 'bare' style |
| WID-116 | Caption a photo | Laptop board | Caption | photos | hub data | - | Laptop |
| WID-117 | Mark a photo a favourite | Laptop board | Heart | photos | hub data | - | Laptop |
| WID-118 | Shuffle, play and pause the slideshow | Laptop board | Shuffle; Play / Pause | photos | widget options | - | Laptop |
| WID-119 | Next and previous photo | Laptop board | Next / Previous | photos | - | - | Laptop |
| WID-120 | Zoom or enlarge a photo | Laptop board | Zoom / Enlarge | photos | - | - | Laptop |
| WID-121 | Remove a photo | Laptop board | Remove | photos | hub data | - | Laptop |
| WID-122 | Move and zoom inside the frame, then Done or Reset | Laptop board | Move/zoom; Done; Reset | photos | hub data | - | Laptop |
| WID-123 | Photos setting: Seconds per photo | Laptop board | Gear > Seconds per photo | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-124 | Photos setting: Start playing on its own | Laptop board | Gear > Start playing on its own | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-125 | Photos setting: Shuffle | Laptop board | Gear > Shuffle | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-126 | Photos setting: Show | Laptop board | Gear > Show | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-127 | Photos setting: Layout | Laptop board | Gear > Layout | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-128 | Photos setting: Photo fit | Laptop board | Gear > Photo fit | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-129 | Photos setting: When filling keep the | Laptop board | Gear > When filling keep the | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-130 | Photos setting: Buttons | Laptop board | Gear > Buttons | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-131 | Photos setting: Show captions | Laptop board | Gear > Show captions | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-132 | Photos setting: Tap a photo to enlarge | Laptop board | Gear > Tap a photo to enlarge | photos settings | apps/hub widget options | - | Laptop widget settings (gear) |

## Laptop widget: Notes and lists (notes)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-133 | Search notes and lists | Laptop board | Search | nwSearchText, nwPaint (`[data-search]` input) | apps/checklist/data/state | Checklists | Laptop |
| WID-134 | Jot a note or checklist ([ ] makes a checklist) | Laptop board | Jot a note... field | notesAdd, nwNewList (`[data-quick]` Enter handler) | apps/checklist | Checklists, To-Do | Laptop |
| WID-135 | Switch between Note and Checklist; Make it a note | Laptop board | Note / Checklist; Make it a note | nw convert | apps/checklist | Checklists | Laptop |
| WID-136 | Tick checklist items; Clear ticked; Untick all | Laptop board | Tick; Clear ticked; Untick all | nw tick | apps/checklist | Checklists | Laptop |
| WID-137 | Delete forever and Restore from Bin; Try again | Laptop board | Delete forever; Restore; Try again | nw bin | apps/checklist | Checklists | Laptop |
| WID-138 | Assign an owner, set due-date reminder, share a list | Laptop board | Owner; due; Share | nw share | apps/checklist | Checklists, To-Do | Laptop |
| WID-139 | Turn a note into a task | Laptop board | Note to task | nw to task | apps/checklist, todo | Checklists, To-Do | Laptop |
| WID-140 | Back from a list to the list of lists | Laptop board | Back | nw nav | - | Checklists | Laptop |
| WID-141 | Notes setting: Show | Laptop board | Gear > Show | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-142 | Notes setting: Order | Laptop board | Gear > Order | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-143 | Notes setting: Pinned first | Laptop board | Gear > Pinned first | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-144 | Notes setting: Text size | Laptop board | Gear > Text size | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-145 | Notes setting: Columns | Laptop board | Gear > Columns | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-146 | Notes setting: Formatting toolbar | Laptop board | Gear > Formatting toolbar | notes settings | apps/hub widget options | - | Laptop widget settings (gear) |

## Laptop widget: Water (water)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-147 | Log a drink with one of three named buttons | Laptop board | Button 1 / 2 / 3 | waterCommit, waterAddSip | hub-profiles/{P}/data/water | Water, Training, Pledge | Laptop |
| WID-148 | Add or custom amount | Laptop board | + Add; + Custom | water custom | water | Water | Laptop |
| WID-149 | Plan a drink time and mark it drunk | Laptop board | Plan it; Drank it | water plan | water | Water | Laptop |
| WID-150 | Auto-plan the day's drinks | Laptop board | Auto-plan | water plan | water | Water | Laptop |
| WID-151 | Snooze, skip or untick a planned drink | Laptop board | Snooze; Skip; Untick | water plan | water | Water | Laptop |
| WID-152 | Undo last drink | Laptop board | Undo last drink | water undo | water | Water | Laptop |
| WID-153 | 30-day chart with navigation | Laptop board | Chart; < > | water chart | water | Water | Laptop |
| WID-154 | Reminders bell and time picker | Laptop board | Bell; time picker | water reminders | water, notifications | Water | Laptop |
| WID-155 | Water setting: Daily goal | Laptop board | Gear > Daily goal | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-156 | Water setting: Units | Laptop board | Gear > Units | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-157 | Water setting: Three button names and sizes | Laptop board | Gear > Three button names and sizes | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-158 | Water setting: Start drinking | Laptop board | Gear > Start drinking | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-159 | Water setting: Aim to finish by | Laptop board | Gear > Aim to finish by | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-160 | Water setting: Match drinks to my plan | Laptop board | Gear > Match drinks to my plan | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-161 | Water setting: Reminders | Laptop board | Gear > Reminders | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-162 | Water setting: Browser notifications | Laptop board | Gear > Browser notifications | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-163 | Water setting: Snooze minutes | Laptop board | Gear > Snooze minutes | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-164 | Water setting: Auto-plan hours | Laptop board | Gear > Auto-plan hours | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-165 | Water setting: Repeat the plan every day | Laptop board | Gear > Repeat the plan every day | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-166 | Water setting: Pace line | Laptop board | Gear > Pace line | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-167 | Water setting: Plan for the day | Laptop board | Gear > Plan for the day | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-168 | Water setting: 30-day chart | Laptop board | Gear > 30-day chart | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-169 | Water setting: When you drink | Laptop board | Gear > When you drink | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-170 | Water setting: Streak | Laptop board | Gear > Streak | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |
| WID-171 | Water setting: Drinking animation | Laptop board | Gear > Drinking animation | water settings | water | Training (pushWaterToGym) | Laptop widget settings (gear) |

## Laptop widget: Diet (diet) and Cook together (cook)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-172 | Tick a meal as eaten or skipped (and un-skip) | Laptop board | Ate it; Skip | dietCommit | apps/nourish-diet-v2/data/state | Diet, Schedule, Pledge | Laptop |
| WID-173 | Move between days | Laptop board | < > | diet widget | - | Diet | Laptop |
| WID-174 | Open this day in Diet | Laptop board | Open this day | openApp | - | Diet | Laptop |
| WID-175 | Quick add 'Ate something else' (kcal, protein, sat fat, sugar) | Laptop board | Ate something else | dietCommit | diet state | Diet | Laptop |
| WID-176 | Add a whey shake | Laptop board | + Whey | diet quick add | diet state | Diet | Laptop |
| WID-177 | Add item to my list | Laptop board | Add to my list | diet widget | diet state | Diet, Grocery | Laptop |
| WID-178 | Open the Diet app | Laptop board | Open the Diet app | openApp | - | Diet | Laptop |
| WID-179 | Diet setting: Calorie ring and protein bar | Laptop board | Gear > Calorie ring and protein bar | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-180 | Diet setting: Carbs / fat / meal count | Laptop board | Gear > Carbs / fat / meal count | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-181 | Diet setting: Sugar and saturated fat bars | Laptop board | Gear > Sugar and saturated fat bars | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-182 | Diet setting: Next meal card | Laptop board | Gear > Next meal card | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-183 | Diet setting: Meal list | Laptop board | Gear > Meal list | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-184 | Diet setting: Protein rescue | Laptop board | Gear > Protein rescue | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-185 | Diet setting: Pantry check | Laptop board | Gear > Pantry check | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-186 | Diet setting: 'Ate something else' | Laptop board | Gear > 'Ate something else' | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-187 | Diet setting: Last 7 days | Laptop board | Gear > Last 7 days | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-188 | Diet setting: Weekly flex bank | Laptop board | Gear > Weekly flex bank | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-189 | Diet setting: Eaten against burned | Laptop board | Gear > Eaten against burned | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-190 | Diet setting: Streak and weekly score | Laptop board | Gear > Streak and weekly score | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-191 | Diet setting: 'How did it sit' faces | Laptop board | Gear > 'How did it sit' faces | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-192 | Diet setting: Weight line | Laptop board | Gear > Weight line | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-193 | Diet setting: Ring centre | Laptop board | Gear > Ring centre | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-194 | Diet setting: Time format | Laptop board | Gear > Time format | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-195 | Diet setting: Hide calories of meals not eaten yet | Laptop board | Gear > Hide calories of meals not eaten yet | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-196 | Diet setting: Meal reminders | Laptop board | Gear > Meal reminders | diet widget settings | apps/hub widget options | Diet, Training, Grocery | Laptop widget settings (gear) |
| WID-197 | Cook together: both people's recipes side by side with amounts | Laptop board | Board | pckPaint (assets/app.js) | diet state | Diet | Laptop |
| WID-198 | Cook together setting: Method under each recipe | Laptop board | Gear > Method under each recipe | pckPaint settings | apps/hub widget options | - | Laptop widget settings (gear) |
| WID-199 | Cook together setting: 'Open Diet' link | Laptop board | Gear > 'Open Diet' link | pckPaint settings | apps/hub widget options | - | Laptop widget settings (gear) |

## Laptop widget: To-Do (todo)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-200 | Add a task by typing a sentence (parsed date, time, priority) | Laptop board | Add a task block | assets/todo-widget.js | todo-profiles/{P}, todo-shared | To-Do | Replaces the old Priorities and Task order map widgets |
| WID-201 | Complete a task | Laptop board | Tick | complete_task | todo stores | To-Do, Pledge | Laptop |
| WID-202 | Task list block with rows and Show all | Laptop board | Task list block | todo-widget.js | todo stores | To-Do | Laptop |
| WID-203 | To-Do setting: A task with no day goes to | Laptop board | Gear > A task with no day goes to | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-204 | To-Do setting: Usual-task quick buttons | Laptop board | Gear > Usual-task quick buttons | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-205 | To-Do setting: Order (Smart / Time / Priority) | Laptop board | Gear > Order (Smart / Time / Priority) | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-206 | To-Do setting: 'Do this first' suggestion | Laptop board | Gear > 'Do this first' suggestion | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-207 | To-Do setting: Tasks with no date | Laptop board | Gear > Tasks with no date | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-208 | To-Do setting: Coming up | Laptop board | Gear > Coming up | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-209 | To-Do setting: Waiting on something else | Laptop board | Gear > Waiting on something else | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-210 | To-Do setting: Given to the other person | Laptop board | Gear > Given to the other person | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-211 | To-Do setting: Done today | Laptop board | Gear > Done today | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-212 | To-Do setting: Week load strip | Laptop board | Gear > Week load strip | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |
| WID-213 | To-Do setting: Rows before 'Show all' | Laptop board | Gear > Rows before 'Show all' | todo-widget.js settings | apps/hub widget options | To-Do | Laptop widget settings (gear) |

## Phone home: widget sizes and mechanics

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-214 | Four widget sizes: xs (160x80), s (160x170), m (336x170), l (336x366) | Phone home | Size picker (cycle size in edit mode) | GS, SZ, cycle | phone-home prefs | - | Phone only |
| WID-215 | Add a widget from the gallery: Suggested, Widgets by app, search | Phone home | + button; Search Widgets | openGallery, galleryList | hub-phone-home-prefs | - | Phone |
| WID-216 | Gallery preview of each widget in every size with an Add button | Phone home | Size carousel; Add | galleryDraw | - | - | Phone |
| WID-217 | Widget stack of Water, To-Do and Schedule; swipe up or down to flip | Phone home | Swipe on stack | STK, curW | prefs | Water, To-Do, Schedule | Phone |
| WID-218 | Make any widget a stack, or change widget type | Phone home | Change widget or make a stack | openSet | prefs | - | Phone |
| WID-219 | Per-widget settings sheet | Phone home | Press and hold > Settings | openSet | prefs | - | Phone |
| WID-220 | Today panel (left of page one) with its own widgets and add field | Phone home | Today panel | openToday, drawToday, tdAdd, tdParse | prefs | To-Do | Phone |
| WID-221 | Tap widget header arrow to open its app | Phone home | Header arrow | openApp | - | each app | Phone |
| WID-222 | Tap a widget twice ('dbl' pref) to confirm quick add taps and Undo | Phone home | Undo button in widget | tap state, prefs.dbl | prefs | Water | Phone |

## Phone widget: Water

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-223 | Water widget: xs size shows ring, amount of goal and a quick-add button | Phone home | Widget xs | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |
| WID-224 | Water widget: s size shows ring, amount and a +cup button with Undo | Phone home | Widget s | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |
| WID-225 | Water widget: m size shows top block with buttons and plan | Phone home | Widget m | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |
| WID-226 | Water widget: l size shows top block, edit row, week chart and insight line | Phone home | Widget l | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |
| WID-227 | Water widget: settings: daily goal, button amounts, start and finish time (same as Hub water settings) | Phone home | settings: daily goal, button amounts, start and finish time (same as Hub water settings) | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |
| WID-228 | Water widget: tap again to Undo the last drink | Phone home | tap again to Undo the last drink | wHtml, wTop, waterSet | hub-profiles/{P}/data/water | Water, Training | Phone |

## Phone widget: To-Do (tasks)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-229 | To-Do widget: xs size shows count of tasks | Phone home | Widget xs | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |
| WID-230 | To-Do widget: s size shows a few tasks | Phone home | Widget s | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |
| WID-231 | To-Do widget: m size shows task list with ticks | Phone home | Widget m | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |
| WID-232 | To-Do widget: l size shows longer list and add field | Phone home | Widget l | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |
| WID-233 | To-Do widget: setting: Due today or All open tasks | Phone home | setting: Due today or All open tasks | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |
| WID-234 | To-Do widget: tick a circle to complete a task | Phone home | tick a circle to complete a task | tasksHtml | todo-profiles/{P}, todo-shared | To-Do | Phone |

## Phone widget: Schedule and Up next

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-235 | Schedule widget: xs size shows current block | Phone home | Widget xs | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-236 | Schedule widget: s size shows current and next block | Phone home | Widget s | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-237 | Schedule widget: m size shows day timeline | Phone home | Widget m | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-238 | Schedule widget: l size shows full day list with ticks | Phone home | Widget l | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-239 | Schedule widget: setting: Routine blocks and events, or Events only | Phone home | setting: Routine blocks and events, or Events only | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-240 | Schedule widget: tick a block done | Phone home | tick a block done | schedHtml | schedule-profiles/{P} | Schedule | Phone |
| WID-241 | Up next widget: xs size shows next thing | Phone home | Widget xs | upnextHtml | schedule, calendar, todo, training | Schedule, Calendar, To-Do, Training | Phone |
| WID-242 | Up next widget: s size shows next thing with time | Phone home | Widget s | upnextHtml | schedule, calendar, todo, training | Schedule, Calendar, To-Do, Training | Phone |
| WID-243 | Up next widget: m size shows next and following | Phone home | Widget m | upnextHtml | schedule, calendar, todo, training | Schedule, Calendar, To-Do, Training | Phone |
| WID-244 | Up next widget: l size shows several upcoming | Phone home | Widget l | upnextHtml | schedule, calendar, todo, training | Schedule, Calendar, To-Do, Training | Phone |
| WID-245 | Up next widget: opens the item on tap | Phone home | opens the item on tap | upnextHtml | schedule, calendar, todo, training | Schedule, Calendar, To-Do, Training | Phone |

## Phone widget: Skin, Pledge, Training

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-246 | Skin widget: xs size shows progress | Phone home | Widget xs | skinHtml | skin-profiles/{P} | Skin | Phone |
| WID-247 | Skin widget: s size shows current step | Phone home | Widget s | skinHtml | skin-profiles/{P} | Skin | Phone |
| WID-248 | Skin widget: m size shows steps with ticks | Phone home | Widget m | skinHtml | skin-profiles/{P} | Skin | Phone |
| WID-249 | Skin widget: l size shows tabs Morning / Shower / Night with ticks | Phone home | Widget l | skinHtml | skin-profiles/{P} | Skin | Phone |
| WID-250 | Pledge widget: xs size shows streak | Phone home | Widget xs | pledgeHtml, plKick, plPick, plMine | apps/pledge-v3/data/state | Pledge | Phone |
| WID-251 | Pledge widget: s size shows pledge streak and check in | Phone home | Widget s | pledgeHtml, plKick, plPick, plMine | apps/pledge-v3/data/state | Pledge | Phone |
| WID-252 | Pledge widget: m size shows pledge with prize | Phone home | Widget m | pledgeHtml, plKick, plPick, plMine | apps/pledge-v3/data/state | Pledge | Phone |
| WID-253 | Pledge widget: l size shows week stamps | Phone home | Widget l | pledgeHtml, plKick, plPick, plMine | apps/pledge-v3/data/state | Pledge | Phone |
| WID-254 | Pledge widget: setting: which pledge (add one widget per pledge) | Phone home | setting: which pledge (add one widget per pledge) | pledgeHtml, plKick, plPick, plMine | apps/pledge-v3/data/state | Pledge | Phone |
| WID-255 | Training widget: xs size shows today's workout name | Phone home | Widget xs | trainHtml | profiles/{P} | Training, Schedule | Phone |
| WID-256 | Training widget: s size shows workout summary | Phone home | Widget s | trainHtml | profiles/{P} | Training, Schedule | Phone |
| WID-257 | Training widget: m size shows exercises | Phone home | Widget m | trainHtml | profiles/{P} | Training, Schedule | Phone |
| WID-258 | Training widget: l size shows log the whole workout | Phone home | Widget l | trainHtml | profiles/{P} | Training, Schedule | Phone |

## Phone widget: Diet, Cook together, Chores, Grocery, Budget

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-259 | Diet widget: xs size shows calories left | Phone home | Widget xs | dietHtml | apps/nourish-diet-v2/data/state | Diet | Phone |
| WID-260 | Diet widget: s size shows calories and protein | Phone home | Widget s | dietHtml | apps/nourish-diet-v2/data/state | Diet | Phone |
| WID-261 | Diet widget: m size shows next meal with log or skip | Phone home | Widget m | dietHtml | apps/nourish-diet-v2/data/state | Diet | Phone |
| WID-262 | Diet widget: l size shows meal list and quick add | Phone home | Widget l | dietHtml | apps/nourish-diet-v2/data/state | Diet | Phone |
| WID-263 | Cook together widget: xs size shows next recipe | Phone home | Widget xs | recipesHtml | diet state | Diet | Phone |
| WID-264 | Cook together widget: s size shows one recipe | Phone home | Widget s | recipesHtml | diet state | Diet | Phone |
| WID-265 | Cook together widget: m size shows both recipes | Phone home | Widget m | recipesHtml | diet state | Diet | Phone |
| WID-266 | Cook together widget: l size shows both with amounts and method | Phone home | Widget l | recipesHtml | diet state | Diet | Phone |
| WID-267 | Chores widget: xs size shows count due | Phone home | Widget xs | choresHtml | apps/chores/data/* | Chores, Schedule | Phone |
| WID-268 | Chores widget: s size shows next chores | Phone home | Widget s | choresHtml | apps/chores/data/* | Chores, Schedule | Phone |
| WID-269 | Chores widget: m size shows list with ticks | Phone home | Widget m | choresHtml | apps/chores/data/* | Chores, Schedule | Phone |
| WID-270 | Chores widget: l size shows list with undo and later | Phone home | Widget l | choresHtml | apps/chores/data/* | Chores, Schedule | Phone |
| WID-271 | Grocery widget: xs size shows count left | Phone home | Widget xs | groceryHtml | apps/grocery-v4/data/modernState | Grocery | Phone |
| WID-272 | Grocery widget: s size shows items left | Phone home | Widget s | groceryHtml | apps/grocery-v4/data/modernState | Grocery | Phone |
| WID-273 | Grocery widget: m size shows by store | Phone home | Widget m | groceryHtml | apps/grocery-v4/data/modernState | Grocery | Phone |
| WID-274 | Grocery widget: l size shows by store with budget (read only) | Phone home | Widget l | groceryHtml | apps/grocery-v4/data/modernState | Grocery | Phone |
| WID-275 | Budget widget: xs size shows spent this month | Phone home | Widget xs | budgetHtml | budget-profiles/{P}, budget-shared | Budget | Phone |
| WID-276 | Budget widget: s size shows spent and pace | Phone home | Widget s | budgetHtml | budget-profiles/{P}, budget-shared | Budget | Phone |
| WID-277 | Budget widget: m size shows who owes whom | Phone home | Widget m | budgetHtml | budget-profiles/{P}, budget-shared | Budget | Phone |
| WID-278 | Budget widget: l size shows add spending in two taps | Phone home | Widget l | budgetHtml | budget-profiles/{P}, budget-shared | Budget | Phone |

## Phone widget: Calendar, Clock, Insights, Banner, Ticks, Quick links, Notes

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| WID-279 | Calendar widget: xs size shows next event | Phone home | Widget xs | calendarHtml | apps/calendar | Calendar | Phone |
| WID-280 | Calendar widget: s size shows today's events | Phone home | Widget s | calendarHtml | apps/calendar | Calendar | Phone |
| WID-281 | Calendar widget: m size shows week strip | Phone home | Widget m | calendarHtml | apps/calendar | Calendar | Phone |
| WID-282 | Calendar widget: l size shows week with add event | Phone home | Widget l | calendarHtml | apps/calendar | Calendar | Phone |
| WID-283 | Clock widget: xs size shows time | Phone home | Widget xs | clockHtml | clock-profiles/{P} | Clock | Phone |
| WID-284 | Clock widget: s size shows time and next alarm | Phone home | Widget s | clockHtml | clock-profiles/{P} | Clock | Phone |
| WID-285 | Clock widget: m size shows alarms with on/off | Phone home | Widget m | clockHtml | clock-profiles/{P} | Clock | Phone |
| WID-286 | Clock widget: l size shows alarms and focus minutes | Phone home | Widget l | clockHtml | clock-profiles/{P} | Clock | Phone |
| WID-287 | Insights widget: xs size shows week score | Phone home | Widget xs | insightsHtml | computed | All apps | Phone |
| WID-288 | Insights widget: s size shows score | Phone home | Widget s | insightsHtml | computed | All apps | Phone |
| WID-289 | Insights widget: m size shows per-app list | Phone home | Widget m | insightsHtml | computed | All apps | Phone |
| WID-290 | Insights widget: l size shows per-app detail (read only) | Phone home | Widget l | insightsHtml | computed | All apps | Phone |
| WID-291 | Banner widget: xs size shows greeting | Phone home | Widget xs | bannerHtml | hub banner prefs | Calendar, To-Do | Phone |
| WID-292 | Banner widget: s size shows greeting and date | Phone home | Widget s | bannerHtml | hub banner prefs | Calendar, To-Do | Phone |
| WID-293 | Banner widget: m size shows next event and tasks | Phone home | Widget m | bannerHtml | hub banner prefs | Calendar, To-Do | Phone |
| WID-294 | Banner widget: l size shows full banner | Phone home | Widget l | bannerHtml | hub banner prefs | Calendar, To-Do | Phone |
| WID-295 | Recent ticks widget: xs size shows latest tick | Phone home | Widget xs | ticksHtml | tickLog | All apps | Phone |
| WID-296 | Recent ticks widget: s size shows few ticks | Phone home | Widget s | ticksHtml | tickLog | All apps | Phone |
| WID-297 | Recent ticks widget: m size shows list | Phone home | Widget m | ticksHtml | tickLog | All apps | Phone |
| WID-298 | Recent ticks widget: l size shows longer list | Phone home | Widget l | ticksHtml | tickLog | All apps | Phone |
| WID-299 | Recent ticks widget: setting: Both of us or Just mine; show or hide untick events | Phone home | setting: Both of us or Just mine; show or hide untick events | ticksHtml | tickLog | All apps | Phone |
| WID-300 | Quick links widget: xs size shows 2 apps | Phone home | Widget xs | qlinksHtml, qlList | prefs | any | Phone |
| WID-301 | Quick links widget: s size shows 4 apps | Phone home | Widget s | qlinksHtml, qlList | prefs | any | Phone |
| WID-302 | Quick links widget: m size shows 6 apps | Phone home | Widget m | qlinksHtml, qlList | prefs | any | Phone |
| WID-303 | Quick links widget: l size shows 8 apps | Phone home | Widget l | qlinksHtml, qlList | prefs | any | Phone |
| WID-304 | Quick links widget: setting: pick up to 8 apps, at least 1 | Phone home | setting: pick up to 8 apps, at least 1 | qlinksHtml, qlList | prefs | any | Phone |
| WID-305 | Notes and lists widget: xs size shows count | Phone home | Widget xs | notesHtml | apps/checklist/data/state | Checklists, To-Do | Phone |
| WID-306 | Notes and lists widget: s size shows one list | Phone home | Widget s | notesHtml | apps/checklist/data/state | Checklists, To-Do | Phone |
| WID-307 | Notes and lists widget: m size shows list items with ticks | Phone home | Widget m | notesHtml | apps/checklist/data/state | Checklists, To-Do | Phone |
| WID-308 | Notes and lists widget: l size shows chips to pick a list, jot notes | Phone home | Widget l | notesHtml | apps/checklist/data/state | Checklists, To-Do | Phone |
