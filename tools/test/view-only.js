#!/usr/bin/env node
// Switch person onto a partner who only lets me look (?partneredit=0): no app offers add, edit, tick or delete. Each app is opened on the laptop's Today, then everything
// still clickable on it (and in what that opens) is clicked while every write to the data store is counted: there must be none. With edit, the same page has live controls.
//   node tools/test/view-only.js [app ...]
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || !d ? '' : ' | ' + JSON.stringify(d))); };
const APPS = ['todo', 'notes', 'calendar', 'diet', 'training', 'water', 'skin', 'pledge', 'chores', 'schedule', 'budget', 'grocery', 'clock'];
const WANT = process.argv.slice(2);
// household records the grocery list itself writes
const LIST_KINDS = /^(shopLines|products|pantry)$/;
const ROOTS = '.widget,.sheet,.cm-menu,.menu,.c-page,.d-page,.g-lap,.g-page,.t-page,.tr-page';

async function open(app, level) {
  const { b, p, errs } = await srv({ page: `app/index.html?widgets=${app}:L` + (level === 'view' ? '&partneredit=0' : ''), viewport: { width: 1440, height: 900 }, wait: 1500 });
  await p.evaluate(() => { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); });
  await p.reload(); await p.waitForSelector(`.widget[data-type="${app}"][data-state="ready"],.widget[data-type="${app}"][data-state="empty"]`, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(3000);
  return { b, p, errs };
}
const spy = (p) => p.evaluate(() => { const s = window.__hub && window.__hub.store; if (!s) return false; window.__writes = []; for (const k of ['create', 'update', 'softDelete', 'hardDelete', 'restore', 'increment', 'batch']) { const f = s[k]; s[k] = (...a) => { const x = k === 'batch' ? a[0].map((o) => o.kind || (o.ref && o.ref.kind)).join('+') : k === 'create' ? a[0] : a[0] && a[0].kind; window.__writes.push(k + ' ' + x); return f(...a); }; } return true; });
// the live controls on the app's widget, sheets, menus and pages
const controls = (p) => p.evaluate((roots) => { const seen = new Set(); document.querySelectorAll(roots).forEach((r) => { if (r.matches('.widget') && r.dataset.type !== r.ownerDocument.body.dataset.want) return; r.querySelectorAll('[data-act],input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]),form').forEach((x) => seen.add(x.dataset.act || (x.tagName + ' ' + (x.dataset.in || x.dataset.chg || x.dataset.form || '')))); }); return [...seen]; }, ROOTS);

(async () => {
  for (const app of WANT.length ? WANT : APPS) {
    for (const level of ['view', 'edit']) {
      const { b, p, errs } = await open(app, level), tag = ` (${app}, ${level})`;
      await p.evaluate((a) => { document.body.dataset.want = a; }, app);
      const state = await p.evaluate((a) => { const w = document.querySelector(`.widget[data-type="${a}"]`); return w && { state: w.dataset.state, note: !!w.querySelector('[data-view-only]'), bar: !!document.querySelector('.view-bar'), layout: !!document.querySelector('[data-act="lay.edit"]') }; }, app);
      check(state && state.bar && (state.state === 'ready' || state.state === 'empty'), 'their widget is drawn' + tag, state);
      if (level === 'edit') {
        const c = await controls(p); check(c.length > 1 && state && !state.note, 'with edit the controls stay' + tag, c.slice(0, 8));
        if (app === 'todo') { await spy(p); await p.locator('.widget[data-type="todo"] [data-act^="td.tick"]').first().click(); await p.waitForTimeout(800); check((await p.evaluate(() => window.__writes.length)) > 0, 'the counter does see a write' + tag); }
        await b.close(); continue; }
      check(state && !state.layout, 'no Today edit mode' + tag);
      if (state && state.state === 'ready') check(state.note, 'says it is view only' + tag, state);
      check(await spy(p), 'the store can be watched' + tag);
      // click every control still offered, and what each of them opens (two deep)
      const tried = new Set(), writes = [];
      for (let n = 0; n < 60; n++) {
        const next = (await controls(p)).find((c) => !tried.has(c) && !/^(open\||nav\||view\.back|sheet\.close|INPUT|TEXTAREA|FORM|stack\.go|quick\.open|lay\.)/.test(c)); 
        if (!next) { const open = await p.locator('.sheet').count(); if (!open) break; await p.keyboard.press('Escape'); await p.waitForTimeout(500); continue; }
        tried.add(next);
        await p.evaluate(([roots, act]) => { const el = [...document.querySelectorAll(roots)].flatMap((r) => [...r.querySelectorAll('[data-act]')]).find((x) => x.dataset.act === act); el && el.click(); }, [ROOTS, next]);
        await p.waitForTimeout(350);
      }
      const w = (await p.evaluate(() => window.__writes || [])).filter((x) => !(app === 'grocery' && LIST_KINDS.test(x.split(' ')[1])));
      writes.push(...w);
      check(!writes.length, `nothing written after ${tried.size} taps` + tag, [...new Set(writes)].slice(0, 6));
      const fields = await p.evaluate((roots) => [...document.querySelectorAll(roots)].flatMap((r) => [...r.querySelectorAll('input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]):not([disabled])')]).length, ROOTS);
      if (app !== 'grocery') check(!fields, 'no field left to type a change into' + tag, fields);
      check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
      await b.close();
    }
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
