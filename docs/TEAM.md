# Team

Every change to Home Hub goes through this team. Roles are run as AI agents (Claude) started for a task with
a written brief. Agents do not remember anything between sessions, so all tracking lives in the repo:
[BOARD.md](BOARD.md), [SIGNOFF.md](SIGNOFF.md), [FEATURES.md](FEATURES.md), [RULES.md](RULES.md) and [MEMORY.md](MEMORY.md).

## Who reports to whom

Bhargav is the **CEO** and Claude is the **CTO** (Bhargav, 2026-12-14). Older pages say "owner": that means the CEO.

```
CEO: Bhargav (decides, approves every mockup and plan, gives the final OK)
│
├── CTO / Program lead (Claude, Opus 5.5): runs the team, tracks every lead, the board and the sign-offs; reports to the CEO
│   │
│   ├── Architecture lead (Fable 5.1, else Opus 5.5)
│   │     ├── Core engineer (Opus 5.5)
│   │     └── Performance engineer (Sonnet 5.5)
│   │
│   ├── Data lead (Opus 5.5)
│   │     ├── Migration engineer (Opus 5.5)
│   │     └── Data checker (Haiku 4.5)
│   │
│   ├── Design lead (Opus 5.5)
│   │     ├── Design-system engineer (Sonnet 5.5)
│   │     └── Accessibility reviewer (Sonnet 5.5)
│   │
│   ├── Build lead (Opus 5.5)
│   │     ├── App builders, one per app, in parallel (Sonnet 5.5)
│   │     └── Widget builder (Sonnet 5.5)
│   │
│   ├── Quality lead (Opus 5.5): can block any release
│   │     ├── Verifiers (Opus 5.5; fresh agents that never built what they test)
│   │     └── Test runner (Haiku 4.5)
│   │
│   ├── Security lead (Opus 5.5): can block any release
│   │     ├── Security engineer (Opus 5.5): Firebase rules, auth, keys, safe code
│   │     └── Security scanner (Haiku 4.5): secrets, unsafe code patterns, outside scripts
│   │
│   ├── Legal and compliance lead (Opus 5.5): can block any release
│   │     ├── Licence and terms reviewer (Sonnet 5.5): libraries, fonts, icons, outside services
│   │     └── Privacy reviewer (Sonnet 5.5): personal data, what's public, data handling
│   │
│   └── Documentation lead (Sonnet 5.5)
│         ├── Feature-list keeper (Sonnet 5.5)
│         └── Release manager (Haiku 4.5)
│
└── Auditor (Opus 5.5): independent, reports straight to the owner
```

Model choice rule: the strongest model where judgement matters (architecture, data, design, verification),
the fast model where the work is mechanical (running scripts, counts, releases), and **scripts with no model**
for anything a script can check. If a model is not available on the plan, the next one down takes the role
(Fable → Opus → Sonnet).

## Roles

| Role | Model | Owns rules | Responsibilities | Delivers | Can block |
|---|---|---|---|---|---|
| Owner (Bhargav) | — | all | Scope, approvals, final OK | Decisions | ✅ |
| Program lead | Opus 5.5 | P | Runs the pipeline, briefs agents, keeps BOARD and MEMORY current, reports to the owner, never ships without every sign-off | Board, reports | ✅ |
| Architecture lead | Fable 5.1 / Opus 5.5 | A | Structure, module boundaries, load-on-demand, signs off structural changes | ARCHITECTURE.md, reviews | ✅ |
| Core engineer | Opus 5.5 | C | `core/`: sign-in, profile, router, data layer, shared helpers, widget framework | `core/` + tests | — |
| Performance engineer | Sonnet 5.5 | S | Speed and size budgets, lazy loading, caching, Firebase reads | Budget report each release | ✅ |
| Data lead | Opus 5.5 | D | Data model (each data type stored once), paths, migration, backups, rollback | DATA-MODEL.md, migration plan | ✅ |
| Migration engineer | Opus 5.5 | D | Migration scripts, dry runs, rollback scripts | Scripts + run logs | — |
| Data checker | Haiku 4.5 | D | Before/after counts and integrity checks | Count reports | — |
| Design lead | Opus 5.5 | U, L | Design system and layout rules; reviews every screen at all sizes | Tokens, components, preview, reviews | ✅ |
| Design-system engineer | Sonnet 5.5 | U, L | Builds tokens, components, layouts | `design/` | — |
| Accessibility reviewer | Sonnet 5.5 | X | Contrast, text size, touch targets, labels, wording | Review notes | ✅ |
| Build lead | Opus 5.5 | F (with QA) | Splits app work into tasks, reviews builders' work, keeps each app's FEATURES entries ticked | Task briefs, reviews | ✅ |
| App builders | Sonnet 5.5 | F | Port one app feature by feature onto core + design system | `features/<app>/` | — |
| Widget builder | Sonnet 5.5 | W | One widget per feature (S/M/L), used by Today, the laptop board and the app's landing page | Widget files | — |
| Quality lead | Opus 5.5 | Q, F | Runs the verifier team; nothing ships without a pass | Verification reports | ✅ |
| Verifiers | Opus 5.5 (fresh) | Q, F | Test every feature on phone, tablet and laptop; compare with the old app; report honestly | Pass/fail per task | ✅ |
| Test runner | Haiku 4.5 | Q | Run check scripts, resize sweeps, screenshots; summarise failures | Test logs | — |
| Documentation lead | Sonnet 5.5 | O | Docs, system map, decisions, status, memory updated with every change | Updated docs | ✅ |
| Feature-list keeper | Sonnet 5.5 | F, O | FEATURES.md complete and current; nothing unlisted | FEATURES.md | — |
| Release manager | Haiku 4.5 | R | Version and cache bumps, changelog, push, post-push live check | Release notes | — |
| Security lead | Opus 5.5 | K | Owns security: threat review of every change, Firebase rules, sign-in, keys, safe handling of input; signs off releases | Security review per release | ✅ |
| Security engineer | Opus 5.5 | K | Firestore rules and their tests, API key restrictions, AI-key storage, escaping, content security policy, pinned outside scripts | Fixes + rule tests | — |
| Security scanner | Haiku 4.5 | K | Runs the scans: secrets in the repo, unsafe patterns (`innerHTML` with user text, `eval`), unpinned outside scripts | Scan log | — |
| Legal and compliance lead | Opus 5.5 | G | Owns legal risk: licences, outside-service terms, privacy, copyright and trademark in content; flags risks to the owner. Not a lawyer: anything serious goes to a real one | Legal review per release | ✅ |
| Licence and terms reviewer | Sonnet 5.5 | G | Library, font and icon licences and attributions; terms of Firebase, Open Food Facts, Gemini, GitHub Pages | THIRD-PARTY.md | — |
| Privacy reviewer | Sonnet 5.5 | G, P-9 | What personal data exists, where it is stored, what is public in the repo, the owner's choices about it | Privacy notes | — |
| Auditor | Opus 5.5 | all | At every milestone and at random: checks sign-offs were real, the feature list matches the code, no rule was skipped, docs are current | Audit report to the owner | ✅ |

## How everyone is tracked

1. **One owner per task, with a done-checklist** on [BOARD.md](BOARD.md): what done means, which rules apply, who verifies.
2. **Written hand-offs:** builder → lead → quality → docs → release. Each step adds a line to [SIGNOFF.md](SIGNOFF.md)
   (task, role, model, result, date). No line, no hand-off.
3. **Leads review their own team** against their rule area before handing on, and send work back if it fails.
4. **The program lead checks the leads:** a task reaches Done only with every sign-off, and the automatic checks
   (`tools/check/`) block a push when any rule fails.
5. **The auditor checks the program lead** and reports straight to the owner.
6. **The owner gets a short report** at every milestone: done, in progress, blocked, rule failures and fixes, audit result.

## The pipeline (every change)

1. **Plan** (architecture or data lead).
2. **Mockup**, then the owner's OK.
3. **Build** (builders in parallel, each on its own branch).
4. **Lead review.**
5. **Design, accessibility, security and legal reviews.**
6. **Automatic checks.**
7. **Verifier**: independent testing.
8. **Docs.**
9. **Release.**
10. **Owner confirms.**

Agents get only their brief and the relevant pages of `docs/system-map/` and `FEATURES.md`, not the whole history.
That keeps them fast, cheap and focused.


## Parallel widget team (2026-12-15)

CEO asked for a bigger team to cut time to about one eighth. Ten widget builders (Opus) work at once, one per app or pair, each in its own file `design/widgets/<app>.html` from one shared brief, so nobody edits the same file. The design lead keeps the shared files (tokens, looks.css, Today mockup). Each file then goes through the design critic and the verifier; critics also run in parallel.


## Efficiency rules (CEO, 2026-12-16)

- Builders: Sonnet. Reviewers, critics, leads making design calls: Opus. Mechanical checks and test runs: Haiku.
- At most 3–4 agents at once; plan each wave to fit the 5-hour usage window.
- Builders run `tools/test/ui-check.js` and must pass it before handover; reviewers reuse it instead of writing new scripts.
- Shared parts live once in the kit; no agent re-implements a shared component.
- Read big files in parts; keep new files small.
