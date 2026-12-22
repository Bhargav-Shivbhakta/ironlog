# Launch definition (fixed 2026-12-22, CEO)

This is the one list of goals for the launch. Every builder and every checker works from it, and nothing gets added to it without the CEO's OK.
An app ships when a fresh checker ticks **every line in A and B** for that app, in ONE full pass. A re-check only confirms the fixes plus the automated checks (cost rule).

## A. Every app (all 13 + Today), every line
1. **Nothing lost**: every control of the original works (control-by-control table in the README), or the CEO dropped it in DECISIONS.md.
2. **Taps**: daily jobs ≤ 2 and weekly jobs ≤ 3 on GitHub's tap counter, at 390 and 1440. A job marked "once" must really be one-off setup.
3. **Phone and laptop**: phone ≤ 700 px. On a laptop (≥ 701 px) the app opens as a **full-width desktop page**, never a phone cut-out, and opening the app's door opens the whole app.
4. **Navigation**: the approved nav (design/nav-mockup.html once the CEO approves it). The app's colour runs through the nav, and Back and deep links work.
5. **Readable**: ui-check passes in 3 looks × 390/820/1440 × Larger text × light and dark. No clipping, even with long content. Contrast AA everywhere.
6. **Accessible**: buttons.js shows 0 below target. Every control has a screen-reader label in a sensible order. Everything works by keyboard alone (Tab, Enter, Escape). Reduced motion is respected.
7. **Words**: plain, short, no hint lines, no developer wording, friendly dates (U-10).
8. **Undo**: every change has Undo, and nothing is lost on a double tap or on two changes in the same millisecond.
9. **Sharing**: partners are view-only by default and get edit per app (R-9). A view-only partner is never offered add, edit, tick or delete. A partner without access sees nothing. Proved with rules emulator tests.
10. **Speed** (4× CPU, slow 4G): first paint ≤ 8 KB (or its recorded debt, which may only go down); door ready ≤ 1.5 s cold and ≤ 0.5 s warm; no task over 50 ms on open, tap or scroll; tap feedback ≤ 100 ms; 5 years of data stays fast.
11. **Offline**: opens and works offline; changes sync when back online.
12. **Safe**: no "safe" or medical claims (allergens: "No allergen found. Based on the labels we have. Check the packs."). No keys in the client. No personal data in the repo.
13. **Old data**: copy-only migration of the owner's old data for this app, tested with made-up data.
14. **Automated**: unit tests and golden tests pass, with 3 deliberate breaks caught; no JS errors.
15. **10 out of 10, best in class**: every Must and Should feature in the app's 10-plan (`docs/product/<app>-ten.md`) is built, plus every gap from its competitor research. A fresh rater scores the app 10 on every measure in `docs/ratings/METRICS.md`. It is compared, side by side, against **every** competing app in its category, not only the top 3. That means every app in the market research (`docs/ratings/market/`, and the reports in `/home/claude/work/reports/`), plus any notable newer app the checker finds. It must match or beat each one on features, ease (taps) and design. Any place where a competitor still wins is a FAIL until it is fixed.
16. **No double information** (CEO 2026-12-22): the same fact, person, control or number appears once per screen. The profile lives in the nav, so it's never repeated in a header, and a banner never repeats what a widget below it already shows.
17. **One design system** (CEO 2026-12-22): every colour, size, radius, shadow, font and motion comes from the shared kit tokens and components (design/tokens.css, design/kit, design/motion.md), so changing the kit changes every app. No hand-written colours, font sizes or easings in app CSS (rules-check U-2 for the app's files).

## B. The whole product, once
1. **main always builds**: before every commit, `bash tools/release/head-check.sh` (it builds the staged tree in a clean worktree). The release build passes WITH budgets.
2. **Shell**: ≤ 80 KB bare and ≤ 86.5 KB with hub and icons.
3. **Database**: every query has an index (tested), and the rules are deployed with allow and deny tests.
4. **Server**: functions are deployed, secrets set via `firebase functions:secrets:set`, App Check is enforced (the guest helper page gets a token).
5. **Search**: content search across every app, with filters (the approved nav).
6. **Voice and AI**: "Hey Jarvis" and tap-to-talk; free-form requests go through aiRun, with an "AI off" state when there is no key.
7. **Release**: old data copied, the routing patch approved by the CEO, and the old Hub kept as a fallback until every app is in.
8. **CEO test**: the CEO tries the release candidate on his iPhone and laptop. Everything he finds gets fixed before launch.

## Status board
The lead keeps the per-app status in docs/BOARD.md: each app × A1–A17, PASS / FAIL / not checked, with the review file as evidence.
