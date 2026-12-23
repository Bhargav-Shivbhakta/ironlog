#!/usr/bin/env node
// Every look x theme x "more contrast", on the kit's own stylesheets: secondary text stays readable (4.5:1) and the kit switch's track and knob
// stay visible (3:1), off and on, in every app colour.   node tools/test/contrast-scopes.js [app ...]       exit 1 on any FAIL
// With apps named, only those app colours (launch-check A5 runs it once per app); the FAIL lines then name the app.
const srv = require('./srv');
const ALL = ['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'calendar', 'clock', 'notes', 'water'];
const WANT = process.argv.slice(2), APPS = WANT.length ? ALL.filter((a) => WANT.includes(a)) : ALL;
if (WANT.length && APPS.length !== WANT.length) { console.log('unknown app: ' + WANT.filter((a) => !ALL.includes(a)).join(' ')); process.exit(2); }
(async () => {
  const { b, p } = await srv({ page: 'design/preview.html', wait: 500 });
  await p.setContent(['design/tokens.css', 'design/looks.css', 'design/kit/controls.css', 'design/kit/dark.css'].map((f) => `<link rel="stylesheet" href="http://hub.test/${f}">`).join('') + '<style>*,*::before,*::after{transition:none!important}</style><div id="box"></div>', { waitUntil: 'load' });
  let bad = 0, n = 0; const low = {};
  for (const media of ['no-preference', 'more']) {
    await p.emulateMedia({ contrast: media });
    const rows = await p.evaluate((apps) => {
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgb = (c, under) => { cv.clearRect(0, 0, 1, 1); if (under) { cv.fillStyle = under; cv.fillRect(0, 0, 1, 1); } cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
      const css = (v) => `rgb(${v.join(',')})`, lum = (v) => { const [r, g, b] = v.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const cr = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, k) => k - m); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
      const h = document.documentElement, out = [], box = document.getElementById('box');
      for (const look of ['', 'precision', 'almanac', 'daylight']) for (const theme of ['light', 'dark']) for (const more of ['', 'more']) for (const app of apps) {
        look ? h.setAttribute('data-look', look) : h.removeAttribute('data-look'); h.setAttribute('data-theme', theme); more ? h.setAttribute('data-contrast', more) : h.removeAttribute('data-contrast');
        box.innerHTML = `<div data-app="${app}" style="background:var(--color-surface);color:var(--color-ink-2)"><span style="color:var(--color-ink-3)">x</span><input type="checkbox" class="toggle"><input type="checkbox" class="toggle" checked></div>`;
        const d = box.firstChild, surf = rgb(getComputedStyle(d).backgroundColor, '#fff'), k = `${look || 'default'} ${theme}${more ? ' more' : ''}`;
        out.push({ k, what: 'ink-2', r: cr(rgb(getComputedStyle(d).color), surf), need: 4.5 }, { k, what: 'ink-3', r: cr(rgb(getComputedStyle(d.firstChild).color), surf), need: 4.5 });
        [...d.querySelectorAll('input')].forEach((t) => { const track = rgb(getComputedStyle(t, '::before').backgroundColor, css(surf)), knob = rgb(getComputedStyle(t, '::after').backgroundColor, css(track)), st = t.checked ? 'on' : 'off';
          out.push({ k, what: `switch ${st} track, ${app}`, r: cr(track, surf), need: 3 }, { k, what: `switch ${st} knob, ${app}`, r: cr(knob, track), need: 3 }); });
      }
      return out;
    }, APPS);
    for (const r of rows) { n++; if (r.r < r.need) { bad++; const key = `${WANT.length ? APPS.join(',') + ': ' : ''}${media === 'more' ? 'system-more ' : ''}${r.k} ${r.what.split(',')[0]}`; if (!low[key] || r.r < low[key]) low[key] = r.r; } }
  }
  for (const [k, v] of Object.entries(low)) console.log('FAIL', k, v);
  console.log(bad ? `${bad} of ${n} FAILED` : `ALL PASS (${n} pairs)`); await b.close(); process.exit(bad ? 1 : 0);
})();
