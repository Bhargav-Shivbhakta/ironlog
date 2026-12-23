#!/usr/bin/env node
// Switch person onto a partner who only lets me look (?partneredit=0): no app offers add, edit, tick or delete. Each app is opened on the laptop's Today, then everything
// still clickable on it (and in what that opens) is clicked while every write to the data store is counted: there must be none. With edit, the same page has live controls.
// Grocery and Chores are the household's: they are checked a third time on my own day ("own": I joined a household and was not given edit). The Sharing sheet is checked at the end.
//   node tools/test/view-only.js [app ...] [lap | lap:app,app] [today]       (lap: the laptop pages, #<app> at 1440; today: Today's own parts on the partner's day)
const srv = require('./srv');
let bad = 0; const check = (ok, what, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (ok || !d ? '' : ' | ' + JSON.stringify(d))); };
const APPS = ['todo', 'notes', 'calendar', 'diet', 'training', 'water', 'skin', 'pledge', 'chores', 'schedule', 'budget', 'grocery', 'clock'];
const WANT = process.argv.slice(2);
const HOUSE = ['grocery', 'chores'];
// apps whose own screen mixes my records with the household's (tasks, events, money, foods, lists): also checked on my own day
const MIXED = ['todo', 'notes', 'calendar', 'diet', 'budget'];
const ROOTS = '.widget,.sheet,.cm-menu,.menu,.c-page,.d-page,.g-lap,.g-page,.t-page,.tr-page,.lp';

async function open(app, level) {
  const { b, p, errs } = await srv({ page: `app/index.html?widgets=${app}:L` + (level !== 'edit' ? '&partneredit=0' : ''), viewport: { width: 1440, height: 900 }, wait: 1500 });
  await p.evaluate((own) => { localStorage.setItem('hub.switchPerson', own ? '0' : '1'); if (own) localStorage.removeItem('hub.viewAs'); else localStorage.setItem('hub.viewAs', 'sam'); }, level === 'own');
  await p.reload();
  // on my own day the widget can sit below the hero and cards: scroll it in, widgets fill when they come near
  await p.waitForSelector(`.widget[data-type="${app}"]`, { state: 'attached', timeout: 30000 }); await p.waitForTimeout(1500);
  await p.evaluate((a) => document.querySelector(`.widget[data-type="${a}"]`).scrollIntoView(), app);
  await p.waitForSelector(`.widget[data-type="${app}"][data-state="ready"],.widget[data-type="${app}"][data-state="empty"]`, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(3000);
  return { b, p, errs };
}
// a write counts when the store took it (a refused one changes nothing)
const spy = (p) => p.evaluate(() => { const s = window.__hub && window.__hub.store; if (!s) return false; window.__writes = []; window.__refused = []; for (const k of ['create', 'update', 'softDelete', 'hardDelete', 'restore', 'increment', 'batch']) { const f = s[k]; s[k] = async (...a) => { const x = k === 'batch' ? a[0].map((o) => o.kind || (o.ref && o.ref.kind)).join('+') : k === 'create' ? a[0] : a[0] && a[0].kind; let r; try { r = await f(...a); } catch (e) { if (/View only/.test(e.message)) window.__refused.push(k + ' ' + x); throw e; } window.__writes.push(k + ' ' + x); return r; }; } return true; });
// the live controls on the app's widget, sheets, menus and pages
const controls = (p) => p.evaluate((roots) => { const seen = new Set(); document.querySelectorAll(roots).forEach((r) => { if (r.matches('.widget') && r.dataset.type !== r.ownerDocument.body.dataset.want) return; r.querySelectorAll('[data-act],input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]),form').forEach((x) => seen.add(x.dataset.act || (x.tagName + ' ' + (x.dataset.in || x.dataset.chg || x.dataset.form || '')))); }); return [...seen]; }, ROOTS);

(async () => {
  for (const app of WANT.length ? WANT.filter((a) => a !== 'sharing' && a !== 'today' && !a.startsWith('lap')) : APPS) {
    for (const level of HOUSE.includes(app) || MIXED.includes(app) ? ['view', 'own', 'edit'] : ['view', 'edit']) {
      const { b, p, errs } = await open(app, level), tag = ` (${app}, ${level})`;
      await p.evaluate((a) => { document.body.dataset.want = a; }, app);
      const state = await p.evaluate((a) => { const w = document.querySelector(`.widget[data-type="${a}"]`); return w && { state: w.dataset.state, note: !!w.querySelector('[data-view-only]'), bar: !!document.querySelector('.view-bar'), layout: !!document.querySelector('[data-act="lay.edit"]') }; }, app);
      check(state && state.bar === (level !== 'own') && (state.state === 'ready' || state.state === 'empty'), 'the widget is drawn' + tag, state);
      if (level === 'edit') {
        const c = await controls(p); check(c.length > 1 && state && (!state.note || app === 'pledge' || app === 'clock'), 'with edit the controls stay' + tag, c.slice(0, 8));
        if (app === 'todo') { await spy(p); await p.locator('.widget[data-type="todo"] [data-act^="td.tick"]').first().click(); await p.waitForTimeout(800); check((await p.evaluate(() => window.__writes.length)) > 0, 'the counter does see a write' + tag); }
        await b.close(); continue; }
      if (level === 'view') check(state && !state.layout, 'no Today edit mode' + tag);
      if (state && state.state === 'ready' && !(level === 'own' && MIXED.includes(app))) check(state.note, 'says it is view only' + tag, state);
      check(await spy(p), 'the store can be watched' + tag);
      // click every control still offered, and what each of them opens (two deep)
      const tried = new Set(), writes = [];
      for (let n = 0; n < 60; n++) {
        const next = (await controls(p)).find((c) => !tried.has(c) && !/^(open\||nav\||view\.back|sheet\.close|INPUT|TEXTAREA|FORM|stack\.go|quick\.open|lay\.)/.test(c)); 
        if (!next) { const open = await p.locator('.sheet').count(); if (!open) break; await p.keyboard.press('Escape'); await p.waitForTimeout(500); continue; }
        tried.add(next);
        await p.evaluate(([roots, act]) => { const el = [...document.querySelectorAll(roots)].flatMap((r) => [...r.querySelectorAll('[data-act]')]).find((x) => x.dataset.act === act); el && (el.click ? el.click() : el.dispatchEvent(new MouseEvent('click', { bubbles: true }))); }, [ROOTS, next]);        // an SVG part has no click()
        await p.waitForTimeout(350);
      }
      // on my own day my own records are mine to change: only the household's lists count
      const w = (await p.evaluate(() => window.__writes || [])).filter((x) => level !== 'own' || /shopLines|shopWeeks|products|pantry|chores|choreLog/.test(x));
      writes.push(...w);
      check(!writes.length, `nothing written after ${tried.size} taps` + tag, [...new Set(writes)].slice(0, 6));
      const fields = await p.evaluate(([roots, a]) => [...document.querySelectorAll(roots)].filter((r) => !r.matches('.widget') || r.dataset.type === a).flatMap((r) => [...r.querySelectorAll('input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]):not([disabled])')]).length, [ROOTS, app]);
      if (!(level === 'own' && MIXED.includes(app))) check(!fields, 'no field left to type a change into' + tag, fields);
      const refused = await p.evaluate(() => window.__refused || []); check(!refused.length, 'nothing offered that the store has to refuse' + tag, [...new Set(refused)].slice(0, 6));
      check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
      await b.close();
    }
  }
  // my own day, joined without edit: the shared task is on the To-Do page with no tick, mine keep theirs
  if (!WANT.length || WANT.includes('todo')) {
    const { b, p, errs } = await srv({ page: 'app/index.html?partneredit=0#todo', viewport: { width: 1440, height: 900 }, wait: 1500 });
    await p.reload(); await p.waitForSelector('[data-tid="dev-hh-task"]', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2000);
    const t = await p.evaluate(() => ({ shown: /Call the plumber/.test(document.body.innerText), theirs: document.querySelectorAll('[data-act="td.tick|dev-hh-task"]').length, mine: document.querySelectorAll('[data-act^="td.tick|"]').length, given: document.querySelectorAll('[data-act="td.tick|dev-hh-mine"]').length }));
    check(t.shown && !t.theirs && t.mine > 0, 'the shared task is shown with no tick; mine keep theirs (todo page, own)', t); check(!errs.length, 'no JS errors (todo page, own)', errs.slice(0, 3));
    check(t.given > 0, 'a shared task given to me keeps its tick (todo page, own)', t);
    if (t.given) { await spy(p); await p.locator('[data-act="td.tick|dev-hh-mine"]:visible').first().click(); await p.waitForTimeout(1200); const w = await p.evaluate(() => [window.__writes, window.__refused]); check(w[0].some((x) => /tasks/.test(x)) && !w[1].some((x) => /tasks/.test(x)), 'and ticking it is saved (todo page, own)', w); }
    await b.close();
  }
  // Laptop pages (1440, the app's own door #<app>): the same rule as the widgets. `node tools/test/view-only.js lap` checks every app's page,
  // `lap:calendar,todo` some of them. Looking at the partner without edit: everything still offered is clicked (two deep) and nothing may be written,
  // refused or left open to typing; with edit the page keeps live controls. (Method of features/calendar/check/lap-view-only.js.)
  const lapWant = WANT.find((a) => a.startsWith('lap'));
  if (!WANT.length || lapWant) for (const app of lapWant && lapWant.includes(':') ? lapWant.split(':')[1].split(',') : APPS) {
    const PAGE = `.door-screen[data-app="${app}"],.lp[data-app="${app}"],.lpage[data-app="${app}"],.nt-lap,.g-lap,.g-page,.d-page,.d-pl,.t-page,.c-page,.tr-page,.pc-shell,.pa,.cl`, LROOTS = PAGE + ',.sheet,.menu,.cm-menu,.cl-pop';   // the page, wherever the app mounts it
    const live = (p) => p.evaluate((r) => [...new Set([...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).filter((e) => e.getClientRects().length).map((e) => e.dataset.act))], LROOTS);
    for (const level of ['view', 'edit']) {
      const tag = ` (${app} laptop page, ${level})`;
      const { b, p, errs } = await srv({ page: 'app/index.html' + (level === 'view' ? '?partneredit=0' : '') + '#' + app, viewport: { width: 1440, height: 900 }, wait: 1500 });
      await p.evaluate(() => { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); }); await p.reload();
      const drawn = await p.waitForFunction((r) => [...document.querySelectorAll(r)].some((x) => x.getClientRects().length && x.innerText.trim().length > 20), PAGE, { timeout: 30000 }).then(() => true, () => false);   // a view-only page may have no control left await p.waitForTimeout(3000);
      check(drawn, 'the page is drawn' + tag);
      if (!drawn) { await b.close(); continue; }
      if (level === 'edit') { if (app !== 'pledge') check((await live(p)).length > 1, 'with edit the controls stay' + tag); /* Pledge offers nothing on anyone else's day, edit or not */ check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3)); await b.close(); continue; }
      check(await spy(p), 'the store can be watched' + tag);
      const tried = new Set();
      for (let n = 0; n < 80; n++) {
        const next = (await live(p)).find((a) => !tried.has(a) && !/^(open\||nav\||view\.back|sheet\.close|stack\.go|quick\.open|lay\.|person\.|search)/.test(a));
        if (!next) { if (await p.locator('.sheet').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.locator('.sheet').count()) break; continue; } break; }
        tried.add(next);
        await p.evaluate(([r, a]) => { const el = [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).find((x) => x.dataset.act === a); el && el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, [LROOTS, next]);
        await p.waitForTimeout(350);
        if (!p.url().includes('#' + app)) { await p.goBack().catch(() => {}); await p.waitForTimeout(800); }        // a control that left the page: back to it
      }
      const w = await p.evaluate(() => [window.__writes || [], window.__refused || []]);
      check(!w[0].length, `nothing written after ${tried.size} taps` + tag, [...new Set(w[0])].slice(0, 6));
      check(!w[1].length, 'nothing offered that the store has to refuse' + tag, [...new Set(w[1])].slice(0, 6));
      const fields = await p.evaluate((r) => [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]):not([disabled])')]).filter((e) => e.getClientRects().length && !/q|search/.test(e.dataset.in || '')).map((e) => e.outerHTML.slice(0, 80)), LROOTS);
      check(!fields.length, 'no field left to type a change into' + tag, fields.slice(0, 4));
      check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
      await b.close();
    }
  }
  // Today on the partner's day without edit (LAUNCH A9 for Today, 2026-12-23): Today has no data of its own, but its hero, the day's cards
  // (pick, needs you, review), the banner and Edit mode must offer nothing that changes the partner's day. Phone (every page) and laptop board.
  if (!WANT.length || WANT.includes('today')) for (const [w, h] of [[390, 844], [1440, 900]]) {
    const tag = ` (today ${w}, view)`, TROOTS = '.td-ah,.td-tools,.toolbar,.top-tools,.td-hero,.today,.day-card,.day-text,.tpage,.td-lap,.td-board,.ban,.banner,.sheet,.menu,.cm-menu';
    const { b, p, errs } = await srv({ page: 'app/index.html?partneredit=0', viewport: { width: w, height: h }, touch: w <= 700, wait: 1500 });
    await p.evaluate(() => { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); }); await p.reload(); await p.waitForTimeout(5000);
    check(await p.evaluate(() => !!document.querySelector('.view-bar')), 'the view bar says whose day it is' + tag);
    check(!(await p.locator('[data-act="lay.edit"]:visible, [data-act="lay.add"]:visible, [data-act="lay.addpage"]:visible').count()), 'no Edit Today, no Add a widget or page' + tag);
    check(await spy(p), 'the store can be watched' + tag);
    const own = (p) => p.evaluate((r) => [...new Set([...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]'), x.matches('[data-act]') ? x : null]).filter((e) => e && e.getClientRects().length && !e.closest('.widget')).map((e) => e.dataset.act))], TROOTS);      // the widgets are their apps', checked per app above
    const tried = new Set(); const pages = w <= 700 ? await p.evaluate(() => document.querySelectorAll('.tpage').length || 1) : 1;
    for (let pg = 0; pg < pages; pg++) {
      if (w <= 700) { await p.evaluate((i) => { const c = document.querySelector('.tpage')?.parentElement; if (c) c.scrollLeft = i * c.clientWidth; }, pg); await p.waitForTimeout(700); }
      for (let n = 0; n < 60; n++) {
        const next = (await own(p)).find((a) => !tried.has(a) && !/^(open\||nav\||view\.back|sheet\.close|stack\.go|quick\.open|person\.|search|hn\.|weather\.)/.test(a));
        if (!next) { if (await p.locator('.sheet').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.locator('.sheet').count()) break; continue; } break; }
        tried.add(next);
        await p.evaluate(([r, a]) => { const el = [...document.querySelectorAll(r)].flatMap((x) => [x, ...x.querySelectorAll('[data-act]')]).find((x) => x.dataset && x.dataset.act === a && x.getClientRects().length); el && el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, [TROOTS, next]);
        await p.waitForTimeout(400);
        if (!/index\.html/.test(p.url()) || /#(?!$)/.test(new URL(p.url()).hash.replace('#today', ''))) { await p.goBack().catch(() => {}); await p.waitForTimeout(900); }
      }
    }
    const wr = await p.evaluate(() => [window.__writes || [], window.__refused || []]);
    check(!wr[0].length, `nothing written after ${tried.size} taps on Today's own parts` + tag, [...new Set(wr[0])].slice(0, 6));
    check(!wr[1].length, 'nothing offered that the store has to refuse' + tag, [...new Set(wr[1])].slice(0, 6));
    const fields = await p.evaluate((r) => [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]):not([disabled])')]).filter((e) => e.getClientRects().length && !e.closest('.widget-body')).map((e) => e.outerHTML.slice(0, 80)), TROOTS);
    check(!fields.length, 'no field left to type a change into' + tag, fields.slice(0, 4));
    check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
    await b.close();
  }
  if (!WANT.length || WANT.includes('sharing')) for (const [w, h] of [[390, 844], [1440, 900]]) {
    const { b, p, errs } = await srv({ page: 'app/index.html#settings', viewport: { width: w, height: h }, wait: 2500 }), tag = ` (sharing, ${w})`;
    const levels = () => p.evaluate(async () => { const s = window.__hub.store, d = await s.query('shares', [], { owner: s.me ? s.me() : 'alex' }); return Object.fromEntries(d.map((x) => [x.kind || x.id, x.level])); });
    await p.click('[data-act="set.sharing"]'); await p.waitForSelector('[data-act="s.all|edit"]', { timeout: 15000 }).catch(() => {});
    check(await p.locator('[data-act="s.all|view"][aria-checked="true"]').count() === 1, 'view only is the default' + tag);
    await p.click('[data-act="s.all|edit"]'); await p.waitForTimeout(800); let l = await levels();
    check(l.grocery === 'edit' && l.chores === 'edit' && l.tasks === 'edit', 'full edit for all apps is saved at once' + tag, l);
    await p.click('.toast button'); await p.waitForTimeout(800); l = await levels();
    check(l.grocery === 'view' && l.tasks === 'view' && await p.locator('[data-act="s.all|view"][aria-checked="true"]').count() === 1, 'Undo puts it back' + tag, l);
    await p.click('[data-act="s.each"]'); await p.waitForTimeout(500); await p.click('[data-act="s.app|grocery|edit"]'); await p.waitForTimeout(800); l = await levels();
    check(l.grocery === 'edit' && l.chores === 'view' && l.tasks === 'view', 'one app set on its own' + tag, l);
    await p.click('[data-act="s.all|edit"]'); await p.waitForTimeout(500); await p.click('[data-act="s.all|view"]'); await p.waitForTimeout(800); l = await levels();
    check(l.grocery === 'edit' && l.tasks === 'view', 'the override stays when the level for all changes' + tag, l);
    const fit = await p.evaluate(() => { const s = document.querySelector('.sheet'); return [...s.querySelectorAll('.seg button')].filter((x) => x.scrollWidth > x.clientWidth + 1).length; });
    check(!fit, 'no clipped label' + tag, fit);
    await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/sharing-${w}.png` });
    check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
