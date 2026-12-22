# To-Do: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

Verifier P-5, Opus 5.5, a fresh agent. I did not build this. I tested a clean worktree of HEAD `d5f0fcd` and its release build (`dist/`), served over real HTTP so the service worker runs. All clicks and key presses were real, at 390 (touch) and 1440. The probes are in `tools/test/launch1222/` (untracked in `/home/claude/work/wt-launch-1222`) and ran on GitHub runners. Logs and screenshots are in `/home/claude/work/review/launch/` (`*.log`, `todo/`). The other launch lines passed earlier (docs/reviews/todo-confirm-2026-12-21.md) and were not re-checked here.

## Verdict: FAIL (A6, A11, A15). A3 and A9 pass.

| Line | Result | One line |
|---|---|---|
| A3 Phone and laptop | **PASS** | At 1440: a full-width W page with 10 page links, and every page draws as a laptop page. At 390: the L widget. |
| A6 Accessible | **FAIL** | Labels, reading order, focus ring and reduced motion pass. On the doors, **To-Do sheets cannot be closed**: Escape, × and the scrim do nothing, and Cancel opens 8 or 9 stacked sheets. Menus do not close on Escape. |
| A9 Sharing | **PASS** | Rules: tasks and taskLists pass, and taskTemplates is never shared. A view-only partner gets no add, tick, edit or delete on the widget or on any of the 10 pages, after load and after reload. |
| A11 Offline | **FAIL (not proven)** | It opens offline, adding a task works, and all 20 screens open. Sync back to the server with real Firestore is not proven. |
| A15 Best in class | **FAIL** | Competitors still win on reminders with the app closed, location reminders, native widgets and Siri, calendar and email integrations, and WhatsApp and Outlook capture. |

## A3: PASS

Evidence: `todo/todo-a3-1440.png`, `todo-a3-390.png`, log `l1222b-todo-*.log`.
- **1440:** the W widget is 1104 × 710 beside the nav, with two columns (Today list and Next 7 days). Above it are the page links: Search, Board and urgency, Insights, Lists and filters, Templates, Paste or say a list, Share a list, Import and export, Recently deleted, Settings.
- Each link routes (`#todo-board` …) to a laptop page with content: 455 to 475 characters each in the offline run.
- No sideways scroll. No JS errors.
- **390:** the L widget, and the same pages open as sheets.

## A6: FAIL

| Check | 390 | 1440 |
|---|---|---|
| Unnamed controls (DOM and aria tree) | 0 of 17 | 0 of 45 |
| Click-only controls | 0 | 0 |
| Tab walk of 90 presses: ring on every stop, 0 hidden or inert | yes | yes |
| Reading order (`todo-a6-390-aria.txt`) | sensible | sensible |
| Reduced motion | 0 animations (normal: menu-in 180 ms) | the same |
| Shell Add sheet on the To-Do door | Escape closes, focus back | the same |
| **To-Do's own sheets** (New task, Search) | **do not close** | **do not close** |
| **To-Do menus** (filter, more, views) | **stay open on Escape** | **stay open on Escape and on an outside click** |

**Fail 1: To-Do sheets cannot be closed on the door pages.** Log `l1222f-diag3-*.log`, confirmed with the repo's own harness `tools/test/srv.js` (`l1222i-srv-*.log`). Screenshots `todo/diag3-*.png`, `keys-td_new_L-390-afteresc.png`.

| Page | Sheet | Escape | × | scrim | Cancel |
|---|---|---|---|---|---|
| `app/todo/index.html` 390 and 1440 | New task | stays (1→1) | stays | stays | **1→8 / 1→9 sheets** |
| `app/todo/index.html` 390 | Search | stays | stays | stays | stays |
| `app/index.html?widgets=todo:L` 1440 (Today door) | New task | stays | stays | stays | **1→9** |
| `features/todo/dev.html` 390 (the dev page) | New task | closes | closes | closes | closes |

- A trace of the × click: 50 ms later the sheet has `is-leaving`; 1 s later a new "New task" sheet is open. So the sheet closes and is opened again at once.
- Tab is also not trapped in the reopened sheet: after the last field focus goes to `<body>`.
- The bug is the same at `a285d09`, before integration round 10 (`l1222g-old-diag3-*.log`), so it is not new today. It was missed because the tap and job checks run on `features/todo/dev.html`, not on the door.
- It traps mouse and touch users too, not only keyboard users.
- Likely area: the door wiring of To-Do's `ctx.show` and `onClose` (`features/todo/ui.js:33-43`) against the door router and press handling. Smallest fix: find what reopens the sheet on close on the door, and add a door-page job (open New task, then Escape, ×, scrim, Cancel, then expect 0 dialogs) to the checks.

**Fail 2: menus.** Filter, More To-Do actions and More views open with focus on the first item, and ArrowDown moves between items. But Escape leaves `#todo-menu-root` filled and on screen (`elementFromPoint` hits the menu), and focus stays on a menu item. At 1440 an outside click does not close it either (`l1222h-keys2-*.log`, `l1222j-keys2tab-*.log`). The handler in `features/todo/ui.js:27` exists, but on the door it does not take effect. This probably has the same cause as fail 1.

Not tested: a real screen reader.

## A9: PASS

- **Rules emulator** (GitHub `l1222-a9rules`, 16 of 16; whole suite 202 of 202).
  - For `tasks` and `taskLists`: with no share or `none`, the partner gets no read and no list. With `view`, the partner reads, but cannot create, update (which includes ticking), soft-delete, hard-delete or overwrite without history. With `edit`, the partner writes with history, never hard-deletes, and cannot write without history. A stranger is refused.
  - `taskTemplates` stays closed even with a share doc at `edit`.
  - Household and circle task records follow the household and circle rules (`circles.test.js`, all passing).
- **Screens** (dist, viewing Sam, `?partneredit=0`):
  - Widget at 390 and 1440: 0 add, tick, row-menu or new controls, and no Add button. The bar says "You can only view it." (`todo-a9-*-view.png`).
  - Sampled at 0.3, 1, 2, 4 and 8 s after load and after a reload: 0 change controls every time (`RACE todo`).
  - All 10 pages as routes at 390 and 1440 (search, board, insights, filters, templates, capture, share, exchange, bin, settings): 0 change controls, each saying "You can only view Sam's To-Do."
  - With edit the controls are back: add field, ticks, task sheet with Mark done and Delete, row menu with Move, Snooze and Delete, and "Add for Sam".

## A11: FAIL (sync not proven)

- After one online visit with no taps, the service worker controls the page (221/222 entries). I went offline and opened the page fresh: the door opened with the widget ready, 0 JS errors and 0 failed requests.
- Typing "Offline test task" and pressing Return adds it and shows it, at 390 and 1440.
- All 20 screens opened offline with content at both widths: 9 menu sheets or pages, plus 10 routes `#todo-*`.
- **Sync not proven** end to end. The doors run the dev memory store. Only the unit tests cover it: `data/store` 35 of 35, and the README's "Sync torture" on the memory server. The README itself says "the real Firestore backend was not used".

## A15: FAIL

Compared: Todoist, TickTick, Things 3 (the market file), plus Microsoft To Do, Any.do, Apple Reminders, Google Tasks, OmniFocus and Superlist. Sources: the Zapier 2026 list and the akiflow.com 2027 list.

| # | Where they win | Who | Ours today |
|---|---|---|---|
| 1 | **Reminders that ring with the app closed** | all of them | The push contract is built, but it only ran against the pretend server (README "Not tested") |
| 2 | Location reminders (arrive or leave) | Apple Reminders, Todoist Pro, TickTick | T-27, native |
| 3 | OS and lock-screen widgets, Apple Watch, system-wide quick entry | Things, Todoist, TickTick, Apple Reminders, Any.do | T-28, native |
| 4 | Siri and the share sheet with context | Apple Reminders (Siri links the open page), Todoist, Things | A Shortcut to `/do?cmd=` only |
| 5 | Email, calendar and chat integrations: Gmail/Docs/Calendar, Outlook flagged mail, Google and Outlook calendar, Slack, 80+ integrations, MCP server | Google Tasks, Microsoft To Do, Any.do, Todoist | Only Home Hub's own apps |
| 6 | Reminders by WhatsApp | Any.do (paid) | none |
| 7 | Grocery lists sorted by aisle automatically | Apple Reminders | Lives in our Grocery app, not in To-Do lists |
| 8 | Voice capture that works out of the box (Ramble) | Todoist, Any.do and Google Tasks (AI subtasks) | Voice and AI behind keys that are off at launch |
| 9 | Built-in habits and Pomodoro on the task list | TickTick | Focus through Clock, habits through Pledge (not in To-Do) |
| 10 | Review mode, defer dates, custom perspectives | OmniFocus | Saved filters and Board; no weekly review mode |
| 11 | Design polish (an Apple Design Award) and an instant native feel | Things 3 | Not rated here |
| 12 | Sheets that close (A6 fail 1) | all of them | broken on our doors |

Where we match or beat them: tasks made from bills, the grocery trip, birthdays and low stock with Undo; hand-over to the partner; view-only partner pages; natural-language add; templates; board; imports from four apps; free.

A fresh rater scoring every METRICS.md measure at 10 was not part of this pass.

## SIGNOFF

`| 2026-12-22 | Launch check A3/A6/A9/A11/A15: To-Do (d5f0fcd, clean worktree, dist) | Verifier (P-5) | Opus 5.5 | FAIL (3 of 5; A3, A9 PASS) | docs/reviews/todo-launch-2026-12-22.md. A3 full-width W + 10 pages PASS; A6 on app/todo and Today doors To-Do sheets never close (Escape/×/scrim stay, Cancel stacks 8-9 sheets; fine on dev.html; present at a285d09 too), menus ignore Escape; A9 rules + widget + 10 pages show no change for view-only, after reload too; A11 offline open + add + 20 screens, sync not proven end to end; A15 closed-app reminders, location, widgets/Siri, integrations still win |`
