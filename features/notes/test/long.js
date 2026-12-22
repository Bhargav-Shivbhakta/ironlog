// Long-content pass: every sheet with long names, huge words and big numbers, at 390 and 1440, normal and Larger text. Reports any element whose box crosses the sheet's edge or any horizontal scroll.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/long.js
const srv = require('../../../tools/test/srv');
(async () => {
  let bad = 0, runs = 0;
  for (const w of [390, 1440]) for (const larger of [false, true]) {
    const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L&long=1', viewport: { width: w, height: 900 }, touch: w < 700 });
    await p.waitForFunction(() => window.__notes && window.__notes.engine.heads().length > 0, null, { timeout: 30000 });
    await p.addStyleTag({ content: '.nt-items>li{content-visibility:visible!important}' });   // measure every row, also the ones below the fold
    if (larger) await p.evaluate(() => { document.documentElement.dataset.textSize = 'large'; });
    const ids = await p.evaluate(() => { const e = window.__notes.engine; return { list: e.heads().find((h) => h.type === 'list').id, note: e.heads().find((h) => h.type === 'note').id }; });
    const sheets = [['all', { tab: 'lists', q: '' }], ['all', { tab: 'deleted', q: '' }], ['new', {}], ['note', { id: ids.list }], ['note', { id: ids.list, edit: 'first' }], ['note', { id: ids.note }], ['share', { id: ids.list }], ['lock', {}], ['settings', {}], ['history', { id: ids.list }], ['io', {}], ['attach', { id: ids.list }], ['more', { id: ids.list }], ['tags', {}], ['insights', {}], ['reset', { id: ids.list, rule: { freq: 'weekly', weekday: 1 } }], ['task', { id: ids.list, title: 'Rearrangement of the unbelievably extraordinarily complicated administration paperwork', notes: 'Pneumonoultramicroscopicsilicovolcanoconiosis', due: '2027-03-01' }], ['help', {}], ['note', { id: ids.list, draft: 'first' }]];
    for (const [t, s] of sheets) {
      await p.evaluate(async ([t, s, id]) => { if (s.edit === 'first') s.edit = window.__notes.engine.itemsOf(id)[0].id; if (s.draft === 'first') s.draft = window.__notes.engine.itemsOf(id)[0].id; await window.__notes.widget.show(t, s); }, [t, s, ids.list]); await p.waitForTimeout(350); runs++;
      const r = await p.evaluate(() => { const sh = document.querySelector('.sheet'); if (!sh) return { none: true }; const R = sh.getBoundingClientRect(), out = []; for (const el of sh.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width || el.closest('svg') || getComputedStyle(el).position === 'fixed') continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue; if (r.right > R.right + 1 || r.left < R.left - 1) { if (el.closest('.sr-only') || el.matches('.sr-only,.nt-date,[type=file]')) continue; out.push(el.className.toString().slice(0, 30) + ':' + (el.textContent || '').slice(0, 24)); } } const body = sh.querySelector('.sheet-body'); return { out: out.slice(0, 4), hscroll: body ? body.scrollWidth > body.clientWidth + 1 : false }; });
      if (r.none || r.out.length || r.hscroll) { bad++; console.log('PROBLEM', w, larger ? 'larger' : 'normal', t, JSON.stringify(s).slice(0, 40), JSON.stringify(r)); }
    }
    if (errs.length) { bad++; console.log('JS errors', errs); } await b.close();
  }
  console.log('long-content pass: ' + runs + ' sheet views, ' + bad + ' problems'); process.exit(bad ? 1 : 0);
})();
