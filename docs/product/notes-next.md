# Notes and lists: what we must build next

Date 2026-12-17. Scope: sticky notes (To-Do) and Checklists, merged into the "Notes and lists" widget. Sources: `ratings/notes.md`, `ratings/market/notes.md`, `design-system/core-jobs-2.md` §12, `architecture/17-automations-2.md` (AUT-016), `architecture/10-ai.md`, `DATA-MODEL.md` §3.4, `ceo-requests-2026-12-17.md`.

Scores: Old 6.3, New drawn 6.0, New planned 7.6. AnyList 8.0, Apple Notes 7.9, Google Keep 7.4.

## 1. Verdict

- Our lists are the best in the market for a household: shared, assigned, due-date reminders, untick-all to reuse, paste many lines, a note becomes a task. But our **notes** are weak. No search, no folders or tags, no attachments, no lock. At 30 notes the app breaks down; Apple Notes and Keep do not.
- AnyList is the best shared list (live check-off, auto sections in store order, Siri, widgets). We beat it on breadth; we lose on list polish and capture speed.
- Planned 7.6 is the lowest of all our apps on paper. Fix search, tags and sections first, because they are cheap and everyone notices their absence.

## 2. Missing, ranked

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Note sheet**: edit item text, delete with Undo, indent and reorder, rename, owner, share, due and reminder, bin and restore (jobs 7–9, 10–14, 16) | Most of the list jobs are designed but not built | Sheet from the widget | Reminder default 09:00 on the due day (AUT-016); owner suggested from who usually does it | M | Must |
| 2 | **Search** across notes and lists (job 19) | First thing missing past 30 notes | Hub Search tab; widget header | Recent searches | S | Must |
| 3 | **Rich note**: bold, bullet lists, colour, pin (job 15) | Exists in Old; must not be lost | Note sheet | none | M | Must |
| 4 | **Tags** (one tag per list is enough to start) and pinned notes first | Apple Notes tags and folders; keep it light | Chips under the widget header | Tag suggested from content ("packing" → Trips) | S | Should |
| 5 | **Auto-sort items into sections** (AnyList's best trick) | Shopping and packing lists read faster sorted | Any list, toggle in note sheet | Grocery already knows store aisle and category; reuse for any list | M | Should |
| 6 | **Starter lists and templates** (job 17) and **create the list before it is needed** | Packing, weekly reset, moving day | "+" chip: New from template | Calendar trip or Schedule due date makes the packing list the day before; lists reset themselves on a schedule (CHK-038 is manual today) | M | Should |
| 7 | **Photo and scan attachment** | Receipts, prescriptions, wifi sticker | Note sheet camera button | None; one tap | M | Should |
| 8 | **Share a list live with others** (buddy, group up to 5) | AnyList's strength; we share only inside the household | Note sheet "Share" | Invite by link or code | M | Should (CEO: sharing in one app) |
| 9 | **Quick capture from outside the app**: widget, share sheet, Siri | A note is only useful if it is 2 seconds away | Native app; iOS Shortcut that opens `/do?cmd=` meanwhile | Voice "add milk to the list" | M (Shortcut) / L (native) | Later |
| 10 | **Voice note with transcript** | Keep, Apple | Jot field mic | AI or browser speech to text | M | Later (paid AI) |
| 11 | **Photo of a handwritten list to checklist** (OCR) | Keep and Apple do OCR | Jot field camera | AI reads, you tick what is right | M | Later (paid AI) |
| 12 | **Lock a note** with Face ID or PIN | Apple Notes, Joplin; sensitive notes (medical, passwords) | Note sheet | none | M | Later; needs native or WebAuthn |
| 13 | **Location reminders** | Keep | Native only | none | L | Later |
| 14 | **Backlinks, graph, databases** | Obsidian, Notion | none | none | L | Never (not for a household) |

CEO requests for this app: sharing inside one app (items 1, 8, and 4 below). No other CEO request names Notes.

## 3. What we do differently

1. **A list that knows the house.** Ticked shopping items go into Grocery stock (AUT-035 today covers Grocery lists; extend it to any list that is marked "shopping").
2. **A list that makes its own reminders.** A due list reminds you the day before at 09:00 (AUT-016). A packing list appears when Calendar has a trip.
3. **Assign an item and see who did it.** Two people, one live list, with the Chores person who has no login as an assignee. Apple Notes and Keep share text, not assignments.
4. **Note to task, list to routine.** One tap turns a note into a task (exists) or a list into a Schedule block with its items as steps, for example "Morning checklist" becomes a block.
5. **History you can undo.** Who changed what, with Undo for 30 days (partner edits are written to the owner's history, DATA-MODEL §3.4). Apple Notes and Keep keep little of this.
6. **Health and money safe.** Notes stay private by default; a list that mentions a medicine or an amount never goes to push text.

## 4. Sharing inside this app

- **Household:** `notes` and `lists` at Not shared / Can view / Can view and edit; shared lists always visible to both.
- **Share one list, not the whole app.** This is the natural unit for Notes. Roles: **Viewer**, **Editor** (tick, add, edit), **Owner**. Buddy (one person) and group (up to 5): a flat, a trip, a party, an event.
- **Assign items** to anyone in the list; they see them in their Up next.
- **Links are not public.** A link grants nothing without an invite the owner approves; the invite expires.
- **No coach role** here. For a parent or carer: Editor on a "Care" list.
- Details and Firestore mapping: `sharing-model.md`.

## 5. AI (included in the paid app)

- **Structure a messy note** into a checklist (Keep Live does this with Gemini).
- **Make a list from a photo, voice note or paste.**
- **Summarise a long note** (later).
- **Suggest the section** for each item.
- **Fallback with no AI:** paste many lines for many items; starter lists; auto-sort by the Grocery category table; search by words; `[ ]` in the Jot field makes a checklist.

## 6. Risks and limits

- **PWA:** no lock-screen capture, no Siri, no share sheet on iOS; local storage can be cleared by the browser, so the server copy is the truth (Old Checklist works from a server store; the new model stores one record per item).
- **Attachments:** photos can reveal private things (a prescription). Size cap, delete with the account, never public. Photos of other people need care (UK and EU rules); apps with sharing and user content must meet App Store 1.2 (report, block, contact). See `app-store-readiness.md`.
- **Notes can contain health and money.** Treat the whole `notes` and `lists` kinds as sensitive in the privacy policy and label.
- **Encryption claim:** do not say "encrypted" unless it is end-to-end. Firestore is encrypted at rest by Google but readable by our rules and staff.
- **Speed:** Old is fast (8.5); the new widget lives in Today and must not make it slower.
- **Licences:** starter list text must be ours; no copied recipe or checklist content.

## 7. Open questions for the CEO

1. Should Notes stay one widget ("Notes and lists") or split into Notes and Lists, as Apple Notes and AnyList differ? I say keep one.
2. Is "share one list with a friend or group" (up to 5) wanted at launch for Notes, given it brings moderation duties (App Store 1.2)?
3. Do we want a lock (Face ID or PIN) for sensitive notes? It needs the native app or a passkey.
