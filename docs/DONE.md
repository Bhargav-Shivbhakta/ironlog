# Definition of Done (every app)

An app is **done** only when a fresh verifier (who did not build it) ticks every line below, with evidence,
and the CEO has tried it. Nothing is "almost done". Anything not met is listed, with the reason, in the app's README.

## 1. Nothing lost
- [ ] Every feature id of the app in `docs/features/<app>.md` has a home (`docs/features/home-map*.md`) and works there, or the CEO dropped it (DECISIONS.md, rule P-1).
- [ ] Golden tests: every ported live function gives the same output as the live app on many inputs (3 time zones where dates matter); 3 deliberate breaks fail the tests.
- [ ] Control-by-control parity with the approved mockup (`design/widgets/<app>.html` and any approved screens): no control missing.

## 2. Does the whole job
- [ ] Every core job (`docs/design-system/core-jobs*.md`) works with real clicks: daily jobs ≤ 2 taps from Today, weekly ≤ 3.
- [ ] Every Must and Should feature in `docs/product/<app>-ten.md` is built. Outside services are complete adapters behind a toggle (DECISIONS "Everything built"); native-only items are in `native/ios` or listed.
- [ ] Every automation for the app in `docs/architecture/17-automations*.md` works, with its mode (Do it / Ask me / Off) and one Undo.
- [ ] Its insight cards (`docs/product/analytics-ten.md`) come from the Insights engine with real data, in plain words (U-10).
- [ ] Cross-app links work both ways, with the source app's colour and icon.
- [ ] Sharing: household levels and circles/roles behave per `docs/product/sharing-model.md`; a partner without access sees nothing.

## 3. Quality
- [ ] `ui-check`: 3 looks × 390/820/1440 × Larger text, light and dark: PASS.
- [ ] No text overflow or clipping anywhere: every label, button, title and number fits or wraps cleanly at 390/820/1440, Larger text, and with long content (30% longer words as in German, very long names, 6-digit numbers, empty and huge lists); tested with a long-text pass.
- [ ] `buttons.js`: 0 below target; no control left unmeasured without a reason.
- [ ] Accessibility (X rules): contrast, 44 px targets, text ≥ 13 px, screen-reader labels, keyboard, reduced motion.
- [ ] Speed (S rules): app ≤ 80 KB (Today ≤ 150 KB), 3–5 reads on open, measured on a throttled mid-range phone profile (4x CPU slowdown, slow 4G):
  - ready to use ≤ 1.5 s (cold) and ≤ 0.5 s (warm, from the device copy);
  - every tap gives visible feedback ≤ 100 ms; no main-thread task > 50 ms;
  - search results update while typing (≤ 100 ms per keystroke at 5 years of data);
  - with 5 years of sample data: lists virtualised or paged, charts and insights computed ≤ 100 ms, no work that grows worse than n log n on a hot path;
  - slow calls (AI, bank, receipts) never block the screen: optimistic UI, a clear 'working' state, cancel and retry;
  - server: hot functions kept warm (minimum instances) so p95 latency ≤ 300 ms.
- [ ] Offline: opens and works offline; changes sync when back online; no data lost on conflict.
- [ ] Design critic (U-9, U-10): matches the approved look, few words, no slop.
- [ ] `node tools/check/rules-check.js`: PASS for the app's files.

## 4. Safe and legal
- [ ] Security reviewer: Firestore rules for every kind the app uses (allow + deny tests run on the emulator), entitlement checks on every paid call, no secrets, safe HTML.
- [ ] Compliance reviewer (health, food, allergens, money, minors): required warnings in place (`docs/legal/health-compliance.md`), no medical or financial claims.
- [ ] Privacy reviewer: no personal data in the repo; health and money data never shared without a grant.

## 5. Built for everyone, best in class
- [ ] Nothing built only for the first two owners remains as a fixed thing: personal-only items (like the Kalnirnay calendar data, fixed names and profiles, a hard-coded plan or routine, two-person limits) are removed, or turned into a general feature any user can set up, if the feature itself makes sense (for example the five-phase plan becomes a programme any user can create).
- [ ] Every app gets the same care: no app is "smaller"; each targets 10 on every measure with all its 10-plan features.

## 6. Proven with people
- [ ] Both owners use it for real and say yes to "Would I pay $20 for this alone?".
- [ ] Re-rated by a fresh rater on `docs/ratings/METRICS.md`: the app meets its 10-plan acceptance numbers, or the gap is listed.

## Per-app extra lines
Each app's `features/<app>/README.md` has a "Done" section that copies this list and adds the app's own must-pass items
from its 10 plan (for example Diet: allergen check before every log; Clock: alarm rings with the app closed on a real phone, once the native app exists).
