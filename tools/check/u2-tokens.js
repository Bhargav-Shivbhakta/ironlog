// U-2: only design-system tokens. Counts hand-written colours (hex, rgb/rgba/hsl/hsla) and px font sizes
// in browser code outside the design token files (config checks["U-2"].tokenFiles, default design/**).
const L = require('./lib');

// Hex colours: 3, 4, 6 or 8 hex digits, not an HTML entity (&#123;), not an id selector in a query call.
const HEX = /(?<![&\w])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g;
const QUERY = /(querySelector(All)?|closest|matches|getElementById|\$)\(\s*['"`][^'"`]*$/;
const FUNC = /\b(rgba?|hsla?)\(\s*[\d.]/g;
const FONTPX = /font-size\s*:\s*[\d.]+px|fontSize\s*[=:]\s*['"`]?[\d.]+(px|['"`]?\s*[,;}])|\bfont\s*:[^;{}"'`]*?\b[\d.]+px/g;

function count(text) {
  let hex = 0;
  for (const m of text.matchAll(HEX)) {
    const v = m[1], before = text.slice(Math.max(0, m.index - 40), m.index);
    if (QUERY.test(before)) continue;
    // All-letter values (#add, #bed) count only where a colour is expected.
    if (!/\d/.test(v) && !/(:|\(|,|=)\s*['"`]?$|^\s*$/.test(before.split('\n').pop())) continue;
    hex++;
  }
  const fn = [...text.matchAll(FUNC)].length;
  const px = [...text.matchAll(FONTPX)].length;
  return { hex, fn, px };
}

module.exports = {
  rule: 'U-2', title: 'Design tokens', browser: false, count,
  async run({ cfg }) {
    const c = cfg.checks['U-2'];
    const rows = [];
    let T = { hex: 0, fn: 0, px: 0 };
    for (const f of L.newAppCode()) {
      if (L.matches(f, c.tokenFiles)) continue;
      const r = count(L.read(f));
      const sum = r.hex + r.fn + r.px;
      if (!sum) continue;
      rows.push([f, r.hex, r.fn, r.px, sum]);
      T = { hex: T.hex + r.hex, fn: T.fn + r.fn, px: T.px + r.px };
    }
    rows.sort((a, b) => b[4] - a[4]);
    const total = T.hex + T.fn + T.px;
    return L.result(module.exports, { scoped: L.appCode(),
      pass: total === 0, total,
      summary: `${total} hand-written values in ${rows.length} files (hex ${T.hex}, rgb/hsl ${T.fn}, px font sizes ${T.px})`,
      head: ['file', 'hex', 'rgb/hsl', 'font px', 'total'], rows,
      notes: ['radius and shadow values are not counted yet (U-2 also covers them); add patterns when design/ exists'],
    });
  },
};
L.cli(module);
