// Every app door opens its full app. Phone: Skin and Pledge their app screens, the others the filled widget. Laptop: each app's own laptop page (LAPTOP below),
// which must be drawn, on top, and use the full width beside the side nav.
// No stand-in text, no JS errors, the app open (not locked), no missing file. Phone and laptop. Also one deep link (#<app>-<page>) per app that has pages.
//   NODE_PATH=$(npm root -g) node tools/test/doors-open.js [--root dist]        exit code 1 on any failure
const srv = require('./srv'), path = require('path');
const i = process.argv.indexOf('--root'), root = i < 0 ? null : path.resolve(process.argv[i + 1]);
const shots = process.env.CI_SHOTS && !root ? process.env.CI_SHOTS : null;
const DOORS = [['training', 'training'], ['diet', 'diet'], ['todo', 'todo'], ['schedule', 'schedule'], ['grocery', 'grocery'], ['budget', 'budget'], ['skin', 'skin'], ['chores', 'chores'], ['pledge', 'pledge'], ['today', 'calendar'], ['today', 'clock'], ['today', 'water'], ['today', 'notes']];
const SCREEN = { skin: '.door-screen .scr, .door-screen .lp', pledge: '.door-screen .pc-shell', budget: '.door-screen .pa[data-app="budget"]', todo: '.td-lap.td-ph', notes: '.nt-lap.nt-ph' };   // phone (Budget: its page, CEO 2026-12-23; To-Do and Notes: their full pages, CEO 2026-12-24)
const LAPTOP = { training: '.door-screen .lp[data-app="training"]', diet: '.d-page[data-app="diet"]', todo: '.td-lap', schedule: '.door-screen .pa[data-app="schedule"]',
  grocery: '.g-lap', budget: '.door-screen .pa[data-app="budget"]', skin: '.door-screen .lp', chores: '.door-screen .lp[data-app="chores"]', pledge: '.door-screen .lp[data-app="pledge"]',
  calendar: '.door-screen.cl', clock: '.door-screen .lp[data-app="clock"]', water: '.door-screen .lp', notes: '.nt-lap' };
const DEEP = [['training', 'progress', '.tr-page'], ['diet', 'progress', '.d-page'], ['todo', 'board', '.t-page'], ['chores', 'history', '.c-page'], ['skin', 'shelf', '.door-screen :is(.d-ptab,.lp-tabs a)[aria-current][href="#skin-shelf"]'], ['pledge', 'recap', '.door-screen :is([data-app-tab="recap"],[data-lp="recap"])[aria-current]']];
(async () => {
  let bad = 0;
  const open = async (door, app, vp, viewport, hash) => {
    const page = (door === 'today' ? 'app/index.html' : `app/${door}/index.html`) + (hash ? `#${hash}` : door === 'today' ? `#${app}` : '');
    const missing = [], r = await srv({ ...(root ? { root } : {}), page, viewport, wait: 100 });
    r.p.on('response', (x) => { if (x.status() >= 400) missing.push(new URL(x.url()).pathname); });
    await r.p.reload(); await r.p.waitForTimeout(4500); return { ...r, missing };
  };
  const report = (name, note) => { console.log(`${note ? 'FAIL' : 'PASS'}  ${name}${note}`); if (note) bad++; };
  const tail = (r) => (r.errs.length ? ' JS errors: ' + r.errs.slice(0, 2).join(' | ') + ';' : '') + (r.missing.length ? ' missing files: ' + r.missing.slice(0, 3).join(' ') + ';' : '');
  for (const [door, app] of DOORS) for (const [vp, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1440, height: 900 }]]) {
    let r, note = '';
    try {
      r = await open(door, app, vp, viewport);
      const lap = vp === 'laptop', sel = lap ? LAPTOP[app] : SCREEN[app];
      const t = await r.p.evaluate(([a, sel, lap]) => { const w = document.querySelector(`.widget[data-type="${a}"]`), el = sel && document.querySelector(sel), side = lap && document.querySelector('.hn-side');
        const box = el && el.getBoundingClientRect(), top = box && box.width && document.elementFromPoint(box.left + box.width / 2, Math.min(box.top + 120, innerHeight - 1));
        return { text: document.body.innerText, widget: ((w || {}).innerText || '').length, state: ((w || {}).dataset || {}).state, page: ((el || {}).innerText || '').length, onTop: !!(top && el.contains(top)),
          over: document.documentElement.scrollWidth - window.innerWidth, width: box ? box.width / (window.innerWidth - (side ? side.getBoundingClientRect().width : 0)) : 0, locked: !!document.querySelector('.widget-locked,[data-locked]') }; }, [app, sel, lap]);
      if (/built in a later stage|placeholder|Sample row/i.test(t.text)) note += ' stand-in text;';
      if (sel) {
        if (!(t.page > 20)) note += ` ${lap ? 'laptop page' : 'app screen'} not drawn;`; else if (!t.onTop) note += ' page hidden behind something;';
        if (lap && !(t.width > 0.85)) note += ` not full width (${Math.round(t.width * 100)}%);`;
      } else if (!(t.widget > 20) || t.state !== 'ready') note += ` widget not filled (${t.state}, ${t.widget});`;
      if (t.over > 1) note += ' sideways scroll;';
      const nav = await r.p.evaluate((lap) => (lap ? document.querySelector('.hn-side .hn-row[aria-current]')?.dataset.app : document.querySelector('.hn-bar')?.dataset.app) || '', vp === 'laptop');
      if (nav !== app) note += ` navigation not on ${app} (${nav || 'none'});`;          // the approved nav: the open app is the selected row / takes the tab bar
      if (t.locked) note += ' locked;';
      note += tail(r);
      if (shots) await r.p.screenshot({ path: path.join(shots, `${app}-${viewport.width}.png`) });
    } catch (e) { note += ' ' + e.message.split('\n')[0]; }
    report(`${app} (${door}, ${vp})`, note); if (r) await r.b.close();
  }
  for (const [app, sub, sel] of DEEP) for (const [vp, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1440, height: 900 }]]) {
    let r, note = '';
    try { r = await open(app, app, vp, viewport, `${app}-${sub}`); if (!(await r.p.$(sel))) note += ' page did not open;'; note += tail(r); } catch (e) { note += ' ' + e.message.split('\n')[0]; }
    report(`deep link #${app}-${sub} (${vp})`, note); if (r) await r.b.close();
  }
  process.exit(bad ? 1 : 0);
})();
