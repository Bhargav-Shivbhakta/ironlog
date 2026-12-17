# Notes and lists: the spec for a 10

Date 2026-12-17. Brief: CEO "reach 10" (`/home/claude/work/ten-brief.txt`). Method: `ratings/METRICS.md`. Starts from `notes-next.md`, `ratings/notes.md`, `ratings/market/notes.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`.

Today's scores: Old 6.3, drawn 6.0, planned 7.6 (the lowest of our apps on paper). Target: 10 on every metric.

Scope: sticky notes (from To-Do) and Checklists, merged into one "Notes and lists" widget. Panchang is retired and not part of this spec.

Prices are estimates from list prices the author knows. Not re-checked today. Confirm before budget sign-off.

## 1. What a 10 feels like

- Anusha is in the shop. She says "add milk, eggs and rice to the shopping list". Three items appear, already in aisle order. Bhargav's phone shows them 1 second later.
- He ticks "milk" at the shelf. Hers updates live. When the trip is done, the ticked items go to Grocery stock. She did nothing.
- Friday evening, a trip is on the Calendar for Saturday. A packing list appears with the starter items. She adds "charger" by voice.
- She takes a photo of the wifi sticker on the router. It is saved as a note and she can search for "wifi" later.
- A handwritten list on the fridge: one photo, and it becomes a checklist. She ticks what is wrong. 
- The weekly reset list unticks itself every Sunday and reminds her at 09:00.
- A note holds a medicine plan. She locks it with Face ID. Search still finds everything else.
- She searches "plumber" and gets the note, the task and the list in one place, before she finishes typing.
- Nothing ever vanishes. She deleted a list by mistake last week and got it back in one tap.

## 2. Per metric: what must be true for a 10

### M1 Feature completeness (25%)
- **10 =** all 32 features in `ratings/notes.md` are Y (OS widgets and lock-screen capture, location reminders, handwriting are Y only natively), every old control still works, plus section 3. Backlinks and graph (#28) are Y as a light "linked notes" feature (N-07). Honest cap before native: 9.4.
- **Gap:** planned 21.5/32 (6.7). Missing from plan: tags and folders, attachments, voice note, OCR, lock, auto-sort, AI structure, widgets, location, handwriting, backlinks.
- **Work:** N-02 to N-24.

### M2 Automation (20%)
- **10 =** all 19 core jobs have a no-typing path. In a 4-week trial: at least 80% of list items are added by voice, paste, photo, rules (from Grocery, Calendar, Chores) or suggestion; at least 90% of recurring lists reset and remind without a tap; tag and section suggestions accepted at least 80% of the time (measures suggestion quality).
- **Gap:** planned 7.0. Missing: list creation before need, auto reset (manual today, CHK-038), auto-sort, photo list, voice note, tag suggestion.
- **Work:** N-05, N-06, N-08, N-10, N-11, N-12.

### M3 Ease of use (15%)
- **10 =** from Today: jot 1 tap plus typing or 2 taps by voice; open a list 1; tick 1; add item 1 (always-open field); search 1; share 2; lock 2; restore from Bin 2. Starts empty with 4 starter lists and a one-line hint. A new person saves a note in under 15 seconds. No hidden app: lists are reachable from Today, not behind a menu.
- **Gap:** planned 8.0. Old: checklists are a hidden app, notes sit behind a phone sheet.
- **Work:** mockups first; N-01.

### M4 Cross-app links (10%)
- **10 =** shopping lists feed Grocery stock (extend AUT-035 to any list marked shopping). Calendar trip makes a packing list; due list makes a reminder (AUT-016); note becomes a task (1 tap); list becomes a Schedule block with items as steps; assigned items show in the person's Up next; Chores and Diet recipes can be added to a list in 1 tap. All fire with the app closed; each has Undo.
- **Gap:** planned 8.5. Packing list from Calendar, list to block, auto reset are new.
- **Work:** N-05, N-09, engine.

### M5 Reliability and data safety (10%)
- **10 =** one record per item and per note (removes the 700,000-character document cap); merge newest-wins per item, tested; soft delete; Bin 30 days; Undo on every change (not only in memory); history of who changed what for 30 days; offline 72 hours; 1,000 random edits across 3 devices lose zero items. Locked notes are really end-to-end encrypted and the app says what that means for search and recovery. Nightly backup; export Markdown, JSON, PDF; import from Google Keep (Takeout), Apple Notes export and Evernote (ENEX), with count check.
- **Gap:** planned 8.5. Old is already good (merge, Bin, history). Undo is in memory only. Lock does not exist.
- **Work:** N-01, N-13, N-18, N-19.

### M6 Speed (5%)
- **10 =** at most 80 KB raw (Old Checklists 62 KB already passes; notes must not add more than 18 KB); at most 3 reads on open; first screen at most 1.0 s on 4G; repeat open at most 0.4 s; open a list of 500 items in under 150 ms (virtual list); search results within 50 ms of the last key on 5,000 notes; photo thumbnails lazy; no long task over 50 ms.
- **Gap:** planned 7.5 because it lives in Today (1,471 KB, 65 reads).
- **Work:** code split, snapshot read, on-device index.

### M7 Accessibility and readability (5%)
- **10 =** WCAG 2.2 AA; 4.5:1 text; 44 px targets; 0 serious axe issues; 200% text with no clipping at 320 px; VoiceOver and TalkBack: reorder by an actions menu (no drag required), tick state announced, lock prompts readable; no ↑ ↓ ⇥ ⇤ arrow buttons (Old breaks the rule, CHK-064); note colours keep contrast with text in light and dark; no emoji icons.
- **Gap:** planned 8.0. Old uses arrow glyphs; not in contrast checks.
- **Work:** N-20.

### M8 Sharing and household (5%)
- **10 =** share one list or note, not the app. Household both-edit. Buddy (1) and group (up to 5) with Owner, Editor, Viewer. Assign items; assignee sees them in Up next. Live under 1 second per tick. Link invites need the owner's approval and expire. The share sheet shows in plain words what each person will see. Locked notes cannot be shared (said clearly). Report and block exist before groups.
- **Gap:** planned 8.5. Buddy and group are "should".
- **Work:** N-14, N-15.

### M9 Design quality (5%)
- **10 =** critic at least 9 of 10; sticky-note lane kept and polished; lists feel as good as AnyList and notes as good as Apple Notes; tick animation at 60 fps, haptic native; both owners say "premium".
- **Gap:** planned 8.5.
- **Work:** mockups for note sheet, list, search, share, lock, Bin.

## 3. The complete feature list for a 10

Effort: S under 1 week, M 1–3 weeks, L over 3. **N** = native app needed.

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| N-01 | One record per item and note; Bin; history; durable Undo | Engine | none | Firestore | L |
| N-02 | Note sheet: edit item, delete with Undo, indent, reorder (menu, not arrows), rename, owner, share, due, reminder | Sheet | Reminder 09:00 on due day (AUT-016); owner suggested | own | M |
| N-03 | Search across notes, lists, tasks | Hub search, widget | Recents; results as you type | MiniSearch on device | S |
| N-04 | Rich note: bold, bullets, headings, colour, pin, links | Note sheet | none | Tiptap (MIT core) | M |
| N-05 | Auto-sort into sections (store aisle for shopping, any list) | Toggle on list | Grocery category table; AI for unknowns | own + Claude | M |
| N-06 | Starter lists, templates, and lists created before need (trip, due date) | "+" chip | Packing list from Calendar trip | own content | M |
| N-07 | Tags (suggested), folders view, pinned first, linked notes (`[[`) | Chips, note sheet | Tag suggested from content | own | M |
| N-08 | Auto reset of recurring lists with reminder | List settings | Scheduled | own | S |
| N-09 | Ticked shopping items go to Grocery stock; note to task; list to Schedule block | Engine | Auto or one tap | own | S |
| N-10 | Voice add: items, notes | Mic on Jot | Speech to text; AI splits into items | Whisper / device + Claude | M |
| N-11 | Photo of handwritten or printed list to checklist | Jot camera | AI reads, you untick the wrong | Claude vision; ML Kit / Apple Vision native | M |
| N-12 | Voice note with transcript | Note sheet | Transcribed | Whisper | M |
| N-13 | Photo and file attachments, scan to PDF | Note sheet | Camera 1 tap | Cloud Storage | M |
| N-14 | Share one list or note: buddy and group up to 5, roles, assign | Share sheet | Invite by code | own | L |
| N-15 | Report, block and contact in shared lists | Share sheet | none | own | S |
| N-16 | AI: structure a messy note, summarise, suggest sections | Note sheet | Proposal | Claude | M |
| N-17 | Paste many lines to many items; `[ ]` makes a checklist (parity) | Jot field | none | own | S |
| N-18 | Lock a note (Face ID, passkey, or PIN); real end-to-end encryption | Note sheet | none | WebAuthn PRF + WebCrypto AES-GCM; Keychain native | L (best on N) |
| N-19 | Export Markdown, JSON, PDF; import Keep, Apple Notes, Evernote; nightly backup | Settings | Scheduled backup | own | M |
| N-20 | Accessible reorder and indent (menu actions); remove arrow glyphs | UI | none | own | S |
| N-21 | Quick capture outside the app: Android share target; iOS Shortcut `/do?cmd=`; widget and Siri native | PWA, Shortcut, Native | Voice "add X to list Y" | Web Share Target, Shortcuts, WidgetKit | M; share sheet, widget, Siri N |
| N-22 | Location reminders | Native | Arrive/leave | Core Location | L, N |
| N-23 | Handwriting and drawing | Note sheet | none | PencilKit native; canvas on web | L, N |
| N-24 | Assigned item shows in the assignee's Up next; "who usually does this" suggestion | Engine | Auto | own | S |
| N-25 | Recipes and meal plan to a list (link to Grocery and Cook) | Add to list | One tap | own | S |
| N-26 | Auto-complete from your own history while typing | Jot field | Suggests | own | S |

## 4. Best-in-world choices

| Hard part | Best choice | Licence | 3 | 1,000 | 100,000 |
|---|---|---|---|---|---|
| Rich text editor | Tiptap (ProseMirror) core only. Lexical is the alternative. Avoid Tiptap's paid cloud features | MIT | $0 | $0 | $0 |
| Search | MiniSearch on device (data per person is small). A server index is not needed | MIT | $0 | $0 | $0 |
| List sync | Firestore listeners, one record per item, newest wins per item | pay as used | $0 | $3–10 | $400–1,200 |
| Co-edit of one long shared note | Yjs (CRDT) only for shared rich notes; lists do not need it | MIT | $0 | $5–30 (small server) | $200–800 |
| Auto sections | Grocery category table, AI for unknowns, cached | ours + pay as used | <$1 | $5–15 | $500–1,500 |
| Photo to list, scan | Claude vision on request; on-device Apple Vision and Google ML Kit in native (free); Cloud Vision about $1.50 per 1,000 images as fallback | pay as used | <$1 | $10–30 | $1,000–3,000 |
| Voice | Device speech first; Whisper API about $0.006 per minute | pay as used | <$1 | $5–15 | $500–1,500 |
| Lock and encryption | WebAuthn PRF with WebCrypto AES-256-GCM on the web; Keychain and Face ID native. Locked notes are not searchable or AI-readable | standard | $0 | $0 | $0 |
| Attachments | Cloud Storage, resized on device, 10 MB cap | pay as used | $0 | $1–3 | $130–300 |
| Invites | Own short code and universal link. Firebase Dynamic Links is shut down; do not use | ours | $0 | $0 | $0 |
| Import | Own parsers for Keep Takeout JSON, Apple Notes export, ENEX | ours | $0 | $0 | $0 |
| Native shell | Capacitor plus WidgetKit | MIT | $8 | $8 | $8 |

Total, rough: $10 at 3, $60–140 at 1,000, $3,500–9,000 at 100,000.

## 5. Quality bar and tests

1. **Merge test.** 3 devices, 1,000 random item edits with offline gaps, 10 runs. Zero lost items, same final state.
2. **Cap test.** A list of 5,000 items and a note of 300,000 characters work (the old 700,000 limit is gone).
3. **Search test.** 5,000 notes; top result right for 100 queries, at least 95%; 50 ms.
4. **Auto-sort test.** 300 shopping items to the right section, at least 90%; every miss is fixable in 1 tap and remembered.
5. **Photo and voice test.** 30 handwritten lists, 30 printed lists, at least 90% of items right; 40 voice phrases with two accents, at least 95%.
6. **Lock test.** Locked note unreadable in the database (checked with the admin console); wrong PIN fails; recovery wording read by both owners.
7. **Import test.** Real exports from Keep, Apple Notes and Evernote: item counts equal, formatting kept.
8. **Control parity.** Old Checklists and sticky notes control table, nothing missing (arrow buttons replaced by menu actions, stated).
9. **Tap test.** Playwright clocks each job; none over 2 taps.
10. **Performance and accessibility.** S-1..S-5; axe, contrast, touch, 200% text; VoiceOver and TalkBack reorder and tick.
11. **Real devices.** iPhone SE size, iPhone 15, low-end Android, laptop. Shopping trip test: two phones in a shop, 20 ticks, live sync under 1 second on mobile data.
12. **Owner test.** 14 days of real shopping, packing, notes. Both say yes to "Would you pay $20 for this alone?"

State plainly what was not tested.

## 6. Risks that could stop a 10

| Risk | Removal |
|---|---|
| iOS PWA has no share sheet, widget or Siri | Shortcut stopgap; native app; label N items |
| Browser can clear local storage | Server copy is the truth; offline queue flushed on return; warn before sign-out |
| "Encrypted" claim is wrong | Only say end-to-end for locked notes; say what is lost (search, AI, recovery) |
| Lost lock key means lost note | Offer a recovery key printed once; confirm the person saved it |
| Photos reveal private things | Size cap, delete with the account, never public, shared-list photos need report and block |
| Group lists bring moderation duties (App Store 1.2) | Report, block, contact before launch of groups |
| Health or money words in notes | Treat `notes` and `lists` as sensitive; push text hides content by default |
| AI mistakes in OCR and sorting | Always show the result as a proposal; one-tap fix; learn the correction |
| Import loses formatting | Show a count and a preview; keep the original file for 30 days |
| Starter list text copied from elsewhere | Write our own content; no copied recipes or checklists |
| Slow open when Notes joins Today | Snapshot read; no extra reads; virtual list |

## 7. Questions for the CEO

1. Keep one widget ("Notes and lists") or split into Notes and Lists? I say one, with two tabs inside.
2. Group lists (up to 5) at launch, with the moderation work they bring?
3. Lock with real end-to-end encryption (search and AI do not work on locked notes): yes or no?
