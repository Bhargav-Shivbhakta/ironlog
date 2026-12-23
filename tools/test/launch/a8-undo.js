#!/usr/bin/env node
// LAUNCH A8 (Undo) for one app, on its widget (390, app/index.html?widgets=<app>:L) and its laptop page (1440, app/index.html#<app>)
// (Today: its own parts on app/index.html, the day's cards and the layout; the widgets are their apps'),
// signed in as myself with the sample data. Every control still on screen (and what each opens, two deep) is clicked once while the
// store's writes are counted:
//   1. a control that changes data shows a toast with Undo, or asks first (a confirm dialog); Undo then writes the change back;
//   2. a double tap (two clicks in one task) never makes two new records where one tap makes one;
//   3. two changes in the same millisecond (Date.now frozen, two different controls clicked in one task) both reach the store.
//   node tools/test/launch/a8-undo.js <app> [--widths 390,1440]        exit 1 on any FAIL
// Not covered: changes made by typing (fields saved on Enter or blur) and drag; the changes a control makes are counted as store writes only.
const srv = require('../srv');
const app = process.argv[2], arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const widths = arg('--widths', '390,1440').split(',').map(Number);
if (!app) { console.log('usage: a8-undo.js <app>'); process.exit(2); }
let bad = 0, warn = 0; const out = (ok, m, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m + (ok || d === undefined ? '' : ' | ' + JSON.stringify(d).slice(0, 300))); };
const SKIP = /^(open\||nav\||view\.back|sheet\.close|stack\.go|quick\.open|lay\.|person\.|search|hn\.|set\.|weather\.|banner\.|undo$|toast)/;
const ROOTS = (w) => (app === 'today' ? '.td-ah,.td-tools,.toolbar,.top-tools,.td-hero,.today,.day-card,.day-text,.tpage,.td-lap,.td-board,.sheet,.menu,.cm-menu' : w <= 700 ? `.widget[data-type="${app}"],.sheet,.cm-menu,.menu` : `.door-screen[data-app="${app}"],.lp[data-app="${app}"],.lpage[data-app="${app}"],.nt-lap,.g-lap,.g-page,.d-page,.d-pl,.t-page,.c-page,.tr-page,.pc-shell,.pa,.cl,.td-lap,.sheet,.menu,.cm-menu,.cl-pop`);
const SPY = () => { const s = window.__hub && window.__hub.store; if (!s || s.__a8) return !!s; s.__a8 = 1; window.__w = [];
  for (const k of ['create', 'update', 'softDelete', 'hardDelete', 'restore', 'increment', 'batch']) { const f = s[k].bind(s); s[k] = async (...a) => { const kind = k === 'batch' ? a[0].map((o) => o.kind || (o.ref && o.ref.kind)).join('+') : k === 'create' ? a[0] : a[0] && a[0].kind; const r = await f(...a); const id = k === 'create' ? (a[2] && a[2].id) || (typeof r === 'string' ? r : r && r.id) : a[0] && a[0].id; window.__w.push({ k, kind, id: id == null ? null : String(id), t: performance.now() }); return r; }; }
  return true; };
(async () => {
  for (const w of widths) {
    const page = app === 'today' ? 'app/index.html' : w <= 700 ? `app/index.html?widgets=${app}:L` : `app/index.html#${app}`, tag = ` (${app} ${w})`;
    const fresh = async () => { const x = await srv({ page, viewport: { width: w, height: 900 }, touch: w <= 700, wait: 2500 });
      if (w <= 700 && app !== 'today') { await x.p.waitForSelector(`.widget[data-type="${app}"]`, { state: 'attached', timeout: 30000 }).catch(() => {}); await x.p.evaluate((a) => document.querySelector(`.widget[data-type="${a}"]`)?.scrollIntoView(), app); }
      await x.p.waitForTimeout(3000); await x.p.evaluate(SPY); return x; };
    const live = (p) => p.evaluate(([r, td]) => [...new Set([...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).filter((e) => e.getClientRects().length && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !e.closest('.toast') && !(td && e.closest('.widget'))).map((e) => e.dataset.act))], [ROOTS(w), app === 'today']);      // Today: its own parts (day cards, layout); the widgets are their apps'
    const tap = (p, act, n = 1) => p.evaluate(([r, a, n]) => { const el = [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).find((x) => x.dataset.act === a && x.getClientRects().length); if (!el) return false; for (let i = 0; i < n; i++) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; }, [ROOTS(w), act, n]);
    const uiCount = (p) => p.evaluate(() => [...document.querySelectorAll('.sheet,.menu,.cm-menu,.cl-pop,[role=menu]')].filter((e) => e.getClientRects().length).length);
    // the automations engine starting (proposals, rules, run log) writes on its own: not a change the person made
    const writes = (p) => p.evaluate(() => (window.__w || []).splice(0).filter((x) => !/^(automations|proposals|automationRuns)$/.test(x.kind)));
    const after = (p) => p.evaluate(() => { const t = [...document.querySelectorAll('.toast')].filter((e) => e.getClientRects().length).pop(); const u = t && [...t.querySelectorAll('button,[data-act]')].find((b) => /undo/i.test(b.textContent + ' ' + (b.dataset.act || ''))); const dlg = [...document.querySelectorAll('[role=alertdialog],dialog[open],.dialog,.confirm')].some((e) => e.getClientRects().length); return { toast: !!t, undo: !!u, dlg, text: t ? t.innerText.replace(/\s+/g, ' ').slice(0, 60) : '' }; });
    const { b, p, errs } = await fresh();
    if (!(await p.evaluate(() => !!(window.__hub && window.__hub.store)))) { out(false, 'the store can be watched' + tag); await b.close(); continue; }
    await writes(p);
    // 1. every control, two deep
    const tried = new Set(), writers = [], noUndo = [], undoFail = [], openers = [], quiet = [];
    for (let n = 0; n < 90; n++) {
      const next = (await live(p)).find((a) => !tried.has(a) && !SKIP.test(a));
      if (!next) { if (await p.locator('.sheet').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.locator('.sheet').count()) break; continue; } break; }
      tried.add(next); await writes(p); const ui0 = await uiCount(p);
      if (!(await tap(p, next))) continue;
      await p.waitForTimeout(700);
      const ws = await writes(p), a = await after(p);
      if (a.dlg) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); continue; }      // asks first: a confirm is enough
      if (!ws.length) continue;
      if (!a.toast && (await uiCount(p)) > ui0) { openers.push(`${next} → ${[...new Set(ws.map((x) => x.k + ' ' + x.kind))].join(', ')}`); continue; }   // it opened a sheet or menu: the writes are its engine starting, not a change the person made
      if (!a.toast && ws.every((x) => x.kind === 'settings')) { quiet.push(next); continue; }      // only the app's own remembered choices (last list, view): not the person's data
      writers.push(next);
      if (!a.undo) { noUndo.push(`${next} → ${[...new Set(ws.map((x) => x.k + ' ' + x.kind))].join(', ')}${a.toast ? ' (toast "' + a.text + '" has no Undo)' : ' (no toast)'}`); continue; }
      await p.evaluate(() => { const t = [...document.querySelectorAll('.toast')].pop(); const u = [...t.querySelectorAll('button,[data-act]')].find((x) => /undo/i.test(x.textContent + ' ' + (x.dataset.act || ''))); u.click(); });
      await p.waitForTimeout(800); const back = await writes(p); if (!back.length) undoFail.push(next);
      if (app !== 'today' && !p.url().includes(w <= 700 ? 'widgets=' : '#' + app)) { await p.goBack().catch(() => {}); await p.waitForTimeout(800); }
    }
    out(!noUndo.length, `every change shows Undo or asks first: ${writers.length} of ${tried.size} controls change data${tag}`, noUndo.slice(0, 8));
    if (process.env.A8_V) console.log("  tried: " + [...tried].join(" ") + "\n  writers: " + writers.join(" "));
    out(!undoFail.length, `Undo writes the change back${tag}`, undoFail.slice(0, 8));
    if (quiet.length) { warn++; console.log(`WARN saves only a remembered choice (settings), no toast${tag}: ${quiet.slice(0, 6).join(' ')}`); }
    if (openers.length) { warn++; console.log(`WARN writes when a sheet or menu opens (not a change the person made; check they are setup only)${tag}: ${openers.slice(0, 6).join(' | ')}`); }
    out(!errs.length, 'no JS errors' + tag, errs.slice(0, 2));
    await b.close();
    // 2 and 3, on a fresh page each: a double tap, and two changes in the same millisecond
    const dbl = [], lost = [];
    const cands = writers.filter((a) => !/del|remove|clear|reset|bin|archive/i.test(a)).slice(0, 6);
    for (const a of cands) {
      const x = await fresh(); await writes(x.p);
      if (await tap(x.p, a, 2)) { await x.p.waitForTimeout(900); const ws = await writes(x.p); const creates = ws.filter((q) => q.k === 'create' || q.k === 'increment');
        const byKind = {}, ids = {}; for (const q of creates) { const key = q.k === 'increment' ? q.kind + '#' + q.id + '#' + Math.random() : q.kind + '#' + (q.id || Math.random()); if (ids[key]) continue; ids[key] = 1; byKind[q.kind] = (byKind[q.kind] || 0) + 1; }      // the same id written twice is one record (a fixed settings doc)
        const twice = Object.entries(byKind).filter(([, n]) => n > 1); if (twice.length) dbl.push(`${a}: ${twice.map(([k, n]) => n + ' × ' + k).join(', ')}`); }
      await x.b.close();
    }
    out(!dbl.length, `a double tap makes one new record, not two (${cands.length} controls tried)${tag}`, dbl);
    // two of the same kind of control on the first screen (two ticks, two adds): the likeliest pair to land in one millisecond
    let pair = [];
    { const x = await fresh(); const base = await live(x.p); await x.b.close();
      for (const wa of writers) { const pre = wa.split('|')[0] + '|'; const same = base.filter((q) => q.startsWith(pre)); if (same.length >= 2) { pair = same.slice(0, 2); break; } }
      if (!pair.length) pair = base.filter((q) => cands.includes(q)).slice(0, 2); }
    if (pair.length >= 2) {
      const solo = [];
      for (const a of pair) { const x = await fresh(); await writes(x.p); await tap(x.p, a); await x.p.waitForTimeout(900); solo.push(new Set((await writes(x.p)).map((q) => q.k + ' ' + q.kind))); await x.b.close(); }
      const x = await fresh(); await writes(x.p);
      const both = await x.p.evaluate(([r, a1, a2]) => { const R = Date.now, t = R(); Date.now = () => t; const find = (a) => [...document.querySelectorAll(r)].flatMap((y) => [...y.querySelectorAll('[data-act]')]).find((y) => y.dataset.act === a && y.getClientRects().length);
        const e1 = find(a1), e2 = find(a2); if (!e1 || !e2) return false; e1.dispatchEvent(new MouseEvent('click', { bubbles: true })); e2.dispatchEvent(new MouseEvent('click', { bubbles: true })); setTimeout(() => { Date.now = R; }, 50); return true; }, [ROOTS(w), pair[0], pair[1]]);
      await x.p.waitForTimeout(1200); const ws = await writes(x.p);
      const got = new Set(ws.map((q) => q.k + ' ' + q.kind)), miss = [...solo[0], ...solo[1]].filter((q) => !got.has(q));
      if (both) out(!miss.length, `two changes in the same millisecond both reach the store (${pair[0]} + ${pair[1]})${tag}`, { missing: miss });
      else { console.log(`WARN same millisecond: the two controls are not on one screen together${tag}`); warn++; }
      await x.b.close();
    } else { console.log(`WARN same millisecond: no two controls that change data on the first screen${tag}`); warn++; }
  }
  console.log(bad ? `${bad} FAILED` : `ALL PASS${warn ? ` (${warn} warnings)` : ''}`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
