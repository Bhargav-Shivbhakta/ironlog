# Home Hub handbook

Everything needed to work on Home Hub without the original chat history.

| Doc | What it answers |
|---|---|
| [PLAN.md](PLAN.md) | **The order of everything:** steps, what each needs, who does it, the gates and owner decisions. |
| [MEMORY.md](MEMORY.md) | **Read first.** Where we are, decisions, open questions, how Bhargav works, session log. |
| [BOARD.md](BOARD.md) | Every task, its owner (role and model), its rules and its state. |
| [TEAM.md](TEAM.md) | The team: roles, models, who reports to whom, the pipeline every change follows. |
| [RULES.md](RULES.md) | Numbered rules (process, architecture, data, code, design, layout, accessibility, performance, widgets, features, quality, security, legal, docs, release). |
| [RULES-MAP.md](RULES-MAP.md) | One row per rule: how it is checked (script, reviewer and gate), and whether that check exists. Run `node tools/check/rules-check.js`. |
| [SIGNOFF.md](SIGNOFF.md) | One line per hand-off and approval; what the auditor checks. |
| [STATUS.md](STATUS.md) | Where are we? What is done, what is next, what is broken, what to do first. |
| [WORKFLOW.md](WORKFLOW.md) | How do we build, test and ship a change? |
| [DESIGN.md](DESIGN.md) | What must every screen look and behave like? |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How is the app built? Layers, files, the v2 pattern, theming, offline. |
| [architecture/](architecture/README.md) | How will the rebuilt app be built? Engines, events, doors, data access, server, scale, AI, billing, release, testing (T-008, draft awaiting verification). |
| [SYSTEM-MAP.md](SYSTEM-MAP.md) | Diagrams: the whole system, navigation, which file does what. |
| [DATA-FLOW.md](DATA-FLOW.md) | Where does each piece of data live, who reads and writes it, how sync and updates flow. |
| [FEATURE-MAP.md](FEATURE-MAP.md) | Every app and widget, what it does, and how the apps feed each other. |
| [system-map/](system-map/README.md) | **Generated from the code:** every screen, control, function, data store, link and message, per app, plus the [integration matrix](system-map/integration-matrix.md). |
| [DECISIONS.md](DECISIONS.md) | Dated log of design and technical decisions, with the reason for each. |
| [HISTORY.md](HISTORY.md) | Project timeline and a condensed record of the working sessions. |

Diagrams are written in Mermaid, which GitHub renders directly.

## Finding something

- **A button or screen:** search the repo (GitHub's search box, or `git grep -i "<words on the button>"`). The app's page in
  `system-map/` lists it with its handler function.
- **Where data lives:** DATA-FLOW.md section 1, or the app's page in `system-map/` (exact paths).
- **What breaks if I change X:** the integration matrix shows every app that reads or writes the same store.
- **Why something is the way it is:** DECISIONS.md (search for the feature name).

## Keeping it up to date

After any change: `node tools/docs/trace_firestore.js` (if data access changed), then
`python3 tools/docs/build_system_map.py`. Update STATUS.md and DECISIONS.md by hand.
