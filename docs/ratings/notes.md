# Rating: Notes and lists

Date 2026-12-17. Method: [METRICS.md](METRICS.md). Scope: sticky notes (To-Do, TODO-090…095) and Checklists (`apps/checklist.html`, CHK-xxx), which the new design merges into the "Notes and lists" widget. Evidence: `features/checklist.md`, `features/todo.md` (Notes), `design-system/core-jobs-2.md` §12, `features/home-map-pledge-clock-checklist.md`, `architecture/17-automations-2.md` (AUT-016), `DATA-MODEL.md` §2, `PERFORMANCE.md`, `CHECKS-BASELINE.md`.

Columns: *Old* = live; *New (drawn)* = mockups plus decided rules; *New (planned)* = all homes drawn and built. Core-jobs §12: 19 jobs; 7 done in the widget now, 5 designed, 7 missing.

## 1. Scores

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 6.2 | 4.5 | 6.7 |
| M2 | Automation (20%) | 6.3 | 4.7 | 7.0 |
| M3 | Ease of use (15%) | 6.5 | 6.5 | 8.0 |
| M4 | Cross-app links (10%) | 5.5 | 7.5 | 8.5 |
| M5 | Reliability and data safety (10%) | 7.0 | 8.0 | 8.5 |
| M6 | Speed (5%) | 8.5 | 5.0 | 7.5 |
| M7 | Accessibility and readability (5%) | 4.0 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 7.5 | 8.0 | 8.5 |
| M9 | Design quality (5%) | 5.0 | 8.0 | 8.5 |
| | **Weighted total** | **6.3** | **6.0** | **7.6** |

### Evidence
- **M1.** 32-feature list. Old 20/32 (19 Y + 2 partials, e.g. recipes via Grocery). New drawn 14.5/32; planned 21.5/32. Not in Old or New: folders/tags for notes, note search (Old), attachments, voice notes, handwriting/OCR, locking, backlinks, AI structuring, widgets.
- **M2.** Old: 12 of 19 jobs need no typing = 63% (typing: jot, start list, add items, edit item, rename, rich note, search). Auto: due-list reminders (AUT-016 parity), voice add (CHK-102). New drawn: 9 of 19 no-typing jobs drawn or designed (open list, tick, untick all, assign, share, due date, archive, make task) = 47%; planned 7.0 adds voice/command add and starter lists.
- **M3.** Old: checklists live in a hidden app (not a Hub tile, reached from the widget); notes live inside To-Do behind a phone sheet (2 taps). New: Jot field on the widget, 1 tap; note sheet from a row 2.
- **M4.** Old: Hub widget deep link (`?list=`), reminders for due lists, voice, make a task from a note (WID-139). New: rules grammar "add X to list Y", Reminders engine, task-from-note.
- **M5.** Old: merge newest-wins per list (CHK-041), recently deleted 30 days, archive, history, toast Undo (in-memory, last 10 only), live sync by listener; risk: whole-document 700,000-character cap and "transactions + merge by `u`: Low" (DATA-MODEL §2.3). New: per-record writes (CHK-041 → Sync), Bin and Restore designed, one Undo per change.
- **M6.** Old: Checklists 62 KB (22 KB gz), the only app page under S-2; first/largest paint 0.72/0.76 s; 8 reads; passes everything. Notes inside To-Do inherit its 278 KB. New: part of Today.
- **M7.** Old: not in the five contrast-checked pages (estimate); list reorder uses ↑/↓ arrow buttons and ⇥/⇤ glyphs, which breaks the "no up/down arrow controls" rule (CHK-064, CHECKS U-6: 2 flagged). New: drag handle and swipe, rules only.
- **M8.** Old: each list Private or Shared, item owner, live sync. New: share and assign designed, share levels.
- **M9.** Old: original look on the Checklists page; sticky-note lane is attractive. New: premium widget.

## 2. Feature list from the whole market (notes and shared lists)

| # | Feature | Seen in | Tag | Old | New drawn / planned |
|---|---|---|---|---|---|
| 1 | Quick jot | Keep, Notes | C | Y | Y / Y |
| 2 | Checklists with tick | all | C | Y | Y / Y |
| 3 | Rich text (bold, lists) | Notes, Notion, Bear | C | Y | N / Y |
| 4 | Colour | Keep | C | Y | N / Y |
| 5 | Pin | Keep, Notes | C | Y | N / Y |
| 6 | Folders and tags | Notes, Obsidian, Notion | C | N | N / N |
| 7 | Search | all | C | N | N / Y |
| 8 | Real-time sharing | Keep, Notes (up to 100 people), AnyList | C | Y | Y / Y |
| 9 | Assign an item | AnyList households, Notion | R | Y | Y / Y |
| 10 | Time reminders | Keep, Reminders | C | Y | Y / Y |
| 11 | Location reminders | Keep | R | N | N / N |
| 12 | Templates / starter lists | AnyList (meal plan templates), Notion | C | Y | N / Y |
| 13 | Untick all to reuse | AnyList, Reminders | C | Y | Y / Y |
| 14 | Sub-items | Notes, Notion | C | Y | N / Y |
| 15 | Drag to reorder | all | C | Y | N / Y |
| 16 | Trash with restore | Keep, Notes | C | Y (30 days) | Y / Y |
| 17 | Archive | Keep | C | Y | Y / Y |
| 18 | Undo | most | C | Y | Y / Y |
| 19 | Auto-sort items into store sections | AnyList | R | N | N / N |
| 20 | Paste many lines, get many items | few | R | Y | Y / Y |
| 21 | Recipes and meal plan linked to a list | AnyList | R | P (Grocery and Diet apps) | P / P |
| 22 | Attachments: photos, scans, links | Notes, Keep | C | N | N / N |
| 23 | Voice note with transcription | Keep, Notes | R | N | N / N |
| 24 | OCR, handwriting, drawing | Keep, Notes | R | N | N / N |
| 25 | Lock or encrypt a note | Notes, Joplin | R | N | N / N |
| 26 | Widgets and lock-screen capture | AnyList, Keep, Notes | C | N | N / N |
| 27 | Make a task from a note | Keep (reminder), Notion | C | Y | Y / Y |
| 28 | Backlinks, graph | Obsidian | R | N | N / N |
| 29 | Works offline | all | C | P | Y / Y |
| 30 | History of who changed what | Notion, Notes | R | Y | Y (app) / Y |
| 31 | Add by voice assistant | AnyList (Siri), Keep | C | Y (Hub voice) | Y / Y |
| 32 | AI structure or summarise | Keep Live, Notion AI | R | N | N / N |

## 3. Top 5 missing features, ranked
1. **Search across notes and lists** (#7): the first thing missing once there are 30 notes.
2. **Attachments: photo and scan** (#22): shopping receipts, prescriptions, a photo of the wifi sticker.
3. **Auto-sort list items into sections** (#19): AnyList's best trick; Grocery already knows store and category, so extend to any list.
4. **Folders or tags** (#6): needed once lists grow; keep it light (a tag per list).
5. **Widgets and quick capture outside the app** (#26): a note is only useful if it is 2 seconds away.

## 4. Manual-entry jobs that could be automated
- Typing items into a list: paste and voice exist; add "make a list from a photo of a handwritten list" (OCR, AI).
- Packing, weekly reset, moving day lists: starter lists exist (CHK-033); auto-create the list the day before a trip in Calendar or a due date in Schedule.
- Ticking the same recurring list weekly: reset by itself on a schedule (CHK-038 is manual) and remind.
- Assigning items: remember who usually does which kind of item.
- Moving ticked shopping lists into Grocery stock: AUT-035 covers Grocery, not free lists.

## 5. Standout features from the wider market

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| AnyList | Auto-categorise into store sections you can reorder; shared lists with live check-off; recipe import; meal-plan templates; Siri; widgets ([App Store](https://apps.apple.com/app/anylist/id522167641)) | The reference shared list | Sections and live check-off fit; recipes are Grocery/Cook territory |
| Google Keep | Colour, labels, pin; time and location reminders; real-time share; OCR of photos; voice memos with transcription ([ClickUp](https://clickup.com/blog/google-keep-vs-apple-notes/)); Keep Live structures notes with Gemini ([Zapier](https://www.zapier.com/blog/best-note-taking-apps)) | Fast capture, many input types | OCR and voice via paid AI; colour/pin fit |
| Apple Notes | Folders, tags, Smart Folders; scans; handwriting; sharing up to 100 people; lock by PIN or Face ID (ClickUp) | Complete everyday notes | Tags and lock are plausible; handwriting no |
| Obsidian | `[[` links, backlinks, graph view; Markdown; plugins (Zapier) | Connected knowledge | No: a household does not need a graph |
| Notion | Shared pages, checklists, databases, AI agents (Zapier) | Flexible | Too heavy |
| Joplin | Open source, Markdown, end-to-end encryption, imports Evernote (Zapier) | Private data | Encryption of sensitive notes could fit later |
| OneNote | Freeform canvas, audio, stylus (Zapier) | Free layout | No |

## Sources
- AnyList: https://apps.apple.com/app/anylist/id522167641
- Google Keep vs Apple Notes: https://clickup.com/blog/google-keep-vs-apple-notes/
- Best note-taking apps (OneNote, Notes, Keep, Notion, Obsidian, Joplin, Evernote): https://www.zapier.com/blog/best-note-taking-apps

## Limits
Bear, Standard Notes, Listonic and Bring! were searched for but not opened; they are not rated here. Keep and Apple Notes were read through roundups. Old Checklist scores come from docs and the baseline; the Checklist page was not run in this task. New scores are design scores.
