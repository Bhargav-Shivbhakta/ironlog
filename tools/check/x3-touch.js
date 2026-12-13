// X-3: touch targets at least 44 x 44 px. Counts visible buttons, links, role=button, inputs, selects and summaries
// smaller than checks["X-3"].minSize, on every page in config "pages", at checks["X-3"].widths (phone, with touch).
// Hidden controls (zero size, display:none, visibility:hidden, opacity 0) are skipped.
const L = require('./lib');

function measure(min) {
  const sel = 'button, a[href], [role=button], [onclick], input:not([type=hidden]), select, summary, label[for]';
  const hidden = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (+s.opacity === 0 || s.visibility === 'hidden') return true; } return false; };
  let all = 0, small = 0;
  const examples = [];
  const seen = new Set();
  for (const el of document.querySelectorAll(sel)) {
    // a control inside another counted control (e.g. icon inside a button) is the same target
    if ([...seen].some(s => s.contains(el))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || hidden(el)) continue;
    if (el.tagName === 'INPUT' && /checkbox|radio/.test(el.type) && el.closest('label')) continue; // the label is the target
    seen.add(el);
    all++;
    if (r.width < min || r.height < min) {
      small++;
      if (examples.length < 6) examples.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
  }
  return { all, small, examples };
}

module.exports = {
  rule: 'X-3', title: 'Touch targets', browser: true, measure,
  async run({ cfg }) {
    const c = cfg.checks['X-3'];
    const rows = [];
    let total = 0;
    for (const page of L.expandPages(cfg.pages)) for (const w of c.widths) {
      const touch = w <= 700;
      const { b, p } = await L.open(page, { width: w, height: 900 }, touch);
      try {
        await L.pickProfile(p);
        const m = await p.evaluate(measure, c.minSize);
        total += m.small;
        rows.push([page, w, m.all, m.small, m.all ? Math.round(100 * m.small / m.all) + '%' : '-', m.examples.join(', ')]);
      } finally { await b.close(); }
    }
    rows.sort((a, b) => b[3] - a[3]);
    return L.result(module.exports, {
      pass: total === 0, total,
      summary: `${total} visible controls smaller than ${c.minSize}px on ${rows.length} page/width runs`,
      head: ['page', 'width', 'controls', `< ${c.minSize}px`, 'share', 'examples'], rows,
      notes: ['counts the first screen after picking the profile; pop-ups and other tabs are not opened'],
    });
  },
};
L.cli(module);
