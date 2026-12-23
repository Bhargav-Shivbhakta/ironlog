#!/usr/bin/env node
// LAUNCH A16 (no double information) for one app's door, phone (390) and laptop (1440), the method of tools/test/a16-today.js made general:
//  1. the profile (the signed-in person's name and initials) is only in the nav, never in the app's own header;
//  2. a fact (a text with a number in it: "1,850 kcal left", "3 of 5 done", "£42.10") is shown once per screen: the same fact in two
//     different blocks of the page (a banner and the card under it, a header and a tile) is a repeat. Plain times and dates on their own
//     ("9:00 AM", "Mon 14") and short counts ("3") are not facts here: rows of a list may share them.
// Today has its own check (tools/test/a16-today.js: the day's pick, Calendar M and Schedule).
//   node tools/test/launch/a16-dupes.js <app> [--widths 390,1440] [--page p]        exit 1 on any repeat
// Regression: node tools/test/launch/a16-dupes.js diet --page tools/test/fixtures/a16-dupes.html must FAIL with exactly 2 repeats per width
// (the profile in a header, one fact in a banner and a card), and nothing for the list rows that share a subtitle.
const srv = require('../srv'), A = require('./apps');
const app = process.argv[2], arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const widths = arg('--widths', '390,1440').split(',').map(Number);
if (!app || !A.APPS.includes(app)) { console.log('usage: a16-dupes.js <app>'); process.exit(2); }
(async () => {
  let bad = 0;
  if (app === 'today') { console.log('PASS today: see tools/test/a16-today.js'); process.exit(0); }
  for (const w of widths) {
    const { b, p, errs } = await srv({ page: arg('--page', A.door(app)), viewport: { width: w, height: w <= 700 ? 844 : 900 }, touch: w <= 700, wait: 5000 });
    const r = await p.evaluate(([roots, shell]) => {
      const vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[aria-hidden="true"],.sr-only,.toast,.sheet,.menu,.cm-menu'); };
      const scope = [...document.querySelectorAll(roots)].filter((e) => vis(e) && !e.closest(shell));
      const leaves = scope.flatMap((s) => [...s.querySelectorAll('*')]).filter((e) => vis(e) && !e.closest(shell) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      const text = (e) => e.textContent.replace(/\s+/g, ' ').trim();
      const block = (e) => e.closest('section,article,aside,.card,.box,.tile,.tb,.kv,.stat,.meter,.banner,.scard,.lp-card,.rw,li,tr,header,.hero,.sumline,.ring,.widget') || e.parentElement;
      const out = [];
      // 1. the profile outside the nav
      const name = ([...document.querySelectorAll('.hn-me *, [data-act="hn.me"] *')].map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('')).find((x) => /^[A-Z][a-z]+$/.test(x))) || '';      // the first plain name in the nav's profile row
      const ctl = (e) => { const c = e.closest('button,a,[role=button],[role=radio],[role=tab],input,label,[data-act]'); return c && text(c).length <= 16; };      // a person chip (whose chores) is a control, not the profile
      if (name) for (const e of leaves) if (!ctl(e) && e.closest('header,.lp-head,.d-head,.pg-head,.door-head,.view-bar') && new RegExp('\\b' + name + '\\b').test(text(e))) out.push(`the profile ("${name}") is in the app's header: "${text(e).slice(0, 50)}"`);
      // 2. a fact twice in two blocks
      const seen = new Map();
      for (const e of leaves) {
        { const c = e.closest('button,a,[role=button],[role=radio],[role=tab],input,label,[data-act]'); if (c && text(c).length <= 16) continue; }      // a control, not a fact shown (a quick-add "250 ml" button and a "250 ml" log row are two things)
        const t = text(e); if (t.length < 5 || t.length > 80 || !/\d/.test(t) || !/[a-z£$€%]/i.test(t)) continue;
        if (/^(\d{1,2}(:\d\d)?\s?([AP]M)?|\d{1,2}:\d\d)([–-]\d{1,2}(:\d\d)?\s?([AP]M)?)?$/i.test(t) || /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Today|Tomorrow|Yesterday)\b[\w ,]{0,12}$/.test(t) || /^\d+ (min|h|m|s)$/.test(t)) continue;
        const k = t.toLowerCase(), bl = block(e);
        if (!seen.has(k)) { seen.set(k, [bl]); continue; }
        const bs = seen.get(k), coll = (x) => x.closest('ul,ol,table,[role=list],[role=grid],[role=rowgroup],.grid,.cl-grid,.mgrid,.wkg');
        // repeated structure: within 3 levels both sit in sibling copies of one item (same tag and class, same parent)
        const twin = (x, y) => { for (let i = 0; i < 4 && x && y; i++, x = x.parentElement, y = y.parentElement) if (x !== y && x.parentElement === y.parentElement && x.tagName === y.tagName && x.className === y.className) return true; return false; };
        if (bs.some((x) => (coll(x) && coll(x) === coll(bl)) || twin(x, bl))) continue;     // rows of one list or grid may share a subtitle (two empty lists, an event on every day)
        if (!bs.includes(bl) && !bs.some((x) => x.contains(bl) || bl.contains(x))) { bs.push(bl); if (bs.length === 2) out.push(`"${t}" is shown twice (${[bs[0], bl].map((x) => x.className ? '.' + String(x.className).split(' ')[0] : x.tagName.toLowerCase()).join(' and ')})`); }
      }
      return { out, facts: seen.size, scope: scope.length };
    }, [A.roots(app), A.SHELL]);
    const ok = !r.out.length && r.scope > 0;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${app} ${w}: ${r.facts} facts on the door, ${r.out.length} repeats${r.scope ? '' : ' (the app was not found on its door)'}`);
    for (const o of r.out.slice(0, 12)) console.log('  ' + o);
    if (!ok) bad++;
    if (errs.length) { console.log('  JS errors: ' + errs.slice(0, 2).join(' | ')); bad++; }
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
