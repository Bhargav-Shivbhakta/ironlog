#!/usr/bin/env node
// ONE command for every automatable line of docs/LAUNCH.md (A1-A17) for an app, run on GitHub (tools/ci/submit.js, one parallel job per
// app and line), with an evidence table per app in /home/claude/work/launch/<app>.md (PASS / FAIL / MANUAL per line, links to logs and
// screenshots). Lines a script cannot judge (A8 undo audit, A10 timing, A15 best in class) are MANUAL with a checklist; A7 (one time format
// on the door), A16 (Today: no repeat between the day's pick, Calendar and Schedule) are scripted in part and keep their checklist. It reuses the existing checks; the new ones live in tools/test/launch/.
//   node tools/test/launch-check.js <app> [<app> ...]      submit, wait, write the reports
//   node tools/test/launch-check.js --all                  every app in one submit round
//   node tools/test/launch-check.js <app> --break A5[,A9|all]   the same lines with a deliberate break applied on the runner (must turn FAIL)
//   node tools/test/launch-check.js ... --plan             print the jobs only;  --no-wait  submit and stop (state file printed)
//   node tools/test/launch-check.js --report <state.json>[,<state2.json>]  fetch what is finished and (re)write the reports (rounds merged);  --out <dir>
//   node tools/test/launch-check.js --all --lines A5 --keys dark   a top-up round: only those lines (and job keys matching the pattern)
// Static lines (A1, A12, A13, A14, A17) of one app share one job; each browser line gets its own job; A4 navigation and the A9 rules
// emulator cover every app and run once per round.
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const A = require('./launch/apps');
const ROOT = A.ROOT, argv = process.argv.slice(2), val = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
const OUT = path.resolve(val('--out') || '/home/claude/work/launch');
const LINES = {
  A1: 'Nothing lost', A2: 'Taps', A3: 'Phone and laptop', A4: 'Navigation', A5: 'Readable', A6: 'Accessible', A7: 'Words', A8: 'Undo', A9: 'Sharing',
  A10: 'Speed', A11: 'Offline (own controls)', A11s: 'Offline (shell: nav, search, weather, settings)', A12: 'Safe', A13: 'Old data', A14: 'Automated', A15: '10 out of 10', A16: 'No double information', A17: 'One design system' };
const MANUAL = {
  A1: ['Pick every control of the original page (apps/<app>.html or gym/) and click its new home (control-by-control table in features/<app>/README.md)', 'Any control dropped: the CEO decision is in docs/DECISIONS.md'],
  A3: ['Laptop page looks like the approved mockup (compare the 1024/1440 screenshots below)'],
  A5: ['Dark theme: ui-check has no dark mode; open the screen with the Dark look and check contrast by eye or with contrast.js', 'Long content (90-character names) does not clip'],
  A6: ['A real screen reader (VoiceOver / TalkBack) reads the controls in a sensible order'],
  A7: ['Scripted: one time format on the door (tools/test/time-format.js --page <door>, Auto/12/24 at 390 and 1440); sheets are not scanned, open the time sheets by eye', 'Every visible string is plain and short; no hint lines under options', 'No developer words (id, sync, null, kind, record)', 'Dates are friendly (Today, Tomorrow, Mon 3 Mar) per U-10'],
  A8: ['Scripted (tools/test/launch/a8-undo.js): clicks every control two deep; typed changes (Enter, blur) and drag are not covered', 'Every change shows a toast with Undo, and Undo restores it exactly', 'A double tap on add/tick/delete makes one change, not two', 'Two changes in the same millisecond both survive (look at the store write path)'],
  A9: ['Partner without access sees nothing (level none: rules emulator only, the dev backend has no none)'],
  A10: ['Scripted (tools/test/launch/a10-speed.js): ready cold/warm and long tasks on open; tap feedback and 5 years of data are not', 'First paint <= 8 KB or its recorded debt (node tools/release/build.js budget line)', 'Door ready <= 1.5 s cold, <= 0.5 s warm at 4x CPU + slow 4G (tools/perf/profile.js)', 'No task over 50 ms on open, tap, scroll (tools/perf/longtasks.js)', 'Tap feedback <= 100 ms (tools/perf/taps.js)', '5 years of data stays fast (tools/perf/hotpaths.js)'],
  A11: ['A11b: a change made offline reaches the server after reconnecting (needs a Firestore emulator test with disableNetwork / enableNetwork)'],
  A12: ['No "safe" or medical claim in AI answers or server text (functions/) for this app'],
  A14: ['3 deliberate breaks caught: launch-check <app> --break A14 runs the app\'s three real code breaks (tools/test/launch/a14-breaks.js), one job each; all three must FAIL. Locally, in a throwaway copy: LC_BREAK_OK=1 node tools/test/launch/a14-breaks.js --prove <app>'],
  A15: ['Every Must and Should in docs/product/<app>-ten.md is built', 'Every gap from the competitor research is closed (docs/ratings/market/)', 'A fresh rater scores 10 on every measure in docs/ratings/METRICS.md', 'Side by side against EVERY competing app in the category'],
  A16: ['Scripted: Today by tools/test/a16-today.js (the day\'s pick vs widgets, Calendar M vs Schedule); other apps by tools/test/launch/a16-dupes.js on the door (facts with a number, the profile in a header); sheets and words without numbers are by eye', 'The profile is only in the nav, never in a header', 'A banner never repeats what a widget below it shows'],
};
const AUTO = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A11s', 'A12', 'A13', 'A14', 'A16', 'A17'];
const q = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
const L = (line, run) => ({ line, run });

// jobs for one app: [{key, app, minutes, cmds:[{line, run}]}]
function jobsFor(app, only) {
  const want = (l) => !only || only.includes(l), J = [], scr = A.screen(app), door = A.door(app);
  const st = [];
  if (want('A1')) st.push(L('A1', `node tools/test/launch/a1-parity.js ${app}`));
  if (want('A12')) st.push(L('A12', `node tools/test/launch/a12-safe.js ${app}`));
  if (want('A13')) st.push(L('A13', `node --test --test-name-pattern=${q('^' + app + ':|bug: ' + app + ' ')} test/migration/release-migrate.test.js > /tmp/a13.log 2>&1; s=$?; cat /tmp/a13.log; grep -q '^# pass [1-9]' /tmp/a13.log && [ $s = 0 ]`));
  if (want('A14')) st.push(L('A14', `node tools/test/launch/a14-unit.js ${app}`));
  if (want('A17')) st.push(L('A17', `node tools/test/launch/a17-tokens.js ${app} --verbose`));
  if (st.length) J.push({ key: `${app}-static`, app, minutes: 15, cmds: st });
  if (want('A2')) {
    const plan = execFileSync('node', ['tools/test/tapcount-all.js', 'plan'], { cwd: ROOT, env: { ...process.env, ONLY: app } }).toString().split('\n').filter((l) => l && !l.startsWith('#'));
    for (let i = 0; i < plan.length; i += 4) J.push({ key: `${app}-a2-${i / 4 + 1}`, app, minutes: 12, cmds: plan.slice(i, i + 4).map((c) => L('A2', c)) });
    if (!plan.length) J.push({ key: `${app}-a2-1`, app, minutes: 2, cmds: [L('A2', `echo 'FAIL ${app}: no job files in tools/test/jobs/${app}-*.json'; false`)] });
  }
  if (want('A3')) J.push({ key: `${app}-a3`, app, minutes: 10, cmds: [
    ...[390, 1024, 1440].map((w) => L('A3', `node tools/test/shot.js ${q(door)} ${w} "$CI_SHOTS/${app}-door-${w}.png" | tee /tmp/shot.log; grep -q 'errors: none' /tmp/shot.log`)),
    L('A3', `node tools/test/launch/only.js ${app} -- node tools/test/doors-open.js`)] });
  // one job per width: 3 looks x Larger text in each keeps a job under GitHub's 60-minute limit
  // dark: the same run with tools/test/launch/dark.js preloaded (prefers-color-scheme dark, hub.theme and data-theme dark)
  if (want('A5')) for (const dark of [false, true]) for (const w of [390, 820, 1440]) J.push({ key: `${app}-a5-${dark ? 'dark-' : ''}${w}`, app, minutes: 45, cmds: [L('A5', `${dark ? 'NODE_OPTIONS=--require=./tools/test/launch/dark.js ' : ''}node tools/test/ui-check.js ${q(scr)} --looks precision,almanac,daylight --widths ${w} --larger`)] });
  // the kit's own colours for this app (secondary text, switch track and knob) in every look x theme x more contrast
  if (want('A5')) J.push({ key: `${app}-a5-scopes`, app, minutes: 10, cmds: [L('A5', `node tools/test/contrast-scopes.js ${app}`)] });
  if (want('A6')) J.push({ key: `${app}-a6`, app, minutes: 45, cmds: [L('A6', `node tools/test/launch/a6-keys.js ${app}`), L('A6', `THEME=light,dark WIDTHS=390,1440 STATES=default,pressed,disabled,selected node tools/test/buttons.js ${q(scr)}`)] });
  if (want('A9') && app !== 'today') J.push({ key: `${app}-a9`, app, minutes: 20, cmds: [L('A9', `node tools/test/view-only.js ${app}`)] });
  // Today on the partner's day: its own parts (day cards, layout, Add a widget) offer nothing
  if (want('A9') && app === 'today') J.push({ key: 'today-a9', app, minutes: 15, cmds: [L('A9', 'node tools/test/view-only.js today')] });
  // every change has Undo or asks first, Undo writes it back, a double tap makes one record, two changes in one millisecond both land
  if (want('A8')) J.push({ key: `${app}-a8`, app, minutes: 30, cmds: [L('A8', `node tools/test/launch/a8-undo.js ${app}`)] });
  // ready cold/warm and long tasks on open, on the release build, on this runner
  if (want('A10')) J.push({ key: `${app}-a10`, app, minutes: 25, cmds: [L('A10', `node tools/test/launch/a10-speed.js ${app}`)] });
  // no fact shown twice and no profile outside the nav, on the door at 390 and 1440 (Today: its own check below)
  if (want('A16') && app !== 'today') J.push({ key: `${app}-a16`, app, minutes: 10, cmds: [L('A16', `node tools/test/launch/a16-dupes.js ${app}`)] });
  // the laptop page (#<app> at 1440) seen by a partner without edit: everything still offered is clicked, nothing may be written
  if (want('A9') && app !== 'today') J.push({ key: `${app}-a9-lap`, app, minutes: 20, cmds: [L('A9', `node tools/test/view-only.js lap:${app}`)] });
  // one time format on the app's door: Auto, 12 and 24 hour at 390 and 1440
  if (want('A7')) J.push({ key: `${app}-a7`, app, minutes: 15, cmds: [L('A7', `node tools/test/time-format.js --page ${q(door)}`)] });
  // Today only: Settings and Notifications taps are not swallowed by app widgets (A14 no JS errors, controls work), and no double information
  if (want('A14') && app === 'today') J.push({ key: 'today-a14-clicks', app, minutes: 15, cmds: [L('A14', 'node tools/test/own-clicks.js')] });
  if (want('A16') && app === 'today') J.push({ key: 'today-a16', app, minutes: 15, cmds: [L('A16', 'node tools/test/a16-today.js')] });
  if (want('A11')) J.push({ key: `${app}-a11`, app, minutes: 15, cmds: [L('A11', `node tools/test/launch/a11-offline.js ${app}`)] });
  return J;
}
function sharedJobs(only) {
  const J = [];
  if (!only || only.includes('A4')) J.push({ key: 'shared-a4', app: '*', minutes: 20, cmds: [L('A4', 'node tools/test/nav-check.js')] });
  if (!only || only.includes('A11s')) J.push({ key: 'shared-a11-shell', app: '*', minutes: 15, cmds: [L('A11s', 'node tools/test/launch/a11-offline.js today --shell')] });
  if (!only || only.includes('A9')) J.push({ key: 'shared-a9-rules', app: '*', minutes: 25, cmds: [L('A9', 'cd test/rules && cp ../../firestore.rules ../../storage.rules . && printf \'{"firestore":{"rules":"firestore.rules"},"storage":{"rules":"storage.rules"},"emulators":{"firestore":{"host":"127.0.0.1","port":8080},"storage":{"host":"127.0.0.1","port":9199},"ui":{"enabled":false}}}\' > firebase.ci.json && firebase emulators:exec --config firebase.ci.json --only firestore,storage --project demo-hub "node --test --test-concurrency=1 *.test.js"')] });
  return J;
}

function submit(job, brk) {
  // a break that cannot be applied leaves the code as it is, so the line passes and the report shows the break as NOT caught (never as caught)
  const cmds = job.cmds.map((c) => (brk ? `node tools/test/launch/break.js ${job.app === '*' ? brk.app : job.app} ${c.line}${job.brkArg ? ' ' + job.brkArg : ''}; b=$?; if [ $b = 3 ]; then echo 'BREAK NOT APPLIED: this run is unbroken'; elif [ $b != 0 ]; then exit $b; fi; ` : '') + c.run);
  const args = ['tools/ci/submit.js', '--name', 'lc-' + job.key + (brk ? '-brk' : ''), '--no-wait', '--minutes', String(job.minutes), ...cmds.flatMap((c) => ['--cmd', c])];
  return new Promise((ok) => { const p = spawn('node', args, { cwd: ROOT }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', () => {
    const m = o.match(/later: node tools\/ci\/fetch\.js (\S+) (\w+)/); ok(m ? { ...job, name: m[1], sha: m[2] } : { ...job, error: o.trim().split('\n').slice(-2).join(' | ') }); }); });
}
async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }

// results: one fetch of ci-results, then each finished job's files copied into OUT/evidence/<job>/
const git = (a) => execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 << 20 });
function collect(state) {
  try { git(['fetch', '-q', 'origin', 'ci-results']); } catch { return 0; }
  let n = 0;
  for (const j of state.jobs) {
    if (j.done || !j.sha) continue;
    const base = `results/${j.name}/${j.sha}`;
    let summary; try { summary = git(['show', `FETCH_HEAD:${base}/summary.txt`]).toString(); } catch { continue; }
    const dest = path.join(OUT, 'evidence', j.name); fs.mkdirSync(dest, { recursive: true });
    for (const f of git(['ls-tree', '-r', '--name-only', 'FETCH_HEAD', base + '/']).toString().split('\n').filter(Boolean)) {
      const o = path.join(dest, path.relative(base, f)); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, git(['show', `FETCH_HEAD:${f}`]));
    }
    j.done = true; j.dir = dest; j.res = {};
    for (const l of summary.split('\n')) { const m = l.match(/^(PASS|FAIL|TIMEOUT) (\d+)s #(\d+) /); if (m) j.res[+m[3]] = { status: m[1], s: +m[2] }; }
    if (/RUNNER: no/.test(summary)) j.runner = summary.trim();
    n++;
  }
  return n;
}
// Fallback when a result never reached ci-results (under load the workflow's publish step can run out of push retries and still delete
// the ci/ branch): read the summary that tools/ci/run.js printed in the run's own console (gh run view --log). PASS/FAIL and the failing
// lines survive; the per-command logs and screenshots of that job do not (the report links the GitHub run instead).
let RUNS = null;
function fromConsole(state) {
  const want = state.jobs.filter((j) => j.sha && !j.done); if (!want.length) return 0;
  try { RUNS = JSON.parse(execFileSync('gh', ['run', 'list', '--workflow', 'app-checks.yml', '--limit', '1000', '--json', 'databaseId,headBranch,status,url'], { cwd: ROOT, maxBuffer: 64 << 20 }).toString()); } catch { return 0; }
  let n = 0;
  for (const j of want) {
    const r = RUNS.find((x) => x.headBranch === 'ci/' + j.name); if (!r || r.status !== 'completed') continue;
    let log; try { log = execFileSync('gh', ['run', 'view', String(r.databaseId), '--log'], { cwd: ROOT, maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { continue; }
    const lines = log.split('\n').filter((l) => /\tRun requested commands\t/.test(l)).map((l) => l.replace(/^.*?\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ''));
    const i0 = lines.findIndex((l) => /^request: /.test(l)); if (i0 < 0) continue;
    const summary = lines.slice(i0).filter((l) => /^(request:|PASS|FAIL|TIMEOUT|\s{4})/.test(l)).join('\n');
    const dest = path.join(OUT, 'evidence', j.name); fs.mkdirSync(dest, { recursive: true }); fs.writeFileSync(path.join(dest, 'summary.txt'), summary + '\n');
    j.done = true; j.dir = dest; j.res = {}; j.url = r.url; j.via = 'console'; let cur = null;
    for (const l of summary.split('\n')) { const m = l.match(/^(PASS|FAIL|TIMEOUT) (\d+)s #(\d+) /); if (m) { cur = +m[3]; j.res[cur] = { status: m[1], s: +m[2], fails: [] }; } else if (cur && /^\s{4}/.test(l)) j.res[cur].fails.push(l.trim()); }
    if (!Object.keys(j.res).length) j.runner = 'no summary in the run console'; n++;
  }
  return n;
}
const failLines = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').filter((l) => /^\s*(FAIL|not ok|TIMEOUT|ERROR)\b/.test(l)).map((l) => l.trim().slice(0, 220)); } catch { return []; } };

// A2: for every failed job, which step stopped and on which control, so a builder can act. The tap counter says the job, the width, the
// taps done before it stopped and the error kind; the step is the first one of that kind reached after that many counted taps (job file).
const TP = require('./lib/taps');
function a2Steps(app, state) {
  const out = [];
  for (const j of state.jobs.filter((x) => x.app === app && x.done)) j.cmds.forEach((c, i) => {
    if (c.line !== 'A2') return; const r = j.res[i + 1]; if (!r || r.status === 'PASS') return;
    const file = (c.run.match(/jobs\/([\w.-]+\.json)/) || [])[1]; let jobs = []; try { jobs = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/test/jobs', file), 'utf8')); } catch {}
    const lines = j.via === 'console' ? r.fails || [] : failLines(path.join(j.dir, i + 1 + '.log'));
    if (r.status === 'TIMEOUT') out.push({ file, job: '(whole file)', where: '', step: '', ctl: '', err: `timed out after ${j.minutes} min` });
    for (const l of lines) {
      const m = l.match(/^FAIL (\w+) (\d+) \| (daily|weekly) +(\d+) taps? +\| (.*?) \| (.*)$/); if (!m) { if (/JS errors/.test(l)) out.push({ file, job: '(page)', where: '', step: '', ctl: '', err: l.slice(0, 160) }); continue; }
      const [, look, w, , n, name, err] = m, job = jobs.find((x) => x.name === name), kind = /locator\.click/.test(err) ? ['click', 'type'] : /locator\.fill/.test(err) ? ['fill'] : /waitFor/.test(err) ? ['expect'] : null;
      let step = '', ctl = '';
      if (job && kind) { let t = 0; const hits = []; job.steps.forEach((st, k) => { if (kind.some((x) => st[x] != null) && t === +n) hits.push(k); if (TP.isTap(st)) t++; });
        if (hits.length) { const st = job.steps[hits[0]], v = st.click ?? (st.type || st.fill || [])[0] ?? st.expect; step = `step ${hits[0] + 1} of ${job.steps.length} (${kind.find((x) => st[x] != null)})` + (hits.length > 1 ? `; if that one ran, one of steps ${hits.slice(1).map((h) => h + 1).join(', ')}` : ''); ctl = typeof v === 'string' ? v : JSON.stringify(v); } }
      else if (!kind) step = 'count'; 
      out.push({ file, job: name, where: `${look} ${w}`, step, ctl, err: err.slice(0, 120) });
    }
  });
  const seen = new Set(); return out.filter((x) => { const k = x.file + x.job + x.step + x.err; if (seen.has(k)) return false; seen.add(k); return true; });
}

function report(state) {
  fs.mkdirSync(OUT, { recursive: true });
  const table = {};
  for (const app of state.apps) {
    const rows = [], mine = state.jobs.filter((j) => j.app === app || j.app === '*');
    const auto = state.only ? AUTO.filter((l) => state.only.includes(l)) : AUTO;
    const lines = Object.keys(LINES);
    table[app] = {};
    for (const line of lines) {
      const runs = []; for (const j of mine) j.cmds.forEach((c, i) => { if (c.line === line && !(app === 'today' && line === 'A9' && j.app === '*')) runs.push({ j, c, i: i + 1 }); });
      let status, why = [], ev = [];
      if (!auto.includes(line) || !runs.length) status = state.only && !state.only.includes(line) ? null : 'MANUAL';
      else {
        const res = runs.map((r) => (r.j.error ? 'NOT SENT' : !r.j.done ? 'PENDING' : r.j.runner ? 'NO RESULT' : (r.j.res[r.i] || {}).status || 'NO RESULT'));
        status = res.includes('FAIL') || res.includes('TIMEOUT') ? 'FAIL' : res.every((x) => x === 'PASS') ? 'PASS' : res.find((x) => x !== 'PASS');
        for (const [k, r] of runs.entries()) {
          if (r.j.error) { why.push(`${r.j.key}: not sent (${r.j.error.slice(0, 120)})`); continue; }
          if (!r.j.done) continue;
          const log = path.join(r.j.dir, r.i + '.log'), rel = path.relative(OUT, log), con = r.j.via === 'console';
          ev.push(con ? `[${r.j.key}#${r.i} ${res[k]}](${r.j.url}) (console only)` : `[${r.j.key}#${r.i} ${res[k]}](${rel})`);
          if (res[k] !== 'PASS') why.push(...(con ? ((r.j.res[r.i] || {}).fails || []) : failLines(log)).filter((l) => r.j.app !== '*' || new RegExp('\\b' + app + '\\b', 'i').test(l) || line === 'A4' || line === 'A11s').slice(0, 4));
          if (res[k] === 'TIMEOUT') why.push(`${r.j.key}#${r.i}: timed out after ${r.j.minutes} min`);
        }
        const shots = [...new Set(runs.filter((r) => r.j.done).map((r) => r.j.dir))].flatMap((d) => { try { return fs.readdirSync(path.join(d, 'shots')).filter((f) => f.startsWith(app) || line === 'A4' || (line === 'A11s' && f.startsWith('shell'))).map((f) => `[${f}](${path.relative(OUT, path.join(d, 'shots', f))})`); } catch { return []; } });
        ev.push(...shots.slice(0, 12));
      }
      if (!status) continue;
      table[app][line] = status;
      rows.push({ line, status, why, ev, manual: MANUAL[line] || [] });
    }
    const md = [`# Launch check: ${app}`, '', `Run ${state.id}${state.brk ? ` (DELIBERATE BREAK ${state.only.join(',')} applied on the runner)` : ''}, submitted ${state.at}, report written ${new Date().toISOString()}.`,
      `Door: \`${A.door(app)}\`. Screen checks: \`${A.screen(app)}\`. Command: \`node tools/test/launch-check.js ${state.brk ? app + ' --break ' + state.only.join(',') : app}\`.`, '',
      'PASS / FAIL come from scripts run on GitHub (logs linked). MANUAL lines need a person; the checklist says what. A PASS row with a checklist still needs those items ticked for the line to be done.', '',
      '| Line | | Result | Evidence | Why (first fails) |', '|---|---|---|---|---|'];
    for (const r of rows) md.push(`| ${r.line} | ${LINES[r.line]} | **${r.status}** | ${r.ev.join(' ') || '-'} | ${r.why.map((w) => w.replace(/\|/g, '/')).join('<br>') || '-'} |`);
    const a2 = a2Steps(app, state);
    if (a2.length) { md.push('', '## A2: jobs that stopped (what to fix)', '', 'The step is worked out from the job file: the first step of the failing kind after the taps the counter had done. "count" = the job ran but needs more taps than declared or than the limit.', '', '| Job file | Job | Run | Step | Control not found | Error |', '|---|---|---|---|---|---|');
      for (const x of a2) md.push(`| ${x.file} | ${String(x.job).replace(/\|/g, '/')} | ${x.where} | ${x.step} | ${x.ctl ? '`' + x.ctl.replace(/\|/g, '\\|').replace(/`/g, "'") + '`' : '-'} | ${x.err.replace(/\|/g, '/')} |`); }
    md.push('', '## Checklist for MANUAL lines and the parts scripts cannot see', '');
    for (const r of rows) if (r.manual.length) md.push(`**${r.line} ${LINES[r.line]}** (${r.status})`, ...r.manual.map((m) => `- [ ] ${m.replace(/<app>/g, app)}`), '');
    fs.writeFileSync(path.join(OUT, `${app}${state.brk ? '-break' : ''}.md`), md.join('\n') + '\n');
  }
  const L2 = Object.keys(LINES).filter((l) => state.apps.some((a) => table[a][l]));
  const sum = ['| App | ' + L2.join(' | ') + ' |', '|---|' + L2.map(() => '---').join('|') + '|'];
  for (const a of state.apps) sum.push(`| ${a} | ` + L2.map((l) => ({ PASS: 'PASS', FAIL: 'FAIL', MANUAL: 'man' }[table[a][l]] || table[a][l] || '')).join(' | ') + ' |');
  fs.writeFileSync(path.join(OUT, state.brk ? 'summary-break.md' : 'summary.md'), `# Launch check summary (${state.id})\n\n` + sum.join('\n') + '\n');
  return sum.join('\n');
}

async function waitAll(state, file, limitMin) {
  const t0 = Date.now();
  for (;;) {
    collect(state); fromConsole(state); fs.writeFileSync(file, JSON.stringify(state, null, 1));
    const left = state.jobs.filter((j) => j.sha && !j.done).length;
    console.log(`${new Date().toISOString().slice(11, 19)} ${state.jobs.length - left}/${state.jobs.length} jobs back`);
    if (!left || Date.now() - t0 > limitMin * 60000) return;
    await new Promise((r) => setTimeout(r, 60000));
  }
}

(async () => {
  if (argv.includes('--report')) {   // several rounds (comma-separated state files) are merged into one report
    const fl = val('--report').split(','), ss = fl.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    if (!argv.includes('--no-fetch')) { ss.forEach(collect); if (!argv.includes('--no-console')) ss.forEach(fromConsole); } ss.forEach((s, i) => fs.writeFileSync(fl[i], JSON.stringify(s, null, 1)));
    // a later round replaces an earlier job of the same key (a rerun); jobs only in the earlier round are kept
    const byKey = new Map(); ss.forEach((s) => s.jobs.forEach((j) => { if (!j.error) byKey.set(j.key, j); }));
    const m = { ...ss[0], id: ss.map((s) => s.id).join('+'), apps: [...new Set(ss.flatMap((s) => s.apps))], jobs: [...byKey.values()] };
    if (ss.some((s) => s.only && !s.brk)) m.only = null;
    console.log(report(m)); const left = m.jobs.filter((j) => j.sha && !j.done).length; console.log(`${m.jobs.length - left}/${m.jobs.length} jobs back`); return;
  }
  const apps = argv.includes('--all') ? A.APPS : argv.filter((a, i) => !a.startsWith('--') && !['--break', '--out', '--report', '--lines', '--keys'].includes(argv[i - 1]));
  const bad = apps.filter((a) => !A.APPS.includes(a)); if (!apps.length || bad.length) { console.log('usage: launch-check.js <app ...>|--all [--break A5,A9|all] [--plan] [--no-wait]\napps: ' + A.APPS.join(' ')); process.exit(2); }
  let only = null, brk = null;
  if (val('--break')) { if (apps.length !== 1) { console.log('--break needs exactly one app'); process.exit(2); } only = val('--break') === 'all' ? AUTO : val('--break').split(','); brk = { app: apps[0] }; }
  let jobs = [];
  // A14: the unit-test job three times, one per real code break of the app (tools/test/launch/a14-breaks.js); every one must turn the line FAIL (3 of 3)
  if (brk) for (const line of only) jobs.push(...jobsFor(apps[0], [line]).flatMap((j) => (line === 'A14' && j.key.endsWith('-static') ? [1, 2, 3].map((n) => ({ ...j, key: j.key + '-a14-' + n, brkArg: n })) : [{ ...j, key: j.key + '-' + line.toLowerCase() }])), ...sharedJobs([line]).map((j) => ({ ...j, key: j.key + '-' + apps[0] })));
  else { const ln = val('--lines') ? val('--lines').split(',') : null, kf = val('--keys') ? new RegExp(val('--keys')) : null;
    for (const a of apps) jobs.push(...jobsFor(a, ln)); jobs.push(...sharedJobs(ln)); if (kf) jobs = jobs.filter((j) => kf.test(j.key)); only = ln; }
  if (argv.includes('--plan')) { for (const j of jobs) { console.log(`# ${j.key} (${j.minutes} min)`); j.cmds.forEach((c) => console.log(`  ${c.line}  ${c.run}`)); } console.log(`${jobs.length} jobs`); return; }
  const id = (brk ? 'brk-' + apps[0] + '-' : '') + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);   // seconds and the app: two rounds in one minute never share a state file
  const state = { id, at: new Date().toISOString(), apps, only, brk, jobs: [] };
  fs.mkdirSync(path.join(OUT, 'runs'), { recursive: true }); const file = path.join(OUT, 'runs', id + '.json');
  console.log(`submitting ${jobs.length} jobs ...`);
  state.jobs = await pool(jobs, 4, (j) => submit(j, brk));
  for (const j of state.jobs) console.log(`${j.error ? 'NOT SENT' : 'sent'} ${j.key} ${j.name || j.error}`);
  fs.writeFileSync(file, JSON.stringify(state, null, 1)); console.log(`state: ${file}\nlater: node tools/test/launch-check.js --report ${file}`);
  if (argv.includes('--no-wait')) { report(state); return; }
  await waitAll(state, file, +(val('--wait-min') || 90));
  console.log(report(state)); console.log(`reports: ${OUT}/<app>.md`);
})();
