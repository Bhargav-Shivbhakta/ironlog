// FAILS when the Schedule widget at rest cuts a row, banner, summary line or button in half, or loses its progress bar, "now" row, summary line, Wide + buttons or Tall Tasks list.
// ui-check only warns about clipped containers; this is the strict check for these widgets.
//   NODE_PATH=$(npm root -g) node features/schedule/clip-check.js [--widths 390,820,1440] [--banner]
const srv = require('../../tools/test/srv');
const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const widths = val('widths', '390,820,1440').split(',').map(Number);
const RUNS = [['L', ''], ['L', '&long=1'], ['L', '&big=1'], ['L', '&empty=1'], ['L', '&banner=1'], ['W', ''], ['W', '&long=1'], ['W', '&big=1'], ['W', '&banner=1'], ['T', ''], ['T', '&long=1'], ['T', '&big=1'], ['T', '&banner=1'], ['T', '&empty=1'], ['L', '&time=06:50'], ['L', '&time=06:50&long=1'], ['L', '', 'move']];   // 06:50: the morning review card shows (no block missed yet); 'move': the state after See, Move
const probe = (size, empty) => {
  const W = document.querySelector('.widget[data-type="schedule"]'); if (!W) return ['no schedule widget'];
  const body = W.querySelector('.widget-body'), br = body.getBoundingClientRect(), bad = [], vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); };
  const name = (e) => (e.getAttribute('data-act') || e.className || e.tagName) + ' "' + (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"';
  const inside = (e, box) => { const r = e.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 8 && r.left >= box.left - 8 && r.right <= box.right + 8; };
  const scroll = body.querySelector('.wbody-scroll'), sbox = scroll ? scroll.getBoundingClientRect() : null;
  for (const e of body.querySelectorAll('.wl, .sumline, .scard, .meter, .witem, .wadd, .tsec, .vrow, .wday, .catchips .chip, .scard .btn')) {
    if (!vis(e)) continue; const box = scroll && scroll.contains(e) ? sbox : br; if (!inside(e, box)) bad.push('cut: ' + name(e));
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden' && !/ellipsis/.test(getComputedStyle(e).textOverflow) && e.matches('.wl, .sumline, .scard')) bad.push('wide: ' + name(e));
  }
  for (const c of body.querySelectorAll('.scard--one')) { const t = c.querySelector('.t'), bt = c.querySelector('.scard-t, .t b'), sb = c.querySelector('.sc-b'), cr = c.getBoundingClientRect();
    if (t && sb && t.getBoundingClientRect().right > sb.getBoundingClientRect().left + 1) bad.push('card: text runs under its button');
    for (const e of c.querySelectorAll('.t *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > cr.right + 1 || r.left < cr.left - 1)) { bad.push('card: text past the card edge "' + (e.innerText || '').slice(0, 20) + '"'); break; } }
    for (const e of c.querySelectorAll('.bt')) if (e.scrollWidth > e.clientWidth + 1) bad.push('card: the time is cut'); void bt; }
  const q = (s) => [...body.querySelectorAll(s)].filter(vis);
  if (size === 'L' || size === 'T') { if (!q('.sumline').length && (size === 'L' || !empty)) bad.push('no summary line'); if (!empty && !q('.meter').length) bad.push('no progress bar'); if (!empty && !q('.wl').length) bad.push('no rows'); }
  if (size === 'L' && !empty && body.querySelector('.wl.now') && !q('.wl.now').length) bad.push('the now row is hidden');
  if (size === 'W') { for (const c of body.querySelectorAll('.wcol')) { if (!vis(c.querySelector('.wadd'))) bad.push('Wide: a day has no + button'); if (!empty && c.querySelectorAll('.witem').length && !q('.wcol .witem').length) bad.push('Wide: no items'); } }
  if (size === 'T' && !empty && !q('.tsec').length) bad.push('Tall: no Tasks list');
  return bad;
};
(async () => {
  let bad = 0;
  for (const w of widths) for (const [size, q, after] of RUNS) {
    if ((size === 'W' || size === 'T') && w < 701) continue;                    // those sizes are laptop-only; a phone draws L
    if (w === 820 && size !== 'L' && false) continue;
    const r = await srv({ page: `features/schedule/dev.html?widgets=schedule:${size}${q}`, viewport: { width: w, height: 1000 }, wait: 1400 });
    if (after === 'move') { await r.p.click('.widget[data-type="schedule"] [data-act="s.rp.open"]'); await r.p.click('.sheet [data-act="s.rp.apply"]'); await r.p.waitForTimeout(900); }
    const res = await r.p.evaluate(`(${probe.toString()})('${size}', ${q.includes('empty')})`);
    const js = (r.errs || []).length; if (res.length || js) bad++;
    console.log(`${res.length || js ? 'FAIL' : 'PASS'}  ${size}${q}${after ? ' after ' + after : ''} ${w}px ${res.slice(0, 6).join(' | ')}${js ? ' JS errors: ' + r.errs.slice(0, 2) : ''}`);
    await r.b.close();
  }
  // sheet footers: every button shows all its words and none covers another (discard prompt, block editor, categories with a draft, task editor), normal and Larger text
  const M = '.widget[data-type="schedule"] [data-act="s.menu|more"]', S_ = (a) => `.sheet [data-act="${a}"]`;
  const newBlock = [M, '.cm-menu [data-act="s.rt.open"]', S_('s.rt.new'), ['#rt-n', 'Read a book']];
  const STATES = [['block editor footer', newBlock], ['discard prompt', [...newBlock, S_('sheet.close')]], ['categories with a draft', [...newBlock, S_('s.rt.cats')]], ['task editor footer', ['.widget[data-type="schedule"] .sumline', '.sheet [data-act^="s.tk.open|"]']]];
  for (const w of widths) for (const big of ['', '&text=large']) for (const [label, steps] of STATES) {
    const r = await srv({ page: 'features/schedule/dev.html?widgets=schedule:L' + big, viewport: { width: w, height: 900 }, wait: 1400 }), out = [];
    try { for (const s of steps) { if (Array.isArray(s)) await r.p.fill(s[0], s[1]); else await r.p.locator(s).first().click({ timeout: 4000 }); await r.p.waitForTimeout(500); }
      out.push(...await r.p.evaluate(() => { const b = [...document.querySelectorAll('.sheet .sheet-foot button')], o = b.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => 'cut: ' + x.textContent.trim()), q = b.map((x) => x.getBoundingClientRect()), f = document.querySelector('.sheet .sheet-foot');
        for (let i = 0; i < q.length; i++) for (let k = i + 1; k < q.length; k++) if (q[i].left < q[k].right - 1 && q[k].left < q[i].right - 1 && q[i].top < q[k].bottom - 1 && q[k].top < q[i].bottom - 1) o.push('overlap: ' + b[i].textContent.trim() + ' / ' + b[k].textContent.trim());
        if (!f || !b.length) o.push('no footer'); else { const fr = f.getBoundingClientRect(); if (q.some((x) => x.right > fr.right + 1 || x.left < fr.left - 1 || x.bottom > innerHeight + 1)) o.push('a button is outside the footer or the screen'); } return o; }));
    } catch (e) { out.push(e.message.split('\n')[0].slice(0, 120)); }
    if ((r.errs || []).length) out.push('JS errors: ' + r.errs.slice(0, 2));
    if (out.length) bad++;
    console.log(`${out.length ? 'FAIL' : 'PASS'}  ${label}${big ? ' larger text' : ''} ${w}px ${out.slice(0, 5).join(' | ')}`);
    await r.b.close();
  }
  process.exit(bad ? 1 : 0);
})();
