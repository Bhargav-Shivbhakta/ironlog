// L-3 / L-6 / X-5: resize sweep. For each page in config "pages", widths from..to in steps (config checks["L-3"];
// --quick uses quickStep). At each width it reports:
//  - sideways scroll: the page is wider than the window (L-3, L-6; boxes that scroll inside themselves are fine);
//  - clipped text: text cut by its own box or a parent with overflow hidden/clip, including ellipsis (X-5);
//  - off-screen text: text partly outside the left or right edge of the window (X-5).
// The window is resized in one browser session, so this also tests layouts that must react to resizing.
const L = require('./lib');

function measure() {
  const W = innerWidth, de = document.documentElement;
  const hscroll = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0) - de.clientWidth;
  const out = { hscroll, clip: 0, off: 0, samples: [] };
  const hiddenAncestor = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (+s.opacity === 0 || s.visibility === 'hidden') return true; } return false; };
  for (const el of document.querySelectorAll('body *')) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) continue;
    const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (hiddenAncestor(el)) continue;
    const cs = getComputedStyle(el);
    let bad = '';
    // text cut by its own box
    if (cs.overflowX !== 'visible' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && el.scrollWidth > el.clientWidth + 2) bad = 'clipped (own box)';
    // text cut by a parent that hides overflow
    let inScroller = false;
    for (let a = el.parentElement, k = 0; a && a !== document.body && k < 12 && !bad; a = a.parentElement, k++) {
      const s = getComputedStyle(a);
      if (/auto|scroll/.test(s.overflowX)) inScroller = true;
      if (!/hidden|clip/.test(s.overflowX + s.overflowY)) continue;
      const ar = a.getBoundingClientRect();
      const cutX = /hidden|clip/.test(s.overflowX) && ((r.right > ar.right + 2 && r.left < ar.right - 2) || (r.left < ar.left - 2 && r.right > ar.left + 2));
      const cutY = /hidden|clip/.test(s.overflowY) && ((r.bottom > ar.bottom + 2 && r.top < ar.bottom - 2) || (r.top < ar.top - 2 && r.bottom > ar.top + 2));
      if (cutX || cutY) bad = 'clipped (parent)';
      if (/auto|scroll/.test(s.overflowY + s.overflowX)) break; // inside a scroll box: cut-off is scrollable
    }
    if (bad) out.clip++;
    else if (!inScroller && cs.position !== 'fixed' && ((r.left < -2 && r.right > 2) || (r.right > W + 2 && r.left < W - 2))) { bad = 'off-screen'; out.off++; }
    if (bad && out.samples.length < 8) out.samples.push(bad + ': "' + own.slice(0, 30) + '"');
  }
  return out;
}

// Compresses [320,360,400,560] into "320–400, 560" for a given step.
function ranges(ws, step) {
  const out = [];
  for (const w of ws) { const last = out[out.length - 1]; if (last && w - last[1] <= step) last[1] = w; else out.push([w, w]); }
  return out.map(([a, b]) => a === b ? '' + a : a + '–' + b).join(', ');
}

module.exports = {
  rule: 'L-3', title: 'Resize sweep (L-3, L-6, X-5)', browser: true, measure,
  async run({ cfg, quick, flags }) {
    const c = cfg.checks['L-3'];
    const step = quick ? c.quickStep : c.step;
    const widths = [];
    for (let w = c.from; w <= c.to; w += step) widths.push(w);
    if (widths[widths.length - 1] !== c.to) widths.push(c.to);
    const rows = [], notes = [];
    let total = 0;
    for (const page of L.expandPages(cfg.pages)) {
      const { b, p, errs } = await L.open(page, { width: widths[0], height: c.height }, false);
      try {
        await L.pickProfile(p);
        const hs = [], clipW = [], offW = [];
        let maxH = 0, maxClip = [0, 0], maxOff = [0, 0];
        const sampleSet = new Set();
        for (const w of widths) {
          await p.setViewportSize({ width: w, height: c.height });
          await p.waitForTimeout(c.settleMs);
          const m = await p.evaluate(measure);
          if (m.hscroll > 1) { hs.push(w); maxH = Math.max(maxH, m.hscroll); }
          if (m.clip) clipW.push(w);
          if (m.off) offW.push(w);
          if (m.clip > maxClip[0]) maxClip = [m.clip, w];
          if (m.off > maxOff[0]) maxOff = [m.off, w];
          if (flags.verbose) m.samples.forEach(s => sampleSet.add(w + 'px ' + s));
        }
        const badWidths = new Set([...hs, ...clipW, ...offW]).size;
        total += badWidths;
        rows.push([page, widths.length, hs.length ? `${hs.length} (${ranges(hs, step)}; up to ${maxH}px)` : '0',
          maxClip[0] ? `${clipW.length} widths, max ${maxClip[0]} at ${maxClip[1]}px` : '0',
          maxOff[0] ? `${offW.length} widths, max ${maxOff[0]} at ${maxOff[1]}px` : '0', badWidths]);
        if (flags.verbose) [...sampleSet].slice(0, 30).forEach(s => notes.push(page + ' ' + s));
        if (errs.length) notes.push(`${page}: ${errs.length} JS errors during the sweep (see Q-3)`);
      } finally { await b.close(); }
    }
    return L.result(module.exports, {
      pass: total === 0, total,
      summary: `${total} page/width combinations with a problem (${widths.length} widths ${c.from}–${c.to}px, step ${step}, ${rows.length} pages)`,
      head: ['page', 'widths', 'sideways scroll', 'clipped text', 'off-screen text', 'bad widths'], rows, notes,
    });
  },
};
L.cli(module);
