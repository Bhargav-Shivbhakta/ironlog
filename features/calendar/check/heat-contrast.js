// Busy days shading (rating gap 13): text on a shaded Month cell keeps AA contrast, in every look, light and dark, at the strongest shade.
//   node features/calendar/check/heat-contrast.js           (dark: NODE_OPTIONS=--require=./tools/test/launch/dark.js ...)     exit 1 on any FAIL
// Marks real Month cells heat1..3 (as the page does with events in them) and measures the day number, chip text and "n more" against the cell.
const srv = require(process.cwd() + '/tools/test/srv.js');
const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let bad = 0;
(async () => {
  for (const look of ['precision', 'almanac', 'daylight']) {
    const { b, p } = await srv({ page: 'app/index.html#calendar', viewport: { width: 1440, height: 900 }, wait: 5000, look });
    const got = await p.evaluate(() => {
      const cv = document.createElement('canvas').getContext('2d'), rgb = (c) => { cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const cells = [...document.querySelectorAll('.cl .mc:not(.out)')].slice(0, 3), out = [];
      cells.forEach((c, i) => { c.classList.add('heat' + (i + 1)); });
      for (const c of cells) { const bg = rgb(getComputedStyle(c).backgroundColor); for (const el of [c.querySelector('.dn span'), c.querySelector('.mmore')].filter(Boolean)) out.push({ cls: c.className.match(/heat\d/)[0], what: el.className || 'day number', fg: rgb(getComputedStyle(el).color), bg }); }
      return { theme: document.documentElement.getAttribute('data-theme') || 'light', out };
    });
    for (const r of got.out) { const k = ratio(r.fg, r.bg), ok = k >= 4.5; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + look + ' ' + got.theme + ' ' + r.cls + ' ' + r.what + ' ' + k.toFixed(2)); }
    if (!got.out.length) { bad++; console.log('FAIL ' + look + ': no Month cells found'); }
    await b.close();
  }
  console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
