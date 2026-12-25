# Notes and lists (features/notes + engines/notes)

One widget with two kinds, **Checklist** and **Note** (the old Checklists app and the To-Do sticky notes, merged). Phone first, laptop wide/tall. The design is `design/widgets/notes.html` (approved); the CSS is lifted from it by `extract_css.py` (page chrome left out), the markup follows its functions. Built 2026-12-17 on the new core. **Not committed** (brief).

## What is here
| Where | What |
|---|---|
| `engines/notes/` | The engine. Pure modules (list, rank, dates, reset, reminders, sections, aisles, search, tags, bin, text, starters, capture, exchange, pdf, crypto, automations, legacy, model, merge) and the store-facing parts (`engine.js` core + journal, `engine-items/-life/-share/-lock/-auto/-extras/-reads.js`). `createNotes(deps)` is the one entry. |
| `features/notes/register.js` | `registerNotes({registry, bus, today, nowMin, engine?, onOpen, saveFile, events, dev})`. The Today door calls this only. `features/today/catalog.js` is untouched. |
| First paint (about 21 KB raw): `register.js`, `widget.js` (shell), `views.js`, `model.js`, `html.js`, `fit.js`, `peek.js` | The widget (S, M, L, Wide, Tall) drawn from the engine; `peek.js` draws the last saved screen from kv before any of it loads (the shell maps `peeks.notes`). |
| Loaded after the first paint (idle or first tap): `live.js`, `sheets.js`, `sheets2.js`, `sheets3.js`, `acts.js`, `acts2.js`, `menus.js`, `html2.js`, `dom.js`, `insights.js` | The sheets (folders, links, helper, report), menus and every control (`data-act="nt.<name>|…"`). |
| `dev.html`, `dev.js`, `sample.js` | Dev page with made-up people (Alex, Sam) and lists. `?widgets=notes:L` (S M L W T), `?look=`, `?long=1`, `?many=1` (120 items), `?empty=1`, `?keys=1` (the pretend server has its keys). |
| `make_jobs.py` → `tools/test/jobs/notes-*.json` | Real-click jobs with tap counts. |

Run: `node --test "engines/notes/test/*.test.js"`; `node tools/mutation/notes-bite.mjs` (breaks 3 functions, shows the golden tests fail, restores); `NODE_PATH=$(npm root -g) node features/notes/test/dom.golden.mjs` (browser golden for the note editor's HTML rules);
`node tools/test/training-taps.js tools/test/jobs/notes-l.json --page "features/notes/dev.html?widgets=notes:L" --widths 390,820,1440`; `node tools/test/ui-check.js "features/notes/dev.html?widgets=notes:L" --widths 390,820,1440 --larger`.

## Data model (one record per thing, so two phones never overwrite each other)
Everything is kind `lists` (personal, household, or a circle). Head `{type:'list'|'note', title, html, color, pin, tags[], due, remind, hide, shopping, autoSort, reset, attachments[], locked, enc, from, …}`; item `{type:'item', listId, t, done, parent, assignee, section, order}` (**one record per item**: the old 700,000-character document cap is gone; one tick writes one record); history `{type:'hist', listId, k, t, u}`. `order` is a gapped number so a move writes one record. Deleting is soft (30-day Bin). Sharing moves records between spaces with the same ids.

## Provides to other apps
- **Widget** type `notes` (app `notes`), via `registerNotes`.
- **Bus** (ids only): `note.saved {ref}` when a list or note is made; `checklist.changed {ref}` when a list is finished; `automation.ran {ruleId, ref}` when a weekly reset runs. `notes.changed {refs, source}` after every change (refs = list ids; source local, remote or undo); `lists.reset {ref, count}` when a weekly reset unticks a list (count = items unticked).
- **Engine calls** the integration builder can wire: `upNext()` → `[{ref, listId, title, sub, min:5, act:'tick'}]` (items assigned to the viewer, for Up next); `reminders()` (AUT-016 plan for push); `dueNow()`; `search(q)` and `taskDocs(tasks)` (To-Do feeds its tasks so one search covers notes, lists and tasks); `newList({title, items, type, shopping, due, from:{app,ref}, tags})` and `addItems(id, text)` for apps that make lists (Diet recipe to shopping list, Chores lines, Calendar trip); `insightsInput()`; `activity(id)` / `undoActivity(id)`.
- **Deep links**: `onOpen('notes')` from the header; `acts['nt.open|<id>']` opens a list or note. The retired Checklists `?list=` link opens the note sheet.

## Needs from other apps (ports, all optional; a missing port gives a plain "not connected" message, never an error)
`ports.calendar.trips(from, to) → [event]` (NOTES-TRIP; uses `engines/calendar/trips.js` `isTrip`, `packingList`) or `events()` handed to `registerNotes`; `ports.grocery.stockIn([{name, qty, section}]) → {undo}` (AUT-035N); `ports.todo.add({title, notes, from:{app,ref}}) → {id, undo}` (note to task; item to task); `ports.schedule.addBlock({label, steps}) → {id, undo}` (list to Schedule block); `ports.diet.recipeLines(recipeId) → [name]` (recipe to shopping list). Also `people()` (household names from identity; nothing is fixed to two names), `hasHousehold()`, `me`, `tz`, `call` (the server adapters), `circles` (record port, see Questions), `circleClient` (callables), `device: {resize, listen}`.

## Server contract (what the server builder must provide; `functions/README.md` names that exist are used as they are)
Client side is complete: real request and response handling, a timeout and one retry for slow errors, every error code has a plain message and a fallback (`engines/notes/adapters.js`), and each service has a settings toggle that is **off until the key exists**.
- `aiRun {task, input, requestId}` → `{source:'ai'|'rules', result}`. **New tasks needed** in `functions/ai/tasks.js` (none exist for Notes): `notes.readImage {image:{mediaType,data}, hint}` → `{kind, title, items:[{t,parent?,section?}], text, confidence}` (vision: photo and scan to list or note); `notes.structure {text}`; `notes.sections {items, sections}` → `{assign:[{t,section}]}`; `notes.splitItems {text}`; `notes.tags {title, text, known}`; `notes.summarise {text}`. Schemas are in the header of `engines/notes/ai.js`. Locked notes are refused on the client before any call (`code: locked`).
- Storage callables `adapters.storage.upload {noteId,name,type,size,file}` → `{path}`, `.get {path}` → `{url}`, `.remove {path}`; `adapters.voice.transcribe {audio, lang}` → `{text}` (only when the phone cannot listen itself); `push.schedule {reminders:[{id,kind,ref,date,time,tz,text}]}` / `push.cancel {ids}`. Circles use the real names: `createCircle {app:'notes', name, age16}`, `createCircleInvite`, `previewCircleInvite`, `acceptCircleInvite`, `changeCircleRole`, `leaveCircle`, `removeCircleMember`, `closeCircle`, `myCircles`, `reportItem`, `blockUser`, `unblockUser`.
- Error words used: `auth.required, ai.capped, ai.keyInvalid, ai.outOfCredit, feature.off, entitlement.required, rate.limited, input.invalid, tooLarge, server.error` (see `adapters.js` MESSAGES).

## Locked notes (real end-to-end encryption)
AES-256-GCM on the device (WebCrypto). A random data key is wrapped by a passcode (PBKDF2-SHA256, 600,000 rounds) and by a **recovery key** (shown once, must be typed back before the first lock) and optionally a passkey (WebAuthn PRF, injected). The database holds one sealed blob per locked note and nothing else: title, text, items, tags, due date and photos are inside it, and the old plain item and history records are deleted for good. Search and AI skip locked notes (test: a scan of the whole database for the words finds nothing), a locked note cannot be shared, locks again after 1/5/15/60 minutes. **Losing the passcode and the recovery key means nobody can open it**; the screen says so before the first lock.

## Automations (each: Do it / Ask me / Off, one Undo; Settings sheet)
AUT-016 list due reminder (push text hides the title by default); AUT-035N bought items go to Grocery stock; NOTES-TRIP packing list 3 days before a Calendar trip (with a reminder); NOTES-RESET weekly reset (unticks on its day, once, Undo puts the ticks back); NOTES-SORT shopping items go to the right shelf section; NOTES-TAG suggest a tag; NOTES-WHO suggest who; NOTES-UPNEXT assigned items in Up next. "Ask me" parks a proposal shown as a toast with "Do it".

## P-1: ported, changed or dropped (CEO to read)
- Fixed names "Bhargav"/"Anusha" and the two-owner assignment (`nextAssignee`) → **generalised**: assignment cycles through the household's people from identity (any number, any names). The old `checklist-profile` sign-in choice → **dropped** (sign-in decides who you are). Switch person → **kept as an option** (CEO, DECISIONS 2026-12-21): off by default, the household turns it on in Notes settings (`settings/notesHousehold {switchPerson}`); the other person's lists are view-only unless they gave edit access.
- 700,000-character document cap → **removed** (one record per item; caps are now 5,000 items per list, 300,000 characters per note, 500 lists).
- Arrow buttons ↑↓⇥⇤ (CHK-064) → **menu actions** "Move earlier / Move later", Indent / Outdent (rule: no up/down arrow controls). Drag to reorder: the grip opens the item's tools; dragging an item by its grip moves it (as the old app did); **swipe-to-delete is not built** (the old apps had none; Delete covers the job).
- Toolbar "Undo last change" (CHK-014) → the toast Undo plus a 30-day **History** sheet with its own Undo per change.
- Celebration on finishing (CHK-042) → plain "All N ticked" line with Untick all / Archive it, as the mockup shows.
- The Checklists app and its `?list=` links are retired (DECISIONS); the same features live in the widget and its sheets.
- Per-widget "show this list" on S and M (mockup sample showed different lists in different widgets) → all widgets show the open list; pick it with the chips or the list name.

## Needs native or a paid service (listed, built complete on the client where it is a service)
Photo/scan reading (needs the `notes.readImage` AI task and a key); file storage; voice by the server; push with the app closed; circles server; location reminders (N-22), handwriting/PencilKit (N-23), iOS widget/Siri/share sheet (N-21; Android share target) and Keychain/Face ID unlock are **native-only, not built**; the passkey unlock needs WebAuthn PRF (browser support varies, falls back to passcode and recovery key).

## Questions (for the lead and other builders)
1. Server: please add the six `notes.*` AI tasks (schemas above) and the storage/voice callables (they are not in `functions/README.md`; To-Do invented the same names).
2. (answered) Circles go through the hub port `h.circles()` (`data/store/circles.js`): heads and history are kind `lists`, items are kind `listItems`, each op carries its `kind`. Pass `circles: h.circles` (the function) to `createNotes`; a ready port also works. `features/integration/round3.test.js` reads items with the default kind `lists`: it should read `{kind:'listItems'}` (and watch with `{kind:'listItems'}`) now. I checked that both pass with that change.
3. (done) Items are kind `listItems`; the 700,000-character cap is gone.
4. Insights: K5 reads kind `notes`, but Notes data is in `lists` (notes can be shared with the household). `engine.insightsInput()` hands K5 the data it needs; confirm.
5. (done) `notes.changed` and `lists.reset` are emitted as the catalogue says (`automation.ran` too).
6. A weekly reset runs when the app is opened (and when the day turns while open); with the app closed only the reminder arrives, at the set time (needs push).
7. Keep, Evernote and Apple Notes import readers were written from memory of those formats and tested on made-up samples, **not on real exports**.

## Proof (run 2026-12-17; what was and was not tested)
| Check | Result |
|---|---|
| Engine unit and golden tests `node --test engines/notes/test/*.test.js` | **102 pass, 0 fail** (Round 2 added: bus events and kind `listItems`, screens (summarise, tag suggestions, who, backlinks, report), blind shelf set). |
| Golden vs the live code (`assets/notes-core.js`, `apps/checklist.html`), seeded: 300 random lists through 20 list functions (tops, kids, units, progress, rows in 3 modes, resync, regroup, toggle, edit, delete, clear, reset, indent, outdent, drop, move, add-after, paste, merge), `dueInfo` for 401 days × 4 reference days × 4 time zones (UTC, Auckland, Los Angeles, Kolkata) = 6,416, `ago` in the same zones, sort 200 seeds × 3 modes × pinned, bin at 29/30/31 days, the three starters word for word | roughly 20,000 comparisons, 0 differences |
| DOM rules of the note editor (`dom.js` vs live `N.sanitize/display/plain`, in Chromium): `features/notes/test/dom.golden.mjs` | 1,200 comparisons, 0 differences |
| **The tests bite**: `node tools/mutation/notes-bite.mjs` breaks `toggle` (sub-items not ticked), `dueInfo` (overdue off by one), `parseLines` (first line dropped); each makes the golden tests fail; files restored, tests pass again | 3 of 3 caught |
| Sync torture (`sync.test.js`): 3 devices, 1,000 random edits each (add, tick, edit, move, indent, delete, untick all) with devices going offline and back, 5 seeds | 0 items lost, all three agree on every item, order and text |
| Locked notes (`lock.test.js`, `flows.js`): wrong passcode fails, right one and the recovery key work, a second device opens it, a scan of the whole database finds none of the words, search and AI skip it, it cannot be shared, relocks after the idle time | pass |
| Sharing (`share.test.js`): both people edit a household list, a private list stays private, undo of sharing, circle editor vs viewer through the circle port | pass (circle port is a stub: the real one is a Question) |
| Scale: 5,000-item list (add 5,000 lines in one paste ≈ 0.4 s; one tick writes one record); 300,000-character note; 5,000 notes and lists (12,920 search documents): 100 queries all in the top 3, mean 0.36 ms, worst 18.7 ms | pass (target 50 ms) |
| Section auto-sort (`sections.test.js`) | **Blind set 2 (`eval-blind.js`, 200 items written once, scored once before any change this round): 199/200 = 99.5%** (miss: "digestive biscuits" went to Bakery, not Pantry). Same author as the table, so a real shopper's list may score lower. 300/300 and 61/61 were used to tune the word table: not blind scores. The first blind runs scored 92.1% on the 300 and 57.4% on the 61 before tuning. A truly fresh set is still needed. |
| Tap jobs `tools/test/jobs/notes-{s,m,l,wide,tall}.json`, real clicks (Round 2 rerun, one browser at a time on a busy shared machine, look precision) | L at 390: 26/26 (11 daily ≤ 2 taps, 15 weekly ≤ 3); S at 390: 3/3; Wide at 1440: 5/5; **Not rerun after the Round 2 changes:** L at 820 and 1440 (a run was still going when I stopped), M, Tall, S at 1440 (the browsers were closed repeatedly by other builders' processes; they passed in Round 1 and the first-paint code has changed since). |
| `ui-check` (Round 2 rerun, Larger text, looks precision/almanac/daylight as the tool runs them) | **PASS, 0 warnings**: L at 390/820/1440, Wide at 1440 (the 12 px clip is fixed: the "See all" button had a −12 px margin that stuck out of the right column), S at 390/1440, Tall at 1440. M at 390/1440 PASS with one equal-size "358>358" rounding warning. Empty widget not rerun. |
| `buttons.js` on the L widget, 3 looks, 390 and 1440, 5 states | 0 below target, 0 not shown, no JS errors. Sheets are not measured by this tool (see ui-check and `long.js`) |
| Long-content pass `features/notes/test/long.js`: sheet views × 390/1440 × normal/Larger with long names, huge words, 6-digit numbers (now 64 views incl. the new sheets) | 0 problems |
| Real-click flows `features/notes/test/flows.js` (lock, recovery key, rich note save, History undo, automation mode, service switch off) | all pass |
| Real-click screens `features/notes/test/screens.js`: folders, links and backlinks (and make a missing note), Summarise, Tidy into a checklist, Add summary to the note, tag chips (Ask me), who chip, Report and Block; 390 and 1440 | ALL PASS (also: no sideways overflow on each, no JS errors) |
| Static rules (`tools/check/all.js --static`): C-1 duplicate function names | my duplicates renamed; none of mine remain |
| `core/structure.test.js` (dates not from `toISOString`) | `engines/notes` fixed (now `engines/time`); the one remaining failure is `engines/notify/channels.js` (not mine) |
| Speed (`test/perf.js` and `test/slices.js`, dev page, 500-item list, 4x CPU, GitHub) | A long list is drawn in slices and patched row by row (see Done, Speed). |
| Size | **First-paint widget code 18.3 KB raw (register, widget, views, model, html, fit = 18,304 bytes; 18 KB = 18,432): met, just.** Everything else loads after the first paint: `live.js` (menus, sheets, controls), sheets, acts, insights (only the K5 card, only when that sheet opens), and in the engine the word table, encryption, AI and server clients, PDF, import/export and old-data move (loaded on first use). The engine core is still about 148 KB raw (not part of the 18 KB; `release/build.js` counts it as "engine"). `peek.js` (2 KB, no imports) draws the last saved screen before any of it loads; `node tools/release/build.js` still shows Notes at 42.9 KB gzip until the shell maps `peeks.notes` (not mine to edit). `tools/perf/profile.js` opens whole app doors, Notes has none yet, so I measured with `perf.js`. |
| Not tested | Real Firebase and the emulator (Firestore rules for `lists` were not exercised by me); real phone, real keyboard and screen readers; throttled phone profile; dark mode beyond what `ui-check` covers; the real circle, storage, push, voice and AI servers; Keep, Evernote and Apple import on real exports; two real people |

## Parity
**Against the approved mockup `design/widgets/notes.html`** (every control, checked by the tap jobs and `flows.js` unless noted): widget S, M, L, Wide, Tall with app link, search, more; list chips and the "+" chip; Jot field ("[ ] new list", paste several lines); footer Clear ticked and Make a task; done state with Untick all and Archive it; Other lists (Wide, Tall) with See all; note sheet for a checklist (title field, Kind switch, progress bar, item rows with tick, edit, For: No one/Alex/Sam (names from identity), Indent/Outdent, Make a task, Delete, add field, Untick all, Clear ticked) and for a note (B, I, U, bullets, numbers, text, six colours); Sharing switch (Only me / Shared with the partner); Due None/Today/Tomorrow/Friday/Pick a date; Remind me Off/9:00 on the day/the day before (disabled until a date is set); Pin; Make a task, Archive, Delete; All notes and lists (search, Lists/Archive/Deleted with counts, Restore, Delete forever with a second confirm "Delete for good", New list, From a template); New (Checklist/Note, Name, Sharing, Create, starters and templates with Use). **Different on purpose:** the grip and the arrow-free "Move earlier / Move later" buttons (rule: no up/down arrows); the sheet header says Checklist or Note and the name field is in the body; swipe-to-delete and pointer drag are not built (the Delete and Move buttons do the job). **Added to the mockup** (needed by must-have features): tags, share sheet (groups), lock sheets, files and photos, History, Repeat and reset, settings and automations, import/export, insights, More list, Font and List style selects (live editor had them).

**Against the live feature ids** (`docs/features/checklist.md`, TODO-09x, WID-133..139):
| Ids | Where now |
|---|---|
| CHK-001 switch person | Notes settings › Switch person (off by default); then a person chip on the widget and in All. CHK-010 back to the Hub: the Today widget header link. CHK-015 theme: follows the Hub |
| CHK-011 five views | Lists (chips, All sheet), one list (note sheet), Templates (New sheet), Archive and Deleted (All sheet tabs), History (History sheet and Recent activity) |
| CHK-012 `?list=` link | `widget.open('note', {id})` / `nt.open|id`; the old link is retired |
| CHK-013 toasts with Undo | Every write |
| CHK-014 undo from toolbar | Toast Undo and History Undo (P-1) |
| CHK-030..036 new list, cards, starters, rename, share, due | New sheet, All sheet rows (title, left count, due, Shared/Only you), starters, title field, Sharing switch, Due chips |
| CHK-037 completed items behaviour | Ticked items Stay/Sink/Hide per list (note sheet) and default (settings) |
| CHK-038 reset | Untick all; Repeat and reset (weekly, monthly, daily) with Undo |
| CHK-039/040 archive, delete, restore, delete for good, 30 days | Archive, Delete, Deleted tab, Restore, Delete forever (confirm) |
| CHK-041 merge | One record per item: no list is overwritten; sync torture test |
| CHK-042 celebration | "All N ticked" (P-1) |
| CHK-060..067 items | Add and paste many, tick with parent rule, edit, indent/outdent, Move earlier/later (CHK-064, no arrows), assign (any number of people), delete with Undo, empty state |
| CHK-080/081 templates | More › Save as a template; New sheet › Your template › Use; Delete beside Use |
| CHK-090/091 history | History sheet per list and Recent activity (all), 30 days, each with Undo |
| CHK-100 Hub widget | This widget. CHK-101 reminders | AUT-016 (`reminders()` for push; due-now list) |
| CHK-102 voice read and add | `speak(id)` reads; `command()` / `runCommand()` add ("add milk to the shopping list") and the voice client listens |
| TODO-090..095 sticky notes | Jot into a note, rich editor with Font and List style, colour, pin, "Edited by … · 2 h ago", Bin and Restore; they sync live; no View all shortcut needed (search icon) |
| WID-133..139 | Search, jot, Note/Checklist switch (`setKind`, nothing lost), tick/Clear/Untick, Make a task, assign, due |
| Notes-ten N-01..N-25 | See the Done list below |

## Round 4: the verifier's 11 fails
| # | Fix |
|---|---|
| 1 | One `MessageChannel` per `pause()`; `pause.test.js` fails on the old code |
| 2 | Checklist → Note reads the right argument |
| 3 | A pasted list adds one item per line (jot and add field) |
| 4 | Enter saves an item edit; Escape cancels only the edit |
| 5 | Stay, Sink and Hide apply in the list sheet |
| 6 | An archived list opens from the Archive tab |
| 7 | Settings for WID-141..146; Send a copy (makes a household copy); checklist colour; task sheet (When, How important, Whose, Notes); jot a note in a colour; Enter/Tab/Backspace; Help; Arrange widgets |
| 8 | Hint lines removed or put behind "Why?"; the lock warning stays |
| 9 | Long names end with "…" |
| 10 | Switch person works, off by default |
| 11 | Tick met; the 50 ms task limit on open is not (see Done) |

**For the CEO (P-1):** old per-card pixel resize and Arrange are covered by the widget sizes and Today's edit mode, not rebuilt; "Send a copy" now makes a household copy; a checklist's colour shows as a dot.

## Control by control (`test/parity.js`, real clicks, on GitHub)
| Check | 390 | 1440 |
|---|---|---|
| C1/H-app app link in the widget header (Back to Home is the shell) | pass | pass |
| C12/WID-136 tick from the widget shows "Ticked" toast | pass | pass |
| C4/CHK-013 toast has Undo | pass | pass |
| C4 Undo tapped | pass | pass |
| WID-134 "[ ] name" in the jot makes a new checklist | pass | pass |
| N1/H-jot jot adds a line to the open list (Enter) | pass | pass |
| WID-140 chip opens another list (replaces Back) | pass | pass |
| WID-139/H-task Make a task from the widget gives a toast | pass | pass |
| WID-136 Clear ticked toast with Undo | pass | pass |
| C5/CHK-011 All › list opens the list sheet | pass | pass |
| C13/H-edit Edit opens an inline field | pass | pass |
| C13 Enter saves the edit | pass | pass |
| C13 Escape cancels the edit and keeps the sheet | pass | pass |
| C25 item tools open with one tap (no Edit order mode needed) | pass | pass |
| C15/CHK-064 Move later changes the order | pass | pass |
| C15 Move later has Undo | pass | pass |
| C15 Move earlier moves it back | pass | pass |
| C14/WID-138 assign an item to a person | pass | pass |
| C16 Indent makes a sub-item | pass | pass |
| C16 Outdent tapped | pass | pass |
| C17 Delete item | pass | pass |
| C17 Delete item has Undo | pass | pass |
| C26 Add item with Enter | pass | pass |
| C26 Add item with the Add button | pass | pass |
| C26 several lines add several items | pass | pass |
| C20 rename the list (title field, Enter) | pass | pass |
| C22/WID-138 Sharing: Only me | pass | pass |
| C23 Due: Today | pass | pass |
| WID-138 Remind me 9:00 on the day | pass | pass |
| C23 Pick a date input present | pass | pass |
| C24 Sink tapped | pass | pass |
| C24 Hide hides ticked items | pass | pass |
| C27 Untick all | pass | pass |
| C27 Untick all has Undo | pass | pass |
| H-pin Pin switch present | pass | pass |
| WID-135 Checklist → Note keeps the text | pass | pass |
| WID-135 items are kept in the note | pass | pass |
| WID-135 Note → Checklist back | pass | pass |
| C28/CHK-080 Save as a template confirms | pass | pass |
| C32 New sheet lists the saved template with Delete | pass | pass |
| C32 Delete a template redraws without it | pass | pass |
| C33/CHK-081 Starter Use makes a list | pass | pass |
| C29/CHK-090 History of this list | pass | pass |
| C29 History rows have Undo | pass | pass |
| C9/CHK-091 Recent activity (all lists) | pass | pass |
| C30 Archive a list (toast) | pass | pass |
| C34 Archive tab shows it | pass | pass |
| C34 an archived list can be opened to read (old: Open) | pass | pass |
| C34 Restore from Archive | pass | pass |
| C31 Delete a list (toast) | pass | pass |
| C35 Deleted tab shows it, kept 30 days | pass | pass |
| C35/WID-137 Restore | pass | pass |
| C35 Delete forever asks first | pass | pass |
| C35 gone after confirm | pass | pass |
| N8 Bold button | pass | pass |
| N8 Italic button | pass | pass |
| N8 Underline button | pass | pass |
| N9 Bulleted list button | pass | pass |
| N9 Numbered list button | pass | pass |
| N10 List style select (6 styles) | pass | pass |
| N11 Font select (Serif, Mono, Handwritten, Casual) | pass | pass |
| N8 Ctrl+B makes bold (keyboard shortcut kept) | pass | pass |
| N13 colour picked | pass | pass |
| N12 note text saved after closing the sheet | pass | pass |
| TODO-092 "Edited by … · ago" line | pass | pass |
| N3 note shows in the widget chips | pass | pass |
| N4/H-newnote New › Note › Create makes a note | pass | pass |
| H-menu widget More menu: All notes and lists, From a template, settings | pass | pass |
| N5/TODO-095 View all → All notes and lists | pass | pass |
| C11/CHK-032 empty widget says so | pass | pass |
| C11 empty widget offers New | pass | pass |
| H-send note: More has "Send a copy to <partner>" | pass | pass |
| H-send Send a copy makes it, with Undo | pass | pass |
| H-lcolour checklist colour dots (Hub list card) | pass | pass |
| CHK-030 progress bar / count on the list | pass | pass |
| WID-141 Settings: Show: Both / Notes / Lists | pass | pass |
| WID-142 Settings: Order: Newest / Edited / Oldest | pass | pass |
| WID-143 Settings: Pinned first | pass | pass |
| WID-144 Settings: Text size S/M/L | pass | pass |
| WID-145 Settings: Columns | pass | pass |
| WID-146 Settings: Formatting toolbar: When editing / Always | pass | pass |
| H-taskdlg Make a task asks When / How important / Whose / Notes (Hub dialog) | pass | pass |
| H-help Help ("What do the tools do?") | pass | pass |
| K-enter Enter starts the next item | pass | pass |
| K-enter the next item is added under it | pass | pass |
| K-esc Escape closes only the new field | pass | pass |
| K-tab Tab makes a sub-item | pass | pass |
| K-tab Shift+Tab takes it out | pass | pass |
| K-back Backspace on an empty item deletes it | pass | pass |
| K-back with Undo | pass | pass |
| PASTE widget jot: a pasted list adds one item per line | pass | pass |
| PASTE sheet add field: the same | pass | pass |
| PASTE the sheet shows them | pass | pass |
| WID-141 Show: Notes leaves only notes on the widget | pass | pass |
| WID-142 Order: Oldest | pass | pass |
| WID-143 Pinned first off: Newest leads, not the pinned list | pass | pass |
| WID-144 Text size S < L, never under 13 | pass | pass |
| WID-145 Columns saved | pass | pass |
| WID-146 toolbar hidden until writing | pass | pass |
| WID-146 toolbar shows when writing | pass | pass |
| H-taskdlg asks When, How important, Whose, Notes | pass | pass |
| H-taskdlg a typed name survives picking | pass | pass |
| H-taskdlg task made | pass | pass |
| TODO-090 jot a new note in a chosen colour | pass | pass |
| H-lcolour a checklist takes a colour | pass | pass |
| CHK-001 Switch person is off by default | pass | pass |
| CHK-001 the household turns it on in Settings | pass | pass |
| CHK-001 Sam: their lists and the shared ones, not my private ones | pass | pass |
| CHK-001 view only without edit access | pass | pass |
| CHK-001 back to my own | pass | pass |
| CHK-001 with edit access a tick is saved | pass | pass |
| CHK-001 and Undo takes it back | pass | pass |

## Done (copy of docs/DONE.md, plus the Notes must-pass items). `[x]` = shown with evidence above; `[ ]` = not done or not proven. **The app is NOT done: unticked lines are listed.**
### 1. Nothing lost
- [x] Every feature id has a home or was dropped under P-1 (parity table). Templates can be saved, used and deleted (Delete beside Use in the New sheet).
- [x] Golden tests, 3 time zones where dates matter (4 used); 3 deliberate breaks fail the tests (notes-bite.mjs).
- [x] Parity with the mockup, control by control (above). [ ] A fresh verifier has not repeated it.
### 2. Does the whole job
- [x] Core jobs with real clicks: daily ≤ 2 taps, weekly ≤ 3 (L 78 runs, S, M, Wide, Tall).
- [ ] Every Must and Should feature in notes-ten built: built = search (notes, lists, tasks), tags and folders, links and backlinks (engine), photo/scan attachments with the OCR adapter, one record per item, auto-sort by shelf with learning, household and circle sharing (circle port stubbed), weekly reset, packing list from a trip, locked notes with recovery key, undo/restore, import (Keep, Evernote, Apple), export (md, text, PDF), voice and commands. **Round 2 added screens:** tag folders, links and backlinks, Summarise and Tidy into a checklist (behind the AI toggle), Report and Block, suggestion chips for NOTES-TAG and NOTES-WHO (`test/screens.js`). **Not built / not proven:** pointer drag and swipe (P-1 note), location reminders N-22, handwriting N-23, native widget/Siri/share sheet N-21, backups to a server, the nightly backup schedule (`backup()` exists), NOTES-TAG "Do it" has no UI test, the report call is only tried against a stub (no real server).
- [x] Automations AUT-016, AUT-035N, NOTES-TRIP, NOTES-RESET, NOTES-SORT, NOTES-TAG, NOTES-WHO, NOTES-UPNEXT: each with Do it / Ask me / Off (Settings) and Undo; tested in `automations.test.js` and the engine tests. [ ] NOTES-TAG and NOTES-WHO are engine-only: no suggestion chip draws "Ask me" proposals for them yet (tags are suggested from More › Suggest tags).
- [x] Insight card K5 (pinned notes) from `engines/insights`, in the Insights sheet. [ ] It is the only Notes card in analytics-ten.md; "with real data" was checked on made-up data only.
- [ ] Cross-app links both ways: the engine side is built (ports above); not wired or tried by me (integration builder).
- [x] Sharing behaviour per the model in tests (household both edit; viewer cannot change; a partner without access sees nothing, `share.test.js`). [ ] Not run against the Firestore emulator.
### 3. Quality
- [x] ui-check 3 looks × 390/820/1440 × Larger text: PASS (warnings listed). [ ] "light and dark": only what the tool does.
- [x] No overflow with long content (long.js and `?long=1`). 
- [x] buttons.js: 0 below target (widget only).
- [x] Accessibility: contrast, targets, 13 px checked by ui-check; labels on every control. [ ] Screen reader and keyboard walk-through not done; reduced motion not tested.
- [x] Speed (500-item list, 4x CPU, GitHub, three runs of `perf.js`): no task over 50 ms on open, tick or tap; first screenful 116–119 ms, all rows 1.15–1.18 s; tap to painted tick 40–58 ms. The rows are drawn in slices (`live.js` `fillRows`), use `content-visibility:auto` and local icon symbols. [ ] A tick while scrolled far down the list still made tasks of 53–134 ms (`slices.js`). Find in page during and after the fill was checked locally (Chromium 158); GitHub's Chromium 131 has no working `window.find`, so those two checks are skipped there.
- [x] Offline: sync torture with offline gaps. [ ] Not tried in a real browser offline.
- [ ] Design critic. [ ] `rules-check` full run for my files (static C-1 passed; the full run was not completed).
### 4. Safe and legal
- [ ] Security reviewer (Firestore rules and emulator tests for `lists` with circles, entitlement checks, safe HTML): `dom.js` and `safeHtml` sanitise; the rest not reviewed.
- [ ] Compliance reviewer. [ ] Privacy reviewer (no personal data in this code or docs: made-up names only).
### 5. Built for everyone
- [x] Nothing fixed to the first two owners: names, profiles, two-person assignment removed; people come from identity (P-1 list).
### 6. Proven with people
- [ ] Both owners tried it. [ ] Re-rated.
### Notes must-pass items (notes-ten)
- [x] Search across notes, lists and tasks, ≤ 50 ms on 5,000 notes (worst 18.7 ms).
- [x] Tags. [x] Attachments and OCR **client side complete** [ ] but off until the server has `notes.readImage` and storage.
- [x] List items one record each; the 700,000-character cap is gone.
- [x] Auto-sort to store sections (word table with learning; blind set 99.5%).
- [x] Shared lists live for the household [ ] and circles (stub port).
- [x] Weekly reset lists. [x] Packing list from a Calendar trip (engine and automation; [ ] the Calendar port not wired).
- [x] Locked notes: real end-to-end encryption, recovery key; search and AI skip locked notes (tests).
- [x] Undo and restore for deleted notes and lists (Bin 30 days, History 30 days).
- [x] Insight card through `engines/insights`.
- [x] Open a 500-item list in under 150 ms: the first screenful in 116–119 ms at 4x CPU.

## Not done (short list)
Swipe-to-delete; a tick far down a long list can still make a task over 50 ms; NOTES-TAG "Do it" is tested in the UI only for Ask me; the peek is built and tested alone but the shell does not map it yet; Firestore emulator tests; screen-reader pass; `rules-check` full run; blind test set for shelf sorting; `native/ios` items.

## Launch round (2026-12-22): what was added
| Plan | Feature | Where | Files | Limits |
|---|---|---|---|---|
| N-10 | Mic on the widget jot, the New sheet and the add box | mic button | `device.js`, `acts3.js` | Browser speech; else record and `voiceTranscribe` when that helper is on. Words land in the box; the person adds them |
| N-12 | Voice note | sheet "Voice note" | `sheets4.js`, `device.js` | Sound stays in IndexedDB on the phone that made it (server `storagePut` takes no audio types) |
| N-21 | Shared text, link, recipe | sheet "Shared to Notes" (`?noteshare=1&title&text&url`) | `register.js`, `share-sw.js` | **Not wired**: the manifest's one share target is Grocery's; patch in the review folder needs the CEO |
| N-22 | Remind me at a place | sheet | `places.js`, `engines/notes/smart.js` | Only while the app is open; in-app toast |
| N-23 | Draw and handwrite with Undo/Redo | sheet | `sheets4.js`, `acts3.js` | Strokes saved on the record (capped), no handwriting-to-text without AI |
| N-26 | Suggestions while typing | add box chips; browser list on the widget | `engine-extras.js` (was broken: returned nothing) | Own history only |
| N-06 / N-25 | Pack for a trip; add from a recipe | New sheet; note sheet | `engine-more.js`, `features/integration/ports.js` | |
| N-09 / N-24 | Ticked to Grocery stock; assigned items in Up next | note sheet; To-Do Up next | `ports.js`, `needs.js` | |
| N-14 | Group members, roles, remove, look-only invite, preview before joining | Sharing sheet | `sheets2.js`, `hub-core.js`, `engine.js` | |
| — | Item photo (small, on the record), price, running total | item tools | `smart.js`, `sheets4.js` | |
| — | Text read from attached photos and scans (searchable) | attach | `acts.js`, `search.js` | Needs the AI key; typed (not scanned) PDFs are not read |
| — | "Linked from" and "Mentioned in" inside a note | note sheet | `engine-more.js` | |
AI tools (N-11, N-13 attachments, N-16) stay off without keys and say so ("AI off").

## Laptop page (701 px and wider, design/laptop-pages-a.html, notes-*)
`laptop-hook.js` claims the `#notes` route; `laptop.js` + `notes-lap.css` load when it opens. The open list or note is a "pane" drawn by `live.js`
(same ticking, editing, dragging and Undo as the sheet); other sheets sit on the right. Test: `node features/notes/test/laptop.js` (SHOTS=folder).
Release build with emulators (A10, A11, and the page beside the sidebar): `features/notes/test/offline.js`.

## Gaps from the 2026-12-23 rating (built)
- **Gap 2, headings and Markdown.** The editor keeps `h1`-`h3` and a checklist inside a note (`<ul class="chk">`, `<li class="done">`; `dom.js`, a deliberate difference from the live sanitize, so the DOM golden test leaves heading inputs out).
  Typing at the start of a line: `# `, `## `, `### ` heading; `- ` or `* ` bullets; `1. ` numbers; `[ ] ` checklist (`features/notes/md-keys.js`, browser editing commands so Ctrl/Cmd+Z undoes them). Markdown pasted as plain text becomes formatting (`engines/notes/markdown.js` `mdToHtml`, escaped first). The toolbar gains a **Checklist** button and a **Text style** menu (Title, Heading, Subheading, Body); a checklist line ticks with a tap on its box or Ctrl/Cmd+Enter. Export writes the headings and ticks back as Markdown (`noteLines` carries `h`).
  Tests: `engines/notes/test/markdown.test.js`, `features/notes/test/markdown.js` (real browser, 390 and 1440), jobs in `notes-l.json`. Not done: a screen reader does not hear a note checklist line as a checkbox (the box is drawn in CSS); tables and links to a heading.
- **Gap 3, real folders and smart folders.** `head.folder` is one path ("Home/Garden", up to 3 steps); empty folders are kept in `settings.folders`; tags are unchanged. Smart folders are saved searches in `settings.smart` (`{name, q, kind, tag, folder, due, pinned, left, shared}`, `engines/notes/folders.js` `smartMatch`). Engine: `folderTree`, `inFolder`, `makeFolder`, `renameFolder`, `removeFolder`, `moveToFolder`, `smartFolders`, `smartItems`, `saveSmart`, `removeSmart` (`engine-folders.js`), each with Undo.
  Screens: the Folders sheet (More, Folders) lists folders, smart folders, then the tag folders as before; a folder opens with its notes, Rename, a folder inside, Remove; "Move to a folder" is in a note's More sheet and the laptop list menu (`sheets5.js`, `acts4.js`). Tests: `engines/notes/test/folders.test.js`, `features/notes/test/folders-ui.js`, jobs in `notes-l.json`. Filing a note on the phone takes 5 taps (marked once; 3 on the laptop).
- **Gap 1, a full-screen phone page: mockup only** (`/home/claude/work/review/gaps/notes/gap-phone-page-*-390.png`), waiting for the CEO's OK. The laptop page is unchanged.
- Kit: `folder` and `heading` icons added to `design/kit/icons.svg` (Lucide, the kit's line style; also in `tools/design/build_sprite.py`). Folders use `folder`; a link to a heading uses `heading` in the Links sheet (the Text style menu has no room for an icon).
- **Gap 4, a reminder at a chosen time (built 2026-12-23).** `head.remindAt` ("18:30"; only on lists that have one, 09:00 otherwise): the Due sheet shows an "At" time field once a reminder is on; push records carry that time (`engines/notes/reminders.js` `remindTime`). Engine `setRemindAt` with Undo. Tests: `engines/notes/test/remind-time.test.js`, `features/notes/test/remind-versions.js`.
- **Gap 12, version history of a note's text (built).** Before an edit the old text is kept in a History record (`k: 'text'`), at most once every 10 minutes, for 30 days like other History rows; none for locked notes or with History off. History shows "Earlier text" with **Bring back** (Undo on the toast). Engine `versions`, `restoreVersion`. Tests: `engines/notes/test/versions.test.js`, `features/notes/test/remind-versions.js`.
- **Gap 10 (part), the daily note (built).** More › Today's note opens one note a day, made the first time with the date as its title (`head.daily`); Undo removes a new one. Job "open today's note" (2 taps). Tables, links to a heading and a deeper outline are not built.
- **Gap 10, tables and links to a heading (built 2026-12-23, third round).** A note keeps tables (`table`, `tbody`, `tr`, `th`, `td`, no attributes; `dom.js`). The editor's **Table** menu inserts a table (the cursor goes to the first cell) and adds or deletes a row or a column where the cursor is; Tab and Shift+Tab move between cells, Tab in the last cell adds a row, and Tab on an empty last row takes that row away and leaves the table (so Tab never traps the keyboard). A pasted Markdown pipe table becomes a table; export writes it back (`| a | b |` with a `| --- |` line under a header row); search reads every cell. Inserting goes through the browser's editing command (Ctrl/Cmd+Z); adding or deleting rows and columns changes the page directly, so Ctrl/Cmd+Z may not undo those (the note's History keeps the earlier text).
  `[[Note#Heading]]` links to a heading: the Links sheet shows "Note › Heading" and opens the note with that heading at the top and the cursor on it; a missing heading says so and opens the note. Engine `links()` gives `{title, heading, to, found}`, `headings(id)`; backlinks still count. Tests: `engines/notes/test/tables-links.test.js`, `features/notes/test/tables-links.js` (browser, 390 and 1440).
- **Dark mode for the gap screens:** `features/notes/test/dark-check.js` and `features/todo/dark-check.js` read real pixels (4.5:1, 3:1 for large text) in light and dark at 390 and 1440. The Notes check covers a note with a heading, a checklist and a table, History with earlier text, the reminder time, Folders and the smart folder form. The To-Do check covers steps inside steps, the repeat More panel and the keep-reminding chips.

## The phone page (CEO 2026-12-24, gap 1, built)
`laptop-hook.js` opens the Notes page (`#notes`) at every width. Under 701 px (`.nt-ph`) it is full screen above the tab bar: the title, search with New and "…", the tabs scrolling sideways, the list, and the empty-state offer (New checklist, New note, From a template). A tap on a row opens the checklist or note over the list with **All notes** to go back (`nt.lapdesel`); nothing opens by itself on the phone. No "Back to Today" (the tab bar is there). Every widget control is on the page or its menus (`features/todo/phone-parity.js`, which covers both apps). Proof: `features/notes/test/phone-page.js` (the real door, 390 and 1440), tap jobs `tools/test/jobs/notes-door.json` (the Today door at `#notes`, mapped in `tools/test/tapcount-all.js`).

## Two people editing one note at once (gap 8, built)
A save carries the text the edit started from (`setHtml(id, html, {base})`, set when the editor takes focus). If the note changed on another device since, the two edits are joined block by block (`engines/notes/merge3.js`: lines, headings, lists and tables are blocks; a block only one side changed takes that side; a block both changed keeps both versions, theirs first). The editor then shows the joined text and says so on a toast. This is not live co-editing letter by letter (a CRDT); it keeps everything both people typed. Tests: `engines/notes/test/merge3.test.js` (two phones on one server).
On the phone the page sits before the shell in reading and Tab order, and the shell under it leaves the page, so nothing hidden can take focus (A6). `tools/test/doors-open.js` expects the page on the phone.

## A third level in a checklist (gap 10, deeper outline; built 2026-12-24)
An item can sit inside a sub-item (three levels at most, `engines/notes/list.js` `MAX_DEPTH`). Indent on a sub-item (the item's tools, or Tab while editing it) puts it inside the sub-item above; Outdent takes it out one level; a sub-item with items inside counts through them, a tick takes everything inside, delete takes everything inside, Move earlier / later keeps them together. Lists of two levels behave exactly as the live app (golden-list.test.js leaves only the new sub-item Indent out). Tests: `engines/notes/test/list-depth.test.js`, `features/notes/test/list-depth.js` (browser, 390 and 1440).

## Offline proof (A11b)
`test/rules/offline-notes.test.js` (rules emulator): with the network off, a new list, an added and a ticked item, an edited note and a deleted one show at once and reach the server on reconnect.

## Gaps from the 2026-12-25 rating (built)
- **Phone tab row (gap 7).** The row still scrolls sideways, now with a fade only at an end that has more (`core/ui/scroll-edges.js` sets `data-more`; the mask is in `notes-lap.css`). A flick comes to rest on a tab's start, and the divider bars are hidden on the phone. The tab you pick is scrolled fully into view. If the edge would fall in a gap, the tabs get 1 to 6 px more side padding so some letters sit under the fade (`padFor`). The laptop row is unchanged. Tests: `core/ui/scroll-edges.test.js`; `features/todo/phone-tabs-check.js` (both apps, 390 and 1440, light and dark); jobs "Archive (tab)" and "Notes settings (the gear tab)" in `notes-door.json`.
- **"Shared to Wrenna" offers To-Do.** "Add to To-Do" (`nt.shtodo`, words only; a picture alone offers no To-Do) hands the words to `todo/#todo?todoshare=1&title&text&url`. To-Do shows them in its capture sheet as a task to check before it is added (`features/todo/register.js`). Test: `features/notes/test/share-door.js`.
- **Page weight (gap 8).** `#notes` is a route of the Today door. The release build now preloads Today's own modules there only when the hash is `#today` (`tools/release/build.js`); on `#notes` they load when the shell asks, as on other doors. See the To-Do README and the report for the numbers.
