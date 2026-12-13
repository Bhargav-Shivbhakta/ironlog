// U-6: no up/down stepper arrows. Heuristic, per page (the page HTML plus the local files it loads):
//  - number inputs (type=number) while no loaded CSS hides the spinner (::-webkit-inner-spin-button + appearance:none
//    and -moz-appearance:textfield);
//  - stepUp()/stepDown() calls;
//  - buttons or labels made of arrow glyphs (▲▼↑↓ ...).
// chevron-up/down icons are listed for review only (they are often expand/collapse, which is allowed).
const L = require('./lib');

module.exports = {
  rule: 'U-6', title: 'No stepper arrows', browser: false,
  async run({ cfg }) {
    const c = cfg.checks['U-6'];
    const glyph = new RegExp('>\\s*[' + c.arrowGlyphs + ']\\s*<|[\'"`]\\s*[' + c.arrowGlyphs + ']\\s*[\'"`]', 'g');
    const rows = [];
    let total = 0;
    for (const page of L.expandPages(cfg.errorPages)) {
      const a = L.pageAssets(page);
      const files = [page, ...a.local];
      let num = 0, step = 0, arrows = 0, chev = 0, hideWebkit = false, hideMoz = false;
      for (const f of files) {
        const t = L.read(f);
        if (/\.(html|js)$/.test(f)) {
          num += [...t.matchAll(/type\s*=\s*\\?["']?number\b|\.type\s*=\s*['"]number['"]|type:\s*['"]number['"]/g)].length;
          step += [...t.matchAll(/\.step(Up|Down)\s*\(/g)].length;
          arrows += [...t.matchAll(glyph)].filter(m => !/content\s*:\s*$/.test(t.slice(Math.max(0, m.index - 12), m.index))).length;
          chev += [...t.matchAll(/chevron-(up|down)|arrow-(up|down)|chevrons-up-down/g)].length;
        }
        if (/inner-spin-button[^{]*\{[^}]*appearance\s*:\s*none/.test(t)) hideWebkit = true;
        if (/-moz-appearance\s*:\s*textfield|appearance\s*:\s*textfield/.test(t)) hideMoz = true;
      }
      const spin = num && !(hideWebkit && hideMoz) ? num : 0;
      const bad = spin + step + arrows;
      total += bad;
      if (bad || chev || num) rows.push([page, num, hideWebkit && hideMoz ? 'yes' : (hideWebkit ? 'webkit only' : 'no'), step, arrows, chev, bad]);
    }
    rows.sort((a, b) => b[6] - a[6]);
    return L.result(module.exports, {
      pass: total === 0, total,
      summary: `${total} likely stepper arrows across ${rows.filter(r => r[6]).length} pages (heuristic)`,
      head: ['page', 'number inputs', 'spinner hidden', 'stepUp/Down', 'arrow glyphs', 'chevron up/down (review)', 'flagged'], rows,
      notes: ['number inputs count only when the page does not hide spinners for both WebKit and Firefox'],
    });
  },
};
L.cli(module);
