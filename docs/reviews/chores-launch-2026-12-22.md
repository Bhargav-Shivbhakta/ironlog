# Chores: launch check of the lines not checked before (A3, A6, A9, A11, A15), 2026-12-22

Fresh verifier (P-5), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`; goals: `docs/LAUNCH.md`.
Code: a clean worktree of HEAD `d5f0fcd` (`/home/claude/work/wt-launch3`).
Only A3, A6, A9, A11 and A15 were checked. The rest passed before (`docs/reviews/chores-verify3-2026-12-21.md`).
I did not change app code and did not commit anything.

Evidence is in `/home/claude/work/review/launch3/`: screenshots, logs, `scripts/`, and the GitHub runs `l3-*/`. Every browser step used real clicks or real key presses.

## Verdict: FAIL (A6, A9, A11, A15)

| Line | Result | Short reason |
|---|---|---|
| A3 Phone and laptop | **PASS** | At 1440 the door is a full-width page: two people side by side, and all 10 tool pages |
| A6 Accessible | **FAIL** | At 390, focus drops to the page body after Done (the main daily job). Everything else passes. |
| A9 Sharing | **FAIL (needs a CEO ruling)** | With `?partneredit=0`, the partner is still offered Done, Undo, Bring back and Mark done, and 17 writes went through. The data model says household chores have no levels. LAUNCH A9 has no such exception. |
| A11 Offline | **FAIL** | The door opens offline, and ticking, Undo and the chore sheets work. The 10 tool pages (Points, History, Backup…) do not open offline. Sync was not proven. |
| A15 Best in class | **FAIL** | Competitors still win in several places (list below) |

## A3: PASS
- `app/chores/index.html` at 1440:
  - The content area is 1168 px, `scrollWidth` 1440, no phone frame. The Wide widget is 1104 px wide.
  - Columns for You and Sam, the "I have 15 min…2 h" planner, and all 10 tool pages as pills (Chores tools, History and performance, People and you, Points and rewards, Seasons and projects, Weather, Link to Schedule, Helper links, Connections, Backup and restore).
  - Evidence: `door-chores-1440.png`, `door.txt`.
- At 390 it uses the phone layout. 0 JS errors.
- Note (A4, not checked here): at 1440 a tool page opens full screen without the Hub sidebar (`l3-off4-*/shots/off2-chores-1440-online.png`).

## A6: FAIL
| Check | Result | Evidence |
|---|---|---|
| Screen-reader labels (CDP accessibility tree) | 390: 28 controls, **0 without a name**. 1440: 56 controls, 0 without a name. Names are clear: "Done: Clean the fridge", "Later: move Laundry", "Clean the fridge. Open chore". | `l3-probes-*/2.log` |
| Reading and Tab order | Header, then search and More, then the planner chips, then each chore (Done > Open > Later), top to bottom. At 1440 the You column comes before the Sam column. | same |
| Focus ring | Visible, blue | `focus-grid.png` |
| Screens by keyboard | All 10 tool pages open by Enter at 1440. Find any chore, the chore detail and Weather are sheets: focus moves inside, Tab stays inside, Escape closes, focus returns. Later opens the move menu with focus on "Tomorrow". | `l3-keys-*/1.log` |
| Core jobs by keyboard only | Done (toast "Clean the fridge done · Undo"), Tab to Undo and Enter ("Undone"), and Later then Tomorrow. 390 and 1440. | `l3-keys-*/2.log` |
| **Focus lost** | At **390**, Enter on "Done: Laundry" moves focus to `<body>`; the next Tab goes to "15 min". At 1440, focus moves correctly to "Undo Laundry". | `l3-focus-*/1.log` |
| Reduced motion | No animation runs on any opened sheet with `reduce` on. `.cm-menu` has its own reduce rule (`chores.css:162`). | `l3-probes-*/2.log` |
| Minor | At 390 the accessibility tree has the heading "Chores" twice (page and widget) | same |

**Fix:** at 390, after Done, move focus to the row's Undo (as 1440 already does), or to the next chore.

## A9: FAIL (needs a CEO ruling), rules PASS
How I tested: Today at 1440 with `?widgets=chores:L&partneredit=0`, viewing Sam (`l3-probes-*/3.log`).
- There is no view-only note.
- The partner is offered Done on all 6 chores, Undo, Bring back and Mark done. **17 writes went through** (`batch choreLog+chores`).
- The 390 run of this probe drew only the widget title in 4 s on GitHub, so it proves nothing at 390.
- Why it happens: `chores` and `choreLog` are household kinds (`data/kinds.js:25-26`, share `hh`). `docs/DATA-MODEL.md:707-708` says: "Household kinds have no levels: both members always see and edit them." CHR-001 says the same.
- LAUNCH A9 says "partners are view-only by default and get edit per app … never offered add, edit, tick or delete", with no exception for household data. So as written this line fails. Either:
  - the CEO records in DECISIONS.md that household Chores are joint (then this is a PASS), or
  - Chores gets a per-app partner level, with the screens and the rules following it.
- **Rules emulator (GitHub `l3-rules-*`): 202/202 pass.**
  - `chores` and `choreLog` are in the registry test (18, 19).
  - Household tests: members read and write, while a non-member and a signed-out user are denied (62, 63, 64).
  - helperTicks (35-37). Kid and shopper links (54-59). Chores migration (77).
  - So "a partner without access sees nothing" holds for anyone outside the household.

## A11: FAIL
- Release build (`--no-budget`; the real build fails its budget on Training, not Chores). Served over HTTP with the service worker, visited twice online, then the network was cut (Playwright offline, and the server destroys every request).
- **Opens offline** with the full board (`chores:ready`). The service worker controls the page. 390 and 1440 (`l3-keys-*/3.log`, `offline-chores-390.png`).
- **Works offline:**
  - Done on "Clean the fridge" gives the toast "Clean the fridge done · Undo", and the tick is still shown after the network comes back.
  - Find any chore and the chore detail sheet open offline (`l3-off2-*/1.log`).
- **Does not work offline:** "Chores tools", "History and performance", "Backup and restore" and "Points and rewards".
  - The heading changes, but the page body never comes, because `chunk-LMAZ7Z52.js` fails to load. The board stays under the new heading (`l3-off4-*/shots/off2-chores-1440.png`).
  - Online control: the Points page opens with its On/Off switch (`off2-chores-1440-online.png`).
- **Sync when back online: not proven.** The dev memory store does not follow the network. Only unit tests cover it (`data/store/memory-backend.test.js:28`, `data/sync/sync.test.js`).
- **Fix:**
  - Precache the door's tool-page chunk, or warm it when the browser is idle.
  - Add an emulator test: tick offline, reconnect, and check the server has the `choreLog` record.

## A15: FAIL (competitor wins still open)
Sources: `docs/ratings/market/chores.md`, `docs/product/chores-ten.md`, the public listings, and a 2026 web search (itechguides "Best Chore Apps in 2026", and new App Store entries Chore Wars: For Couples, HoneyDo Together, Pairwork, Chores Together). I installed none of these apps.
Chores leads on: can't-do, pass, snooze and Later; how-to steps; plan my time; fair share; helper links; links to Schedule, Grocery and Budget; points and rewards; seasons; weather; and backup. It is free for two. Each of these wins is still open:

| Competitor | Where it still wins |
|---|---|
| Sweepy | Auto-built daily schedule per person (ours proposes a plan when asked). Native widget and Apple Watch. A leaderboard always on. |
| Tody | Dirtiness bars that set the order by need, with a strong visual per room. The "Dusty" game. FairShare monthly report. Native iOS and Android with reminders. |
| OurHome | Kids' accounts with points to rewards, and a family message board. Native push that rings with the app closed. |
| Cozi | Shared family calendar, meal planner and shopping in one native app, with email agenda digests. Ours spreads these across other Hub apps. |
| Homey | Allowance with real money (bank-linked payouts, savings goals) for kids. Ours has points only. |
| FamilyWall | Family chat, location sharing and a photo wall next to chores. Not in Home Hub. |
| Flatastic | Automatic rotation between members with "your turn" pushes, and shared expenses next to chores (ours goes through Budget, not inside Chores) |
| Chore Wars for Couples, HoneyDo Together, Pairwork (new in 2026) | Couple-focused games and value or effort scoring of mental load, with native widgets |
| All native apps | Home and Lock Screen widgets, Watch, Siri, reliable push, and working fully offline. Ours fails offline for the tool pages (A11). |

**Fix list:**
- The native items (widgets, Watch, reliable push) need the phone app or a CEO drop.
- Web items that can be built now: an always-on leaderboard option, an auto daily plan per person, the offline fix.
- Real-money allowance and family chat or location need a CEO decision (scope).

## Not tested
- A real device and VoiceOver.
- A real household on Firebase.
- View-only at 390 (see A9).
- Sync after reconnecting (see A11).
- Keyboard inside every tool page. Each page opened by keyboard; their inner controls were not walked one by one.
