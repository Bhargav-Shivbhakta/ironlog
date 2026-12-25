#!/usr/bin/env node
// Run EVERY app's job files through the tap counter on GitHub, one submit per app (parallel, --no-wait), then build the report.
//   node tools/test/tapcount-all.js submit            # one `node tools/ci/submit.js --no-wait` per app; prints the name and sha
//   node tools/test/tapcount-all.js plan              # print the commands only
//   node tools/test/tapcount-all.js report <logdir>…  # parse /tmp/ci/<name>-<id>/ folders into a markdown report on stdout
// Limits are the defaults (daily <= 2, weekly <= 3) with NO --max-weekly override, so jobs that were allowed more still show up.
const fs = require('fs'), { spawnSync } = require('child_process');
const J = 'tools/test/jobs/', T = 'node tools/test/training-taps.js ';
const size = (f) => (f.match(/-(s|m|l|wide|tall)\.json$/) || [])[1];
const L = { s: 'S', m: 'M', l: 'L', wide: 'W', tall: 'T' };
const dev = (app, w, extra = '') => `features/${app}/dev.html?widgets=${w}${extra}`;
// app -> [[jobfile, page, widths]]
function plan() {
  const files = fs.readdirSync(J).filter((f) => f.endsWith('.json') && !/example|^kit/.test(f));
  const out = {};
  for (const f of files) {
    const app = f.split('-')[0]; const sz = size(f); const lap = /wide|tall/.test(f) ? '1440' : '390';   // the tap count does not depend on width; one width keeps each run under the time limit
    let page;
    if (app === 'today') page = 'app/index.html';                                         // Today has no dev page: its jobs run on the real door (shell, profile menu, search)
    else if (/^(training|diet|grocery|chores|clock)-door(-\w+)?\.json$/.test(f)) page = `app/${app}/index.html`;     // the app's real door on the phone (the app drawn as the page, rating gaps 2026-12-23; Clock's empty quick starts and naps)
    else if (/clock-hero/.test(f)) page = dev('clock', 'clock:L', '&hero=1&running=1');    // the phone door's hero (dial, next pill, world strip, running chips)
    else if (app === 'training') page = `app/index.html?widgets=training:${L[sz] || 'L'}`;
    else if (app === 'water') page = dev('water', `water:${L[sz] || 'L'}`);
    else if (app === 'budget') page = `features/budget/preview.html?widgets=budget:L` + (/keys|finish/.test(f) ? '&keys=1&svc=advisor,assistant,aiRecap' : '');
    else if (app === 'todo') page = dev('todo', (/upnext/.test(f) ? 'upnext:' : 'todo:') + (L[sz] || 'L'));
    else if (app === 'grocery') page = dev('grocery', (/cook/.test(f) ? 'cook:' : 'grocery:') + (L[sz] || 'L'), /extras/.test(f) ? '&fake=1&on=receipts,ai,offers,photo' : /cook/.test(f) && !/cook-dinner/.test(f) ? '&hour=12' : '');   // extras need the paid services faked on; Cook jobs run at lunch (dinner has its own file)
    else if (/-streak/.test(f)) page = dev(app, 'skin-streak:S');
    else if (/skin-layer/.test(f)) page = dev('skin', 'skin:L', '&ing=1&time=08:00');       // a morning routine with the moisturiser before the serum
    else if (/skin-check/.test(f)) page = dev('skin', 'skin:L', '&app=shelf&ing=1');      // the Shelf with made-up ingredient lists and an avoid list
    else if (/skin-app/.test(f)) page = dev('skin', 'skin:L', '&app=today');
    else if (/chores-settings/.test(f)) page = 'app/chores/index.html';                  // Settings v2: Chores settings rows open these pages; only the real door draws Settings
    else if (/chores-page-/.test(f)) { const [, pg, on] = f.match(/chores-page-(\w+?)(-on)?\.json/); page = dev('chores', 'chores:L', `&history=1&svc=1${on ? '&svcon=1' : '&merge=1'}&page=${pg}`); }   // the page opened directly, with the dev page's service fakes
    else if (/chores-appon/.test(f)) page = dev('chores', 'chores:L', '&history=1&svc=1&svcon=1');   // the services are switched on first
    else if (/clock-m-running/.test(f)) page = dev('clock', 'clock:M', '&running=1');
    else if (/clock-ring/.test(f)) page = dev('clock', 'clock:L', '&ring=1&speed=60');    // a reminder rings about two seconds in
    else if (/pledge-app/.test(f)) page = 'features/pledge/app.html';
    else if (/pledge-gaps/.test(f)) page = dev('pledge', 'pledge:L', '&extra=1');           // a quit pledge with money and time back, and a timer pledge                     // the app screen, not the widget
    else if (/chores-setup/.test(f)) page = dev('chores', 'chores:L', '&empty=1');
    else if (/chores-(extra|app)/.test(f)) page = dev('chores', 'chores:L', '&history=1&svc=1&merge=1');
    else if (/diet-keys/.test(f)) page = dev('diet', 'diet:L', '&keys=1');
    else if (/diet-cook/.test(f)) page = dev('diet', 'diet:L', '&partner=1&hour=12');   // a second person who gave Diet edit, at lunch time
    else if (/diet-train/.test(f)) page = dev('diet', 'diet:L', '&train=1');
    else page = dev(app, `${app}:${L[sz] || 'L'}`);
    if (/-banner/.test(f)) page += '&banner=1'; else if (/-review/.test(f)) page += '&time=06:50';   // the page state these job files need
    if (f === 'todo-page.json' || f === 'notes-door.json' || f === 'calendar-page.json') {   // the full pages (CEO 2026-12-24): To-Do's own door, Notes and Calendar (#notes, #calendar on the Today door), phone and laptop
      (out[app] = out[app] || []).push(`V=1 ${T}${J}${f} --page "${f === 'todo-page.json' ? 'app/todo/index.html' : 'app/index.html#' + app}" --widths 390,1440`);
      continue;
    }
    if (f === 'todo-page.json' || f === 'notes-door.json') {   // the full pages (CEO 2026-12-24): To-Do's own door, and Notes (#notes on the Today door), phone and laptop
      (out[app] = out[app] || []).push(`V=1 ${T}${J}${f} --page "${f === 'todo-page.json' ? 'app/todo/index.html' : 'app/index.html#notes'}" --widths 390,1440`);
      continue;
    }
    if (f === 'todo-door.json') {          // To-Do on the real doors too (its own door and Today): the dev page cannot show a door-only fault
      for (const [pg, w] of [['app/todo/index.html', '390,1440'], ['app/index.html?widgets=todo:L', '390,1440']]) (out[app] = out[app] || []).push(`V=1 ${T}${J}${f} --page "${pg}" --widths ${w}`);
      continue;
    }
    (out[app] = out[app] || []).push(`V=1 ${T}${J}${f} --page "${page}" --widths ${app === 'today' ? '390,1440' : lap}`);   // Today's controls are the shell, which differs by width (tab bar / sidebar)
  }
  return out;
}
const [mode, ...rest] = process.argv.slice(2);
if (mode === 'plan' || mode === 'submit') {
  for (const [app, cmds] of Object.entries(plan())) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(app)) continue;
    if (mode === 'plan') { console.log(`# ${app}`); cmds.forEach((c) => console.log(c)); continue; }
    // GitHub ends a whole job after 60 min: at most 4 commands of 12 min per submit (a stuck job file then times out alone)
    for (let i = 0; i < cmds.length; i += 4) {
      const args = ['tools/ci/submit.js', '--name', 'tapcount-' + app + (cmds.length > 4 ? 'p' + i / 4 : ''), '--no-wait', '--minutes', '12', ...cmds.slice(i, i + 4).flatMap((c) => ['--cmd', c + '; true'])];
      const r = spawnSync('node', args, { encoding: 'utf8' }); console.log(app + ': ' + (r.stdout + r.stderr).trim().split('\n').join(' | '));
    }
  }
} else if (mode === 'report') {
  // every job per app: declared, real (max over looks/widths), over? ; parsed from the V=1 logs
  const TP = require('./lib/taps'), byApp = {};
  for (const d of rest) {
    const app = d.replace(/\/$/, '').split('/').pop().replace(/^tapcount-/, '').replace(/-[a-z0-9]+$/, '').replace(/p\d$/, '');
    for (const f of fs.readdirSync(d).filter((x) => /\.log$/.test(x))) {
      const txt = fs.readFileSync(d + '/' + f, 'utf8'); const m0 = txt.match(/jobs\/([\w.-]+\.json)/); if (!m0) continue;
      const file = m0[1]; const o = (byApp[app] = byApp[app] || {});
      for (const l of txt.split('\n')) {
        const m = l.match(/^(PASS|FAIL) (\w+) (\d+) \| (daily|weekly) +(\d+) taps? +\| (.*?)( \| (.*))?$/); if (!m) continue;
        const k = file + '|' + m[6], r = (o[k] = o[k] || { file, name: m[6], real: 0, broke: '' });
        r.real = Math.max(r.real, +m[5]); if (m[1] === 'FAIL' && !/real taps|needs \d+ taps/.test(m[8] || '')) r.broke = (m[8] || '').slice(0, 60);
      }
    }
  }
  const out = ['# Tap count review, 2026-12-21', '', 'Real pointer clicks per job, counted by the job runner (`tools/test/lib/taps.js`), run on GitHub at 390 and 1440 (820 and 1440 for Wide/Tall), look precision. "Real" is the highest count over the runs. Steps marked `setup` or `undo` are not counted. Limit: daily 2, weekly 3 (jobs marked `once` skip the weekly limit). "over?" is YES when real > declared or real > the limit; "click failed" means the job stopped early, so its real count is a lower bound.', ''];
  for (const [app, o] of Object.entries(byApp).sort()) {
    const jobs = {}; for (const r of Object.values(o)) { if (!jobs[r.file]) jobs[r.file] = JSON.parse(fs.readFileSync(J + r.file, 'utf8')); }
    const rows = Object.values(o).map((r) => { const j = jobs[r.file].find((x) => x.name === r.name) || {}; const lim = TP.limit(j), over = r.real > (Number.isFinite(j.taps) ? j.taps : Infinity) || r.real > lim; return { ...r, j, lim, over }; });
    const n = rows.filter((r) => r.over).length;
    out.push(`## ${app}`, '', `${rows.length} jobs, ${n} over, ${rows.filter((r) => r.broke).length} stopped early.`, '', '| job | file | freq | declared | real | over? |', '|---|---|---|---|---|---|');
    for (const r of rows.sort((a, b) => b.over - a.over)) out.push(`| ${r.name.replace(/\|/g, '/')} | ${r.file} | ${TP.freq(r.j)} | ${r.j.taps ?? '-'} | ${r.real} | ${r.over ? 'YES (max ' + r.lim + ')' : 'no'}${r.broke ? '; click failed' : ''} |`);
    out.push('');
  }
  console.log(out.join('\n'));
} else { console.log('usage: tapcount-all.js submit|plan|report <dirs>'); process.exit(2); }
