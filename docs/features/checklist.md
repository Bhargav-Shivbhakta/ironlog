# Checklists: feature list

App: `apps/checklist.html` (original look; no v2 layer). Not shown as a Hub tile (hidden app, reached from the Hub Notes & lists widget or its own link). IDs `CHK-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/checklist.md](../system-map/checklist.md).

Notes:
- Data: `apps/checklist/data/state` (all lists for both people). Browser key `checklist-profile`. Lists are Private (owner only) or Shared with both. A list can be opened directly from a link `checklist.html?list={id}` (the Hub Notes widget uses this).
- Phone/laptop: single responsive layout; drag to reorder on laptop and touch, arrow buttons while in "Edit order" mode.

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| CHK-001 | Switch between the two people (their private lists); remembered | Top | Bhargav, Anusha | `setProfile`, `paintWho` | browser `checklist-profile` | Hub profile | Phone and laptop |

## Navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-010 | Back to the Hub | Top | "← Back to Home" | link | none | Hub | Phone and laptop |
| CHK-011 | Five views: Checklists (all lists), a single Checklist, Templates, Archive, History | Navigation | Checklists, Templates, Archive, History, "← All checklists", "← Back" | `show`, `vLists`, `vList`, `vTemplates`, `vArchive`, `vHistory` | state | none | Phone and laptop |
| CHK-012 | Open a specific list from a link (`?list=`) | Start | none | `open_` | state | Hub Notes & lists widget | Phone and laptop |
| CHK-013 | Toast messages with Undo ("Archived", "Item deleted", "Template deleted") | Whole app | ↶ Undo | `toast`, `undo`, `snap` | in-memory undo (last 10) | none | Phone and laptop |
| CHK-014 | Undo the last change from the toolbar ("Nothing to undo" when empty) | Whole app | ↶ Undo | `undo` | in-memory | none | Phone and laptop |
| CHK-015 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Lists

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-030 | Create a new checklist (named), private or shared | Checklists | ＋ New checklist, name field | `newList` | state | Hub widget | Phone and laptop |
| CHK-031 | List cards with title, progress (done of total), sharing badge (Private / Shared), due info (Due today, Due tomorrow, Due {date}), recent activity time | Checklists | cards, Open | `card`, `prog`, `dueInfo`, `ago` | state | none | Phone and laptop |
| CHK-032 | Empty states ("No checklists yet", "Nothing here yet") | Checklists | text | `vLists` | none | none | Phone and laptop |
| CHK-033 | Start from a starter or a template (Start from a template; Starters such as packing for a trip, weekly reset, moving out day, check every cupboard) | Checklists | Start from a template, Starters, Use | `useStarter`, `useTemplate`, `STARTERS` | state | none | Phone and laptop |
| CHK-034 | Rename a list | List | title edit | `renameList` | state | none | Phone and laptop |
| CHK-035 | Make a list Shared with both or Private to the current person (private clears item owners) | List | Shared with both / Private to {name} | `setOwner` | state | none | Phone and laptop |
| CHK-036 | Set or clear a due date on a list | List | Due date | `setDue` | state | Hub reminders for due lists | Phone and laptop |
| CHK-037 | Choose how completed items behave: stay in place, sink to bottom, or are hidden | List | mode button (cycles) | `cycleHide` | state | none | Phone and laptop |
| CHK-038 | Reset (untick all) to reuse a list | List | "Reset (untick all)", "Reset to reuse" | `resetList` | state | none | Phone and laptop |
| CHK-039 | Archive a list ("Archive it") when complete; restore from Archive; "Nothing archived." | List / Archive | Archive, Archive it, Restore | `archive`, `restoreList`, `vArchive` | state | none | Phone and laptop |
| CHK-040 | Delete a list forever (confirm "Delete this list for good?"); Recently deleted (kept 30 days) with Restore | List / Archive | Delete, Delete forever, Restore | `delList`, `goneList`, `restoreList` | state | none | Phone and laptop |
| CHK-041 | Merge lists changes from two devices without losing edits (newest wins per list) | Background | none | `mergeLists`, `save`, `flush` | state | none | Background |
| CHK-042 | Celebration when a list is completed ("Complete") | List | animation, badge | `celebrate` | none | none | Phone and laptop |

## Items

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-060 | Add an item; paste several lines to add many ("Add an item… (paste a list to add many)") | List | Add, input | `addFrom`, `addItems`, `pasteAdd`, `parseLines` | state | none | Phone and laptop |
| CHK-061 | Tick or untick an item; parent items tick automatically when all sub-items are done (shown as ✓ or – for partial) | List | check circle | `toggle`, `resync`, `units`, `itemRow` | state | none | Phone and laptop |
| CHK-062 | Edit an item's text in place | List | text | `editText` | state | none | Phone and laptop |
| CHK-063 | Indent / outdent to make sub-items | List (edit order) | ⇥ / ⇤ | `indent`, `outdent`, `kids` | state | none | Phone and laptop |
| CHK-064 | Reorder items by dragging (grab handle) or with arrow buttons | List | Drag to reorder, ↑ / ↓, "Edit order" / "Done editing" | `dStart`, `dOver`, `dLeave`, `dDrop`, `dEnd`, `dropOn`, `move` | state | none | Phone and laptop |
| CHK-065 | Assign an item to a person on a shared list (tap the circle: Bhargav, Anusha, none) | List | owner chip (initial or +) | `assign` | state | none | Phone and laptop |
| CHK-066 | Delete an item (Undo toast) | List | ✕ | `delItem` | state | none | Phone and laptop |
| CHK-067 | "No items yet" empty state | List | text | `vList` | none | none | Phone and laptop |

## Templates

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-080 | Save a list as a template ("Saved as a template") | List | Save as template | `saveTemplate` | state | none | Phone and laptop |
| CHK-081 | Templates page: "Your templates" and built-in Starters; Use creates a new list; delete a template | Templates | Use, Delete | `vTemplates`, `useTemplate`, `delTemplate` | state | none | Phone and laptop |

## History

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-090 | Activity history of everything that happened (created, added, ticked, unticked, deleted, edited, renamed, reset, shared, due date, archived, restored) with who and when | History | "Everything that happened" | `hist`, `vHistory` | list `hist` (last 150 per list) | none | Phone and laptop |
| CHK-091 | History for one list ("{title} history"); "No activity yet." | History | filter by list | `vHistory`, `S.hfilter` | list `hist` | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| CHK-100 | Hub Notes & lists widget shows lists and opens one in Checklists ("Open in Checklists: templates, history…") | (Hub) | none | `ntKick`, `voiceClLoad` | state | Hub | See widgets.md |
| CHK-101 | Hub reminders for lists with a due date (lead times) | (Hub) | none | reminder builder in `assets/app.js` | state | Hub | See integrations.md |
| CHK-102 | Voice assistant can read and add to checklists | (Hub) | none | `voiceClLoad` | state | Hub voice | See integrations.md |
