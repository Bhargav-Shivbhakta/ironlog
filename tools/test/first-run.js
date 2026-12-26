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
  { const r = await open('app/training/index.html');
    await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Done\s*$/); await r.p.waitForTimeout(1500);
    const t = await text(r.p); say(/Set 1/.test(t) && !/No exercises left today/.test(t), 'Training: after setup there is a workout to log today');
    say(!r.errs.length, 'Training: no JS errors ' + r.errs.slice(0, 2).join(' | ')); await r.b.close(); }
  { const r = await open('app/training/index.html');
    await click(r.p, /^\s*Skip\s*$/); await click(r.p, /^\s*Done\s*$/); await r.p.waitForTimeout(1500);
    const t = await text(r.p); say(/No workout planned today/.test(t) && /Add exercise/.test(t) && /Swap today/.test(t), 'Training (phone, no workout): Add exercise and Swap today are offered');
    await click(r.p, /^\s*Add exercise\s*$/); await r.p.waitForTimeout(800); say(await r.p.locator('.sheet:visible').count() > 0, 'Training: Add exercise opens its sheet'); await r.b.close(); }
  { const r = await open('app/budget/index.html');
    await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Continue\s*$/); await click(r.p, /^\s*Done\s*$/);
    let toast = ''; for (let i = 0; i < 40 && !/starter categories/.test(toast); i++) { await r.p.waitForTimeout(250); toast = await r.p.evaluate(() => [...document.querySelectorAll('[role=status],.toast')].map((e) => e.innerText).join('|')); }   // the seed starts with the other late work (4 s)
    say(/Added 16 starter categories/.test(toast) && /Undo/.test(toast), 'Budget: the first open adds the default categories, with Undo');
    await click(r.p, /^\s*Add expense\s*$/); let s = ''; for (let i = 0; i < 12 && !/Groceries/.test(s); i++) { await r.p.waitForTimeout(250); s = await r.p.evaluate(() => [...document.querySelectorAll('.sheet')].map((e) => e.innerText).join('\n')); } say(/Category[\s\S]*Groceries[\s\S]*Dining out/.test(s), 'Budget: Add spending has categories to pick'); await r.b.close(); }
  { const r = await open('app/diet/index.html');
    await click(r.p, /^\s*Log food\s*$/); await r.p.fill('input[data-lq]', 'zzbanana'); await r.p.waitForTimeout(1300);
    const s = await r.p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || ''); say(/Add it yourself/.test(s) && /Wren is off/.test(s), 'Diet: no match and Wren off: Add it yourself, and why');
    await click(r.p, /Add it yourself/); await r.p.fill('input[data-own="k"]', '105'); await click(r.p, /^\s*Save only\s*$/); await r.p.waitForTimeout(900);
    const toast = await r.p.evaluate(() => [...document.querySelectorAll('[role=status],.toast')].map((e) => e.innerText).join('|')); say(/zzbanana saved to your foods/.test(toast) && /Undo/.test(toast), 'Diet: Add it yourself saves to your foods, with Undo'); await r.b.close(); }
  for (const app of ['training', 'water', 'grocery', 'budget', 'chores']) for (const w of [390, 1440]) { const r = await open(`app/${app}/index.html`, w);
    const cur = await r.p.evaluate(() => [...document.querySelectorAll('[aria-current=page]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('aria-label') || e.innerText.trim()));
    const shell = await r.p.evaluate(() => (document.querySelector('#shell') || { dataset: {} }).dataset.app);
    say(!cur.some((x) => /^Profile/.test(x)) && shell === app && cur.some((x) => (w <= 700 ? /Apps/ : new RegExp(app, 'i')).test(x)), `${app} setup page at ${w}: the nav marks ${w <= 700 ? 'Apps' : app}, in its colour (${cur.join(', ')}; shell ${shell})`); await r.b.close(); }
  { const r = await open('app/skin/index.html', 1440);
    const n = await r.p.evaluate(() => ({ t: [...document.querySelectorAll('h1')].filter((e) => e.getClientRects().length && e.innerText.trim() === 'Skin').length, s: [...document.querySelectorAll('[data-act="k.tab|settings"]')].filter((e) => e.getClientRects().length).length }));
    say(n.t === 1 && n.s === 1, `Skin laptop: one title and one settings control (${n.t}, ${n.s})`); await r.b.close(); }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
