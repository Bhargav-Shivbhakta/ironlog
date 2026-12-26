#!/usr/bin/env node
// First-time-user blockers and mediums from the final launch check (2026-12-26), on the real doors with an empty account (?seed=0, Firebase stubbed):
//   Training: setup builds a first workout; with none, the phone page offers Add exercise and Swap today (as the laptop does)
//   Budget: the first open has the default categories to pick, with an Undo toast
//   Diet: a food with no match offers "Add it yourself" (Wren off), which saves and logs it
//   Setup pages (Training, Water, Grocery, Budget, Chores): the nav marks the app in its own colour, not Profile
//   Skin laptop: one "Skin" title and one settings control
// Run under the browser lock: bash tools/ci/lock.sh node tools/test/first-run.js        exit 1 on any FAIL
const srv = require('./srv');
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const open = (page, w = 390) => srv({ page: page.includes('?') ? page : page.replace(/(#.*)?$/, (h) => '?seed=0' + (h || '')), viewport: { width: w, height: w <= 700 ? 844 : 900 }, touch: w <= 700, wait: 3500, init: () => { window.__fsData = {}; } });
const click = async (p, re) => { const l = p.locator('button:visible, a:visible, [role=button]:visible').filter({ hasText: re }); if (!(await l.count())) return false; await l.first().click(); await p.waitForTimeout(700); return true; };
const text = (p) => p.evaluate(() => document.body.innerText);
(async () => {
  // the page that is open redraws with the starter (verifier 2026-12-26: the laptop page stayed on "No workout planned today"), and the setup's Undo is offered
  const toastOf = (p) => p.evaluate(() => [...document.querySelectorAll('[role=status],.toast')].map((e) => e.innerText).join('|'));
  const setupShown = async (p) => { await p.locator('.sv-setup button:visible, .sv-setup a:visible').first().waitFor({ timeout: 10000 }).catch(() => {}); };      // a cold first open can take longer than the wait
  for (const w of [390, 1440]) { const r = await open('app/training/index.html', w); await setupShown(r.p);
    await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Done\s*$/); await r.p.waitForTimeout(1500);
    const t = await text(r.p); say(/Set 1|Log set 1/i.test(t) && !/No exercises left today|No workout planned today/.test(t), `Training at ${w}: after setup the open page has a workout to log today`);
    const tt = await toastOf(r.p); say(/starter/i.test(tt) && /Undo/.test(tt), `Training at ${w}: the starter comes with an Undo toast (${tt.replace(/\s+/g, ' ').slice(0, 80)})`);
    await r.p.locator('.toast button, [role=status] button').filter({ hasText: /^\s*Undo\s*$/ }).first().click().catch(() => {}); await r.p.waitForTimeout(1500);
    const u = await text(r.p); say(/No workout planned today/.test(u) && !/No exercises left today/.test(u), `Training at ${w}: Undo takes the starter away, and the page says so`);
    say(!r.errs.length, `Training at ${w}: no JS errors ` + r.errs.slice(0, 2).join(' | ')); await r.b.close(); }
  for (const w of [390, 1440]) { const r = await open('app/training/index.html', w); await setupShown(r.p);
    await click(r.p, /^\s*Skip\s*$/); await click(r.p, /^\s*Done\s*$/); await r.p.waitForTimeout(1500);
    const t = await text(r.p); say(/No workout planned today/.test(t) && !/No exercises left today/.test(t) && !/Up next/.test(t) && /Add exercise/.test(t) && /Swap today/.test(t), `Training at ${w} (no workout): says none is planned, no empty Up next; Add exercise and Swap today are offered`);
    await click(r.p, /^\s*Add exercise\s*$/); await r.p.waitForTimeout(800); say(await r.p.locator('.sheet:visible').count() > 0, `Training at ${w}: Add exercise opens its sheet`); await r.b.close(); }
  { const r = await open('app/budget/index.html');
    await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Done\s*$/);
    let toast = ''; for (let i = 0; i < 40 && !/starter categories/.test(toast); i++) { await r.p.waitForTimeout(250); toast = await r.p.evaluate(() => [...document.querySelectorAll('[role=status],.toast')].map((e) => e.innerText).join('|')); }   // the seed starts with the other late work (4 s)
    say(/Added 16 starter categories/.test(toast) && /Undo/.test(toast), 'Budget: the first open adds the default categories, with Undo');
    await click(r.p, /^\s*Add expense\s*$/); let s = ''; for (let i = 0; i < 12 && !/Groceries/.test(s); i++) { await r.p.waitForTimeout(250); s = await r.p.evaluate(() => [...document.querySelectorAll('.sheet')].map((e) => e.innerText).join('\n')); } say(/Category[\s\S]*Groceries[\s\S]*Dining out/.test(s), 'Budget: Add spending has categories to pick'); await r.b.close(); }
  // after the starter's Undo, Add spending is no dead end: it offers Add a category, and comes back to the spending with it (verifier 2026-12-26)
  { const r = await open('app/budget/index.html'); await setupShown(r.p); await click(r.p, /^\s*Skip\s*$/); await click(r.p, /^\s*Done\s*$/);
    let toast = ''; for (let i = 0; i < 40 && !/starter categories/.test(toast); i++) { await r.p.waitForTimeout(250); toast = await toastOf(r.p); }
    await r.p.locator('.toast button, [role=status] button').filter({ hasText: /^\s*Undo\s*$/ }).first().click().catch(() => {}); await r.p.waitForTimeout(1500);
    await click(r.p, /^\s*Add expense\s*$/); await r.p.waitForTimeout(800); const sh = await r.p.evaluate(() => [...document.querySelectorAll('.sheet')].map((e) => e.innerText).join('\n'));
    say(!/Groceries/.test(sh) && /Add a category/.test(sh), 'Budget after Undo: Add spending offers Add a category');
    await click(r.p, /^\s*Add a category\s*$/); await r.p.waitForTimeout(800); await r.p.locator('.sheet input:visible').first().fill('Coffee'); await click(r.p, /^\s*(Save|Add)( category)?\s*$/); await r.p.waitForTimeout(1200);
    const back = await r.p.evaluate(() => [...document.querySelectorAll('.sheet')].map((e) => e.innerText).join('\n'));
    say(/Add spending/.test(back) && /Coffee/.test(back), 'Budget: the new category is there to pick, back in Add spending'); say(!r.errs.length, 'Budget: no JS errors ' + r.errs.slice(0, 2).join(' | ')); await r.b.close(); }
  { const r = await open('app/diet/index.html');
    await click(r.p, /^\s*Log food\s*$/); await r.p.fill('input[data-lq]', 'zzbanana'); await r.p.waitForTimeout(1300);
    const s = await r.p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || ''); say(/Add it yourself/.test(s) && /Wren is off/.test(s), 'Diet: no match and Wren off: Add it yourself, and why');
    await click(r.p, /Add it yourself/); await r.p.fill('input[data-own="k"]', '105'); await click(r.p, /^\s*Save only\s*$/); await r.p.waitForTimeout(900);
    const toast = await r.p.evaluate(() => [...document.querySelectorAll('[role=status],.toast')].map((e) => e.innerText).join('|')); say(/zzbanana saved to your foods/.test(toast) && /Undo/.test(toast), 'Diet: Add it yourself saves to your foods, with Undo'); await r.b.close(); }
  // a double tap on Save and log must not skip the allergy check: the second tap would land on "Log anyway" (verifier 2026-12-26, 390)
  { const r = await open('app/diet/index.html'); await r.p.evaluate(() => { try { localStorage.setItem('hub.setup.diet', '1'); } catch { /* none */ } });
    if (/setup/.test(r.p.url())) { await click(r.p, /^\s*Skip\s*$/); await click(r.p, /^\s*Done\s*$/); }
    await click(r.p, /^\s*Log food\s*$/); await r.p.fill('input[data-lq]', 'zzpear'); await r.p.waitForTimeout(1300); await click(r.p, /Add it yourself/);
    await r.p.fill('input[data-own="k"]', '60'); const btn = r.p.locator('.sheet button:visible').filter({ hasText: /^\s*Save and log\s*$/ }).first(); await btn.dblclick(); await r.p.waitForTimeout(1200);
    const sh = await r.p.evaluate(() => [...document.querySelectorAll('.sheet')].map((e) => e.innerText).join('|')), t1 = await toastOf(r.p);
    say(/Before you eat/.test(sh) && !/zzpear logged/.test(t1), `Diet at 390: a double tap on Save and log stops at "Before you eat" (${t1.replace(/\s+/g, ' ').slice(0, 60)})`);
    await click(r.p, /^\s*Log anyway\s*$/); await r.p.waitForTimeout(900); const t2 = await toastOf(r.p); say(/zzpear logged/.test(t2), 'Diet: a fresh tap on Log anyway logs it'); await r.b.close(); }
  for (const app of ['training', 'water', 'grocery', 'budget', 'chores']) for (const w of [390, 1440]) { const r = await open(`app/${app}/index.html`, w);
    const cur = await r.p.evaluate(() => [...document.querySelectorAll('[aria-current=page]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('aria-label') || e.innerText.trim()));
    const shell = await r.p.evaluate(() => (document.querySelector('#shell') || { dataset: {} }).dataset.app);
    say(!cur.some((x) => /^Profile/.test(x)) && shell === app && cur.some((x) => (w <= 700 ? /Apps/ : new RegExp(app, 'i')).test(x)), `${app} setup page at ${w}: the nav marks ${w <= 700 ? 'Apps' : app}, in its colour (${cur.join(', ')}; shell ${shell})`); await r.b.close(); }
  { const r = await open('app/skin/index.html', 1440);
    const n = await r.p.evaluate(() => ({ t: [...document.querySelectorAll('h1')].filter((e) => e.getClientRects().length && e.innerText.trim() === 'Skin').length, s: [...document.querySelectorAll('[data-act="k.tab|settings"]')].filter((e) => e.getClientRects().length).length }));
    say(n.t === 1 && n.s === 1, `Skin laptop: one title and one settings control (${n.t}, ${n.s})`); await r.b.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
