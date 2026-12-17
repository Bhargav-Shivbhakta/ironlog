# engines/schedule

Pure-logic Schedule engine (ES modules, no UI). `createScheduleApp({store, bus, today, hhmm, me, kv, deps})` gives the engine, automations (`S.automations`) and the port other apps call (`S.port`).
Modules: clock, blocks, agenda, categories, links, replan, parse, travel, busy, both, review, routines, stats, remind, ics, timeline, zones, port, insights, automations, rules, engine, engine-more.
Tests: `node --test engines/schedule/test/*.test.js` (76 tests). Golden tests load the LIVE code (`apps/schedule.html`, `assets/schedcats.js`) and compare ~102,000 outputs in UTC, Asia/Kolkata and America/Los_Angeles.
Deliberate breaks (month-end clamp, interval merge, week-parity floor) each failed the tests, then were restored.
