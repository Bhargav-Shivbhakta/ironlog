#!/usr/bin/env node
// LAUNCH A14 "3 deliberate breaks caught", for every app: three real behaviours broken in the app's own code, one at a time; the app's own tests
// (the A14 set: every *.test.js under features/<app>, engines/<app>, app/<app>, as tools/test/launch/a14-unit.js runs them) must FAIL each time.
// Each break is [file, what it breaks, exact text, broken text]; the text must be in the file once, so a change to the code can never make a break
// silently do nothing (it is then NOT APPLIED and counts as missed).
//   On GitHub: node tools/test/launch-check.js <app> --break A14     (three jobs; break.js applies one break each)
//   Locally, in a throwaway copy only (it edits files and puts them back): LC_BREAK_OK=1 node tools/test/launch/a14-breaks.js --prove <app|all>
const BREAKS = {
  today: [
    ['features/today/plan-time.js', 'a free time starts on the next 15-minute mark (rounded down instead)', 'const up = (m) => Math.ceil(m / SNAP) * SNAP;', 'const up = (m) => Math.floor(m / SNAP) * SNAP;'],
    ['features/today/plan-time.js', 'a free time just long enough for the task is offered', 'f.end - f.start >= minutes', 'f.end - f.start > minutes'],
    ['features/today/banner-data.js', 'the block that starts this minute is the current one', 's.now >= b.start && s.now < b.end', 's.now > b.start && s.now < b.end'],
  ],
  training: [
    ['engines/training/plates.js', 'the plate calculator splits the load over two sides', 'const perSide = (target - cfg.bar) / 2;', 'const perSide = (target - cfg.bar) / 3;'],
    ['engines/training/programmes.js', 'a ready programme never has the same move twice in a day', '!seen.has(e.name) && seen.add(e.name)', 'seen.add(e.name)'],
    ['engines/training/programmes.js', 'the first workout from setup is today', 'WEEK[(wd + 2 * i) % 7]', 'WEEK[(wd + 2 * i + 1) % 7]'],
  ],
  diet: [
    ['engines/diet/adaptive.js', 'a day on the first day of the window counts', 'r.date >= from && r.date <= to', 'r.date > from && r.date <= to'],
    ['engines/diet/allergen.js', 'an allergen shows its own name', 'ALLERGENS.find((x) => x.key === k)', 'ALLERGENS.find((x) => x.key !== k)'],
    ['engines/diet/automations.js', 'a training day adds calories only when not losing weight', "kcal = goal === 'lose' ? t.kcal", "kcal = goal !== 'lose' ? t.kcal"],
  ],
  pledge: [
    ['engines/pledge/charts.js', 'today counts in the trend line', 'for (let d = start; d <= today; d = addDays(d, 1))', 'for (let d = start; d < today; d = addDays(d, 1))'],
    ['engines/pledge/charts.js', 'the weeks chart shows the weeks asked for', '-7 * (weeks - 1)', '-7 * (weeks - 2)'],
    ['engines/pledge/core.js', 'a pause covers its first day', 'x && d >= x.from && d <= (x.to || x.from)', 'x && d > x.from && d <= (x.to || x.from)'],
  ],
  grocery: [
    ['engines/grocery/addtext.js', 'a typed item is at least 1', 'qty: Math.max(1, Math.min(99, qty))', 'qty: Math.min(1, Math.min(99, qty))'],
    ['engines/grocery/allergens.js', 'the US allergen list is the US one', "US: ALLERGENS.filter((a) => a.group === 'us')", "US: ALLERGENS.filter((a) => a.group !== 'us')"],
    ['engines/grocery/allergens.js', 'an allergen shows its own name', 'ALLERGENS.find((a) => a.id === id)', 'ALLERGENS.find((a) => a.id !== id)'],
  ],
  budget: [
    ['engines/budget/dates.js', 'a date on the 31st moves to the end of a shorter month', 'Math.min(d, dim(ty, tmo + 1))', 'Math.min(d, 28)'],
    ['engines/budget/month.js', 'my share of a shared cost', 'return t.who === me ? Math.max(0, amt - owed) : Math.min(amt, owed);', 'return t.who === me ? Math.max(0, amt - owed) : Math.min(amt, owed) + 1;'],
    ['engines/budget/bills.js', 'a bill due today is not overdue', "if (day > due) return 'overdue';", "if (day >= due) return 'overdue';"],
  ],
  todo: [
    ['engines/todo/dates.js', 'the 31st plus a month is the last day of that month', 'pad(Math.min(d, lastDayOf(ny, nm)))', 'pad(d)'],
    ['engines/todo/logic.js', 'a task that starts later stays hidden until then', 'if (t.startDate && t.startDate > today && !S.future) return false;', 'if (t.startDate && t.startDate > today && S.future) return false;'],
    ['engines/todo/logic.js', 'priority moves a task up the list', 's += (t.priority || 0) * 14;', 's += (t.priority || 0) * 0;'],
  ],
  water: [
    ['engines/water/adapters.js', 'a server error is read from its code', 'String((e && (e.code || (e.error && e.error.code))) || e', 'String((e || (e.code || (e.error && e.error.code))) || e'],
    ['engines/water/adapters.js', 'only an offline device skips the call', "navigator.onLine === false) return fail('offline')", "navigator.onLine !== false) return fail('offline')"],
    ['engines/water/automations-read.js', "a rule's own mode is used when it has one", 'MODES.includes(w.auto && w.auto[rule])', 'MODES.includes(w.auto || w.auto[rule])'],
  ],
  chores: [
    ['engines/chores/actions.js', 'a done entry belongs to its own chore', 'h.choreId ? h.choreId === c.id : h.task === c.name', 'h.choreId ? h.choreId !== c.id : h.task === c.name'],
    ['engines/chores/actions.js', 'a chore can be ticked for today (only a future day is refused)', "if (date > today) return { error: 'future'", "if (date >= today) return { error: 'future'"],
    ['engines/chores/allowance.js', 'money typed in is rounded to the cent, not cut', 'Math.round(+s * 100) : null', 'Math.floor(+s * 100) : null'],
  ],
  schedule: [
    ['engines/schedule/agenda.js', 'a one-off event is on its own date', 'if (!ev.recurring) return ev.date === dateStr;', 'if (!ev.recurring) return ev.date !== dateStr;'],
    ['engines/schedule/agenda.js', 'a repeating event starts on its start date', 'if (!ev.startDate || dateStr < ev.startDate) return false;', 'if (!ev.startDate || dateStr <= ev.startDate) return false;'],
    ['engines/schedule/automations.js', 'a rule switched off does nothing', "if (mode === 'off') return { skipped: 'off' };", "if (mode !== 'off') return { skipped: 'off' };"],
  ],
  skin: [
    ['engines/skin/adapt.js', 'the longest session is the one that counts', 'Math.max(m, (s.durationSec || 0) / 60)', 'Math.min(m, (s.durationSec || 0) / 60)'],
    ['engines/skin/adapt.js', 'a session as long as the hard limit counts as hard', 'if (longest >= LIMITS.hardMin)', 'if (longest > LIMITS.hardMin)'],
    ['engines/skin/automations.js', 'the running-low card names the product that is low', '(await skin.products()).find((x) => x.id === i.id); if (!p || p.household', '(await skin.products()).find((x) => x.id !== i.id); if (!p || p.household'],
  ],
  calendar: [
    ['engines/calendar/parse.js', '"every Friday" starts on the next Friday', '((wd - weekday(today) + 6) % 7) + 1)', '((wd - weekday(today) + 6) % 7) + 2)'],
    ['engines/calendar/backup.js', 'a backup from this version opens (only a newer one is refused)', 'if (o.version > VERSION) return', 'if (o.version >= VERSION) return'],
    ['engines/calendar/adapters.js', 'Wren saying "no repeat" is understood as no repeat', 'if (d.none === true) return { ok: true, none: true };', 'if (d.none !== true) return { ok: true, none: true };'],
  ],
  clock: [
    ['engines/clock/alarms.js', 'Sunday (day 0) stays an alarm day', 'filter((d) => d >= 0 && d <= 6)', 'filter((d) => d > 0 && d <= 6)'],
    ['engines/clock/cities.js', 'a trip counts from its first day', 'date >= x.from', 'date > x.from'],
    ['engines/clock/sleep.js', 'a night is at most 16 hours', 'h <= 16', 'h <= 24'],
  ],
  notes: [
    ['engines/notes/list.js', 'ticking a parent ticks its sub-items', 'x.id === id || kidIds.has(x.id) ? { ...x, done: v }', 'x.id === id ? { ...x, done: v }'],
    ['engines/notes/dates.js', 'overdue by the right number of days', "'Overdue ' + -n + 'd'", "'Overdue ' + (-n + 1) + 'd'"],
    ['engines/notes/text.js', 'the first pasted line is kept', 'String(txt).split(/\\r?\\n/).forEach((raw) => {', 'String(txt).split(/\\r?\\n/).slice(1).forEach((raw) => {'],
  ],
};
module.exports = { BREAKS };

if (require.main === module) {
  const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), A = require('./apps');
  const i = process.argv.indexOf('--prove'), which = i < 0 ? null : process.argv[i + 1];
  if (!which) { console.log('usage: a14-breaks.js --prove <app|all>'); process.exit(2); }
  if (!process.env.CI && !process.env.LC_BREAK_OK) { console.log('a14-breaks.js: refused, not a throwaway checkout (set LC_BREAK_OK=1 in a copy)'); process.exit(2); }
  process.chdir(A.ROOT);
  const run = (app) => { const r = spawnSync('node', ['--test', '--test-concurrency=2', ...A.files(app, { tests: true })], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 15 * 60000 }); return { status: r.status, fail: +(((r.stdout || '').match(/^# fail (\d+)/m) || [])[1] || 0) }; };
  let bad = 0;
  for (const app of which === 'all' ? A.APPS : which.split(',')) {
    const set = BREAKS[app] || []; if (set.length < 3) { console.log(`FAIL ${app}: ${set.length} breaks, 3 needed`); bad++; continue; }
    const base = run(app); let caught = 0;
    for (const [n, [file, what, from, to]] of set.entries()) {
      const f = path.join(A.ROOT, file), orig = fs.readFileSync(f, 'utf8');
      if (orig.split(from).length !== 2) { console.log(`NOT APPLIED ${app} #${n + 1} ${file}: the text is not there exactly once`); bad++; continue; }
      let r; try { fs.writeFileSync(f, orig.replace(from, to)); r = run(app); } finally { fs.writeFileSync(f, orig); }
      const ok = r.fail > base.fail; if (ok) caught++; else bad++;
      console.log(`${ok ? 'CAUGHT ' : 'MISSED '} ${app} #${n + 1} ${file}: ${what} (${r.fail} failing)`);
    }
    console.log(`${caught === set.length ? 'PASS' : 'FAIL'} ${app}: ${caught} of ${set.length} breaks caught${base.fail ? ` (unbroken: ${base.fail} failing already)` : ''}`);
  }
  process.exit(bad ? 1 : 0);
}
