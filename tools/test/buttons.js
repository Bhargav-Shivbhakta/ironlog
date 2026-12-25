// Button colour check: every button and link-styled control, measured from real pixels.
// node tools/test/buttons.js [page ...]          (default: design/preview.html design/today-mockup.html)
// env: LOOK=precision|almanac|daylight (default all), THEME=light|dark (default light), STATES=default,hover,...,
//      SETTLE=ms to wait after loading (raise it for a page whose widgets upgrade on idle, or a shot can catch the redraw),
//      WIDTHS=390,1440, SCENES=rest,quick,... (mockup only), SHOW=1 lists every measured control.
// For each look x theme (light as designed; dark = the whole page in Training dark) x scene (mockup: rest, sheets, edit,
// toast; per device) x state (default, hover, pressed, disabled, selected) it renders the page three times:
//   A = as is, B = labels transparent (icons kept), C = labels and icons hidden (an empty tick's ring is its icon).
// Label pixels are where A differs from B; icon pixels are where B differs from C. The label colour is the median of
// the strongest-differing quarter of those pixels in A, the fill is the same pixels in B (or C for icons), so outlined
// and text buttons are measured against the surface behind them. Fails: text < 4.5:1, icon < 3:1, and any near-white
// label on a light fill. Inner scroll containers are scrolled (scrollIntoView) so every control is measured where it
// renders; a control that cannot be brought into view uncovered is counted as "not shown".
// Also checks that the page opts out of browser auto-dark (meta color-scheme "only light"), which re-colours fills but
// not labels and caused pale fills with white labels on a phone.
const {PNG} = require('pngjs');
const pages = process.argv.slice(2).filter(a => !a.startsWith('--'));
const PAGES = pages.length ? pages : ['design/preview.html', 'design/today-mockup.html'];
const LOOKS = (process.env.LOOK || 'precision,almanac,daylight').split(',');
// dark (data-theme=dark on the whole page) is not shipped since 2026-12-17; THEME=light,dark checks the reserved dark scope
const THEMES = (process.env.THEME || 'light').split(',');
const STATES = (process.env.STATES || 'default,hover,pressed,disabled,selected').split(',');
const WIDTHS = (process.env.WIDTHS || '390,1440').split(',').map(Number);
const DPR = 2;
// local time every page is measured at (env NOW=ISO local time, or off): a Monday morning, just after "Morning run" (06:30 to 07:00) on the sample day
const NOW = process.env.NOW === 'off' ? null : new Date(process.env.NOW || '2026-12-14T07:20:00');
const SEL = 'button,a[href],a[data-act],[role=button],[role=tab],[role=menuitem],[role=radio],[role=checkbox],[role=switch],.btn,.chip,.tab-add,input[type=submit],input[type=button]';
// mockup scenes: clicks inside the first board frame (B) that open each sheet or mode
const B = '#f-board .frame:first-child ';
const SCENES = {
  rest: [],
  toast: [B + '[data-act="todo.tick|0"]'],
  quick: [B + '.tab-add', ['fill', '#qa-board', 'buy oat milk']],
  banner: [B + '[data-act="banner.menu"]'],
  weather: [B + '[data-act="weather.open"]'],
  edit: [B + '[data-act="lay.edit"]'],
  wset: [B + '[data-act="lay.edit"]', B + '.wgrid [data-act="lay.set|0"]'],
  gallery: [B + '[data-act="lay.edit"]', B + '[data-act="lay.add"]'],
};
// the new shell (app/index.html): the same sheets and edit mode on the real page (sheets live outside #shell)
const N = '.board-top ';
const NEW_SCENES = {
  rest: [],
  quick: ['[data-act="quick.open"]', ['fill', '#qa', 'buy oat milk']],
  banner: ['[data-act="nav|settings"]:visible', '.row[data-act="banner.menu"]'],
  edit: [ '[data-act="nav|settings"]:visible', '.row[data-act="you.edit"]'],
  wset: [ '[data-act="nav|settings"]:visible', '.row[data-act="you.edit"]', '.wedit'],
  gallery: [ '[data-act="nav|settings"]:visible', '.row[data-act="you.edit"]', '[data-act="lay.add"]'],
  gallery2: [ '[data-act="nav|settings"]:visible', '.row[data-act="you.edit"]', '[data-act="lay.add"]', '[data-act="gal.pick|photos"]'],
  paywall: ['[data-act="nav|apps"]', '[data-act^="paywall|"]'],
};
// Training widget (page app/index.html?widgets=training:L): every sheet, the logging state with the rest timer, the done state
const TW = '.widget[data-type="training"] ', TS = '.sheet ', TMORE = TW + '[data-act="t.sheet|more"]', TCK = [TW + '[data-act="t.sheet|checkin"]', TS + '[data-act="t.ck.save"]'];
const TRN_SCENES = {
  'trn-checkin': [TW + '[data-act="t.sheet|checkin"]'],
  'trn-checkin-night': [TW + '[data-act="t.sheet|checkin"]', TS + '[data-act="t.ck.seg|Night"]'],
  'trn-more': [TMORE],
  'trn-workout': [TMORE, TS + '[data-act="t.sheet|workout"]'],
  'trn-swap': [TMORE, TS + '[data-act="t.sheet|swap"]'],
  'trn-warm': [TMORE, TS + '[data-act="t.sheet|warm"]'],
  'trn-guided': [TMORE, TS + '[data-act="t.sheet|guided"]'],
  'trn-cardio': [TMORE, TS + '[data-act="t.sheet|cardio"]'],
  'trn-plates': [TMORE, TS + '[data-act="t.sheet|plates"]'],
  'trn-add': [TMORE, TS + '[data-act="t.sheet|add"]'],
  'trn-insights': [TMORE, TS + '[data-act="t.sheet|insights"]'],
  'trn-history': [TMORE, TS + '[data-act="tp.page|history"]'],
  'trn-start': [TMORE, TS + '[data-act="t.sheet|start"]'],
  'trn-ready': [...TCK, TW + '.rchip'],
  'trn-target': [...TCK, TW + '.rchip', TS + '[data-act="t.tg|Steps"]'],
  'trn-logging': [...TCK, TW + '[data-act="t.sheet|guided"]', TS + '[data-act="t.fl.log"]', TS + '[data-act="sheet.close"]'],
};
Object.assign(NEW_SCENES, TRN_SCENES);
const pick = (env, all) => env ? env.split(',') : all;

const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]) };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const med = (arr, i) => { const v = arr.map(c => c[i]).sort((a, b) => a - b); return v[v.length >> 1] };

async function setup(p, look, theme) {
  if (await p.$('#c-look')) await p.click('#c-look [data-v=' + look + ']'); else await p.evaluate(l => document.documentElement.setAttribute('data-look', l), look);
  // animations jump to their end state (a paused entrance animation left re-rendered sheets and frames half faded in)
  await p.addStyleTag({content: '*,*::before,*::after{transition:none!important;animation-duration:1ms!important;animation-delay:0s!important;animation-iteration-count:1!important;caret-color:transparent!important}' +
    '[data-bt-t],[data-bt-t] *:not(svg):not(svg *){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}' +
    '[data-bt-t]::before,[data-bt-t]::after,[data-bt-t] *::before,[data-bt-t] *::after{color:transparent!important}' +
    '[data-bt-t] svg{color:var(--bt-ic)!important}[data-bt-i] svg,[data-bt-i] img.icon{visibility:hidden!important}[data-bt-i].tick:not([aria-pressed="true"])>span,[data-bt-i] .tick:not([aria-pressed="true"])>span{border-color:transparent!important}' +
    '::-webkit-scrollbar{display:none}html.bt-hit *{pointer-events:auto!important}'});
  await applyTheme(p, theme);
}
const applyTheme = (p, theme) => theme === 'dark' && p.evaluate(() => {
  document.documentElement.setAttribute('data-theme', 'dark');
  document.querySelectorAll('[data-theme="light"]').forEach(e => e.setAttribute('data-theme', 'dark'));
});

// look signature: same classes, colours and backdrop render the same, so each signature is measured once
const SIGFN = `window.__btSig = function (e) {
  const cs = getComputedStyle(e), theme = (e.closest('[data-theme]') || document.documentElement).getAttribute('data-theme') || 'light', app = (e.closest('[data-app]') || document.documentElement).getAttribute('data-app') || '';
  let bgA = '', op = 1; for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); op *= +s.opacity; if (a !== e && !bgA && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || s.backdropFilter !== 'none')) bgA = s.backgroundColor + s.backgroundImage.slice(0, 60) + s.backdropFilter }
  const sv = e.querySelector('svg');
  return [e.tagName, [...e.classList].filter(c => !/^is-(scrolled|on)$/.test(c)).sort().join('.'), theme, app, cs.color, cs.backgroundColor, cs.backgroundImage.slice(0, 80), cs.borderColor, op.toFixed(2), bgA, sv ? getComputedStyle(sv).color + getComputedStyle(sv).fill : '', ['aria-pressed', 'aria-checked', 'aria-selected', 'aria-current', 'disabled'].map(a => e.getAttribute(a)).join(','), cs.fontWeight, Math.round(parseFloat(cs.fontSize))].join('|') }`;
// tag every candidate control; return the ones that render (not display:none / zero size)
const tag = async p => { await p.evaluate(SIGFN); return p.evaluate(SEL => {
  document.querySelectorAll('[data-bt]').forEach(e => e.removeAttribute('data-bt'));
  const out = [];
  document.querySelectorAll(SEL).forEach(e => {
    if (e.closest('#controls,.controls,[data-bt-skip]')) return;
    const r = e.getBoundingClientRect(); if (r.width < 6 || r.height < 6) return;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return;
    let o = 1; for (let a = e; a; a = a.parentElement) o *= +getComputedStyle(a).opacity; if (o < .05) return;
    e.setAttribute('data-bt', out.length); out.push(window.__btSig(e));
  });
  return out;
}, SEL) };

// bring control i into view (scrolls every scrolling ancestor), then list all tagged controls now visible and uncovered
const visibleNow = (p, ids) => p.evaluate(ids => {
  const res = [];
  document.documentElement.classList.add('bt-hit'); // one style recalc per call, not per control
  try {
  for (const i of ids) {
    const e = document.querySelector('[data-bt="' + i + '"]'); if (!e) continue;
    const r = e.getBoundingClientRect();
    let L = Math.max(0, r.left), T = Math.max(0, r.top), R = Math.min(innerWidth, r.right), Bm = Math.min(innerHeight, r.bottom);
    if (R - L < 6 || Bm - T < 6) continue; // off screen: skip the ancestor walk
    for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const ar = a.getBoundingClientRect(); if (s.overflowX !== 'visible') { L = Math.max(L, ar.left); R = Math.min(R, ar.right) } if (s.overflowY !== 'visible') { T = Math.max(T, ar.top); Bm = Math.min(Bm, ar.bottom) }
    }
    if (R - L < 6 || Bm - T < 6) continue;
    // uncovered: the centre and two inner points hit the control or something inside it
    // hit test with pointer-events forced on, so see-through overlays (blur fades, an idle top bar) count as covering
    const pts = [[(L + R) / 2, (T + Bm) / 2], [L + (R - L) * .3, (T + Bm) / 2], [L + (R - L) * .7, (T + Bm) / 2]];
    const hitOk = pts.every(([x, y]) => { const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h)) });
    if (!hitOk) continue;
    if (false && !pts.every(([x, y]) => { const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h) || h.contains(e) && h.closest('label') === h) })) continue;
    // only fully visible controls are measured, so partial clipping cannot fake a pass
    if (R - L < r.width - 1 || Bm - T < r.height - 1) continue;
    const cs = getComputedStyle(e);
    const name = (e.getAttribute('aria-label') || e.textContent || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const theme = (e.closest('[data-theme]') || document.documentElement).getAttribute('data-theme') || 'light';
    const app = (e.closest('[data-app]') || {}).getAttribute ? e.closest('[data-app]').getAttribute('data-app') : '';
    const sig = window.__btSig(e);
    res.push({sig, i, x: L, y: T, bw: R - L, bh: Bm - T, area: (R - L) * (Bm - T), name, cls: e.tagName.toLowerCase() + '.' + [...e.classList].join('.'), theme, app, fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight)});
  }
  } finally { document.documentElement.classList.remove('bt-hit') }
  return res;
}, ids);

// state helpers (CSS.forcePseudoState for :hover/:active; attributes for disabled/selected), all reversible
async function setState(p, cdp, state, ids, on) {
  if (state === 'hover' || state === 'pressed') {
    // node ids come from one DOM snapshot per scene (cdp.nodes, in data-bt order); fetching the document per batch was the slow part
    await Promise.all(ids.map(i => cdp.nodes[i] && cdp.send('CSS.forcePseudoState', {nodeId: cdp.nodes[i], forcedPseudoClasses: on ? (state === 'hover' ? ['hover'] : ['hover', 'active', 'focus', 'focus-visible']) : []}).catch(() => {})));
  } else if (state === 'disabled' || state === 'selected') {
    await p.evaluate(([state, ids, on]) => {
      for (const i of ids) {
        const e = document.querySelector('[data-bt="' + i + '"]'); if (!e) continue;
        if (state === 'disabled') {
          if (!('disabled' in e) && e.getAttribute('role') !== 'button') continue; // links have no disabled state
          if (on) { e.dataset.btD = (e.disabled ? 1 : 0) + '|' + (e.getAttribute('aria-disabled') || ''); if ('disabled' in e) e.disabled = true; e.setAttribute('aria-disabled', 'true') }
          else if (e.dataset.btD != null) { const [d, a] = e.dataset.btD.split('|'); if ('disabled' in e) e.disabled = d === '1'; a ? e.setAttribute('aria-disabled', a) : e.removeAttribute('aria-disabled'); delete e.dataset.btD }
        } else {
          // flip the control's own selection attribute; tabs and radios get one if they have none
          const role = e.getAttribute('role');
          const att = ['aria-pressed', 'aria-checked', 'aria-selected', 'aria-current'].find(a => e.hasAttribute(a)) || (role === 'tab' ? 'aria-selected' : role === 'radio' || role === 'switch' || role === 'checkbox' ? 'aria-checked' : e.classList.contains('chip') ? 'aria-pressed' : null);
          if (!att) continue;
          if (on) { e.dataset.btS = att + '|' + (e.getAttribute(att) == null ? '\u0000' : e.getAttribute(att)); const v = e.getAttribute(att); e.setAttribute(att, v === 'true' || v === 'page' || v === 'date' ? 'false' : (att === 'aria-current' ? 'page' : 'true')) }
          else if (e.dataset.btS) { const [a, v] = e.dataset.btS.split('|'); v === '\u0000' ? e.removeAttribute(a) : e.setAttribute(a, v); delete e.dataset.btS }
        }
      }
    }, [state, ids, on]);
  }
}
const hasState = (p, state, ids) => state === 'selected' ? p.evaluate(ids => ids.filter(i => { const e = document.querySelector('[data-bt="' + i + '"]'); return e && (['aria-pressed', 'aria-checked', 'aria-selected', 'aria-current'].some(a => e.hasAttribute(a)) || /^(tab|radio|switch|checkbox)$/.test(e.getAttribute('role') || '') || e.classList.contains('chip')) }), ids) : state === 'disabled' ? p.evaluate(ids => ids.filter(i => { const e = document.querySelector('[data-bt="' + i + '"]'); return e && ('disabled' in e || e.getAttribute('role') === 'button') }), ids) : ids;

// wait until the page stops changing (lazy widgets fill in on idle): 1.2 s with no DOM change, 15 s at most
const settle = p => p.evaluate(() => new Promise(done => { let t; const end = () => { mo.disconnect(); clearTimeout(cap); done() }; const mo = new MutationObserver(ms => { if (ms.every(m => m.type === 'attributes' && /^data-bt/.test(m.attributeName))) return; clearTimeout(t); t = setTimeout(end, 1200) }); const cap = setTimeout(end, 15000); mo.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true}); t = setTimeout(end, 1200) }));
async function shoot(p, box) { return PNG.sync.read(await p.screenshot({clip: box})) }

// measure a batch of visible controls in one state from three renders
async function measureBatch(p, cdp, items, state, ctx, out) {
  const ids = items.map(t => t.i);
  const sids = await hasState(p, state, ids); if (!sids.length) return;
  const its = items.filter(t => sids.includes(t.i));
  await setState(p, cdp, state, sids, true); await p.waitForTimeout(30);
  // positions can move in a state (e.g. pressed scale); re-read rects
  const rects = await p.evaluate(ids => ids.map(i => { const e = document.querySelector('[data-bt="' + i + '"]'); if (!e) return [0, 0, 0, 0]; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }), sids);
  // controls drawn inside a scaled-down preview frame (preview.html shows devices at 28-60 %): their 4-8 px text and
  // icons are sub-pixel blends, so the mark colour is read from CSS (opaque colours only) and the fill from pixels.
  const marks = await p.evaluate(ids => ids.map(i => { const e = document.querySelector('[data-bt="' + i + '"]'); if (!e || !e.offsetWidth) return {hasText: true, hasIcon: true};
    const hasText = [...e.childNodes].some(function f(n) { return n.nodeType === 3 ? !!n.textContent.trim() : n.nodeType === 1 && n.tagName !== 'svg' && getComputedStyle(n).display !== 'none' && [...n.childNodes].some(f) });
    const hasIcon = !!e.querySelector('svg,img');
    const sc = e.getBoundingClientRect().width / e.offsetWidth; if (sc > .9) return {hasText, hasIcon};
    let op = 1; for (let a = e; a; a = a.parentElement) op *= +getComputedStyle(a).opacity;
    const rgb = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(Number); return v.length > 3 && v[3] < 1 ? null : v.slice(0, 3) };
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n, t = null; while ((n = tw.nextNode())) if (n.textContent.trim() && !n.parentElement.closest('svg')) { t = getComputedStyle(n.parentElement); break }
    // an empty tick's mark is its ring (the icon pass hides it with the check), measured from pixels: its hidden check's colour is not a mark
    const ring = e.matches('.tick:not([aria-pressed="true"])');
    const sv = e.querySelector('svg'); const ok = x => x && op > .99 && x.visibility !== 'hidden';
    return {hasText, hasIcon, sc, t: ok(t) ? rgb(t.color) : null, i: sv && ok(getComputedStyle(sv)) && !ring ? rgb(getComputedStyle(sv).color) : null} }), sids);
  // one clip around the whole batch (screenshots are the slow part)
  const vw = await p.evaluate(() => [innerWidth, innerHeight]);
  const x0 = Math.max(0, Math.floor(Math.min(...rects.map(r => r[0])))), y0 = Math.max(0, Math.floor(Math.min(...rects.map(r => r[1]))));
  const x1 = Math.min(vw[0], Math.ceil(Math.max(...rects.map(r => r[0] + r[2])))), y1 = Math.min(vw[1], Math.ceil(Math.max(...rects.map(r => r[1] + r[3]))));
  if (x1 - x0 < 2 || y1 - y0 < 2) { await setState(p, cdp, state, sids, false); return }
  const box = {x: x0, y: y0, width: x1 - x0, height: y1 - y0};
  // The three renders only mean something if nothing else repainted between them (a widget filling in, an icon sprite arriving, a clock tick):
  // after C the page is shot again as A was, and if that differs inside a measured control the batch is taken again.
  let A, Bt, C;
  for (let take = 1; ; take++) {
    A = await shoot(p, box);
    await p.evaluate(ids => ids.forEach(i => { const e = document.querySelector('[data-bt="' + i + '"]'); if (!e) return; e.querySelectorAll('svg').forEach(s => s.style.setProperty('--bt-ic', getComputedStyle(s).color)); e.setAttribute('data-bt-t', '') }), sids);
    Bt = await shoot(p, box);
    await p.evaluate(ids => ids.forEach(i => { const e = document.querySelector('[data-bt="' + i + '"]'); if (e) e.setAttribute('data-bt-i', '') }), sids);
    C = await shoot(p, box);
    await p.evaluate(() => document.querySelectorAll('[data-bt-t],[data-bt-i]').forEach(e => { e.removeAttribute('data-bt-t'); e.removeAttribute('data-bt-i') }));
    const A2 = await shoot(p, box);
    let moved = 0;
    for (const r of rects) for (let y = Math.max(0, Math.floor((r[1] - y0) * DPR)); y < Math.min(A.height, Math.ceil((r[1] + r[3] - y0) * DPR)); y++) for (let x = Math.max(0, Math.floor((r[0] - x0) * DPR)); x < Math.min(A.width, Math.ceil((r[0] + r[2] - x0) * DPR)); x++) { const j = (y * A.width + x) * 4; if (Math.abs(A.data[j] - A2.data[j]) + Math.abs(A.data[j + 1] - A2.data[j + 1]) + Math.abs(A.data[j + 2] - A2.data[j + 2]) > 45) moved++ }
    if (moved < 12 || take === 5) { if (moved >= 12) process.stderr.write('unstable after 5 takes: ' + its.map(t => t.name).slice(0, 4).join(', ') + '\n'); break }
    await settle(p);
  }
  await setState(p, cdp, state, sids, false);
  // ownership: each device pixel belongs to the smallest control that contains it (nested controls)
  const W = A.width, H = A.height, own = new Int32Array(W * H).fill(-1);
  const order = its.map((t, k) => [k, rects[k]]).sort((a, b) => b[1][2] * b[1][3] - a[1][2] * a[1][3]);
  for (const [k, r] of order) for (let y = Math.max(0, Math.floor((r[1] - y0) * DPR)); y < Math.min(H, Math.ceil((r[1] + r[3] - y0) * DPR)); y++) for (let x = Math.max(0, Math.floor((r[0] - x0) * DPR)); x < Math.min(W, Math.ceil((r[0] + r[2] - x0) * DPR)); x++) own[y * W + x] = k;
  const px = (img, j) => [img.data[j * 4], img.data[j * 4 + 1], img.data[j * 4 + 2]];
  const d = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const buckets = its.map(() => ({t: [], i: [], fill: []}));
  for (let j = 0; j < W * H; j++) {
    const k = own[j]; if (k < 0) continue;
    const a = px(A, j), b = px(Bt, j), c = px(C, j);
    const dt = d(a, b), di = d(b, c);
    if (dt > 45) buckets[k].t.push([dt, a, b]);
    else if (di > 45) buckets[k].i.push([di, b, c]);
    else if ((j & 7) === 0) buckets[k].fill.push(c);
  }
  if (process.env.DEBUG) { const fs = require('fs'), n = (global.__dbg = (global.__dbg || 0) + 1); fs.mkdirSync(process.env.DEBUG, {recursive: true}); [['A', A], ['B', Bt], ['C', C]].forEach(([nm, im]) => fs.writeFileSync(process.env.DEBUG + '/' + n + '-' + state + '-' + nm + '.png', PNG.sync.write(im))); its.forEach(t => t.dbg = n) }
  its.forEach((t, k) => {
    const res = {page: ctx.page, look: ctx.look, theme: ctx.theme, scene: ctx.scene, w: ctx.w, state, ...t};
    for (const [kind, need, key] of [['t', 4.5, 'lab'], ['i', 3, 'ico']]) {
      // a control with no text has no label: pixels that change with the label pass are its icon's edge
      // and a control with neither text nor an icon (an overlay such as edit mode's tap-to-edit layer) has no mark at all
      if (!marks[k].hasText && !marks[k].hasIcon) continue;
      const s = kind === 't' && !marks[k].hasText ? (buckets[k].i.push(...buckets[k].t), []) : buckets[k][kind]; if (s.length < 12) continue;   // fewer changed pixels than the 12 a stable take may move (above) are render noise on an edge, not a mark (an empty tick's ring read 8 noisy edge pixels as an "icon", 2026-12-23)
      // fill = median of the strongest-differing half (what is under the mark); mark colour = the pixel at the 80th
      // percentile of contrast against that fill, i.e. the stroke's core, not its anti-aliased edge (thin 1.6 px icon
      // strokes and text edges blend with the fill and read 15-25 % low with a plain median). Faded or translucent
      // marks have no strong core pixels, so they still fail.
      s.sort((x, y) => y[0] - x[0]); const top = s.slice(0, Math.max(4, s.length >> 1));
      const bg = [0, 1, 2].map(i => med(top.map(v => v[2]), i));
      const byR = top.map(v => [ratio(v[1], bg), v[1]]).sort((x, y) => x[0] - y[0]);
      const css = marks[k][kind];
      const fg = css || byR[Math.min(byR.length - 1, Math.floor(byR.length * .8))][1];
      const r = ratio(fg, bg);
      const whiteOnLight = lum(fg) > .8 && lum(bg) > .3;
      res[key] = {fg: hex(fg), bg: hex(bg), r: +r.toFixed(2), ok: r >= need && !whiteOnLight, whiteOnLight, css: !!css};
    }
    if (buckets[k].fill.length) res.fill = hex([0, 1, 2].map(i => med(buckets[k].fill, i)));
    out.push(res);
  });
}

const SEEN = new Map();
const behindSheet = [];   // page controls under an open sheet: not measurable there, measured in the 'rest' scene
async function runScene(p, cdp, ctx, out, notShown) {
  const sigs = await tag(p);
  { const {root} = await cdp.send('DOM.getDocument', {depth: 0}); cdp.nodes = (await cdp.send('DOM.querySelectorAll', {nodeId: root.nodeId, selector: '[data-bt]'})).nodeIds }
  const sk = ctx.page + ctx.look + ctx.theme + ctx.w; if (!SEEN.has(sk)) SEEN.set(sk, new Set()); const seenSig = SEEN.get(sk);
  // one candidate per unseen signature; if it cannot be shown, the next control with that signature is tried
  const groups = new Map(); sigs.forEach((g, i) => { if (seenSig.has(g)) return; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i) });
  let left = [...groups.values()].map(q => q.shift());
  const sigOf = i => sigs[i];
  for (let guard = 0; left.length && guard < 1500; guard++) {
    // bring the first remaining control into view and measure everything visible with it
    await p.evaluate(i => { const e = document.querySelector('[data-bt="' + i + '"]'); e && e.scrollIntoView({block: 'center', inline: 'center'}) }, left[0]);
    await p.waitForTimeout(40);
    let vis = await visibleNow(p, left);
    if (!vis.some(v => v.i === left[0])) { const why = await p.evaluate(i => { const e = document.querySelector('[data-bt="' + i + '"]'); if (!e) return 'removed by a re-render'; const r = e.getBoundingClientRect(); document.documentElement.classList.add('bt-hit'); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); document.documentElement.classList.remove('bt-hit'); const f = e.closest('figure,section,[id]'); return (document.querySelector('.sheet') && !e.closest('.sheet') ? '@behind ' : '') + e.tagName.toLowerCase() + '.' + [...e.classList].join('.') + ' "' + (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30) + '" in ' + (f ? (f.id || f.className) : '') + ' under ' + (h ? h.tagName.toLowerCase() + '.' + [...h.classList].join('.') : 'nothing') }, left[0]); const g = groups.get(sigOf(left[0])); if (g && g.length) left.push(g.shift()); else (why.startsWith('@behind ') ? behindSheet : notShown).push(ctx.page + ' ' + ctx.look + ' ' + ctx.theme + ' ' + ctx.scene + ' ' + ctx.w + ' ' + why); left.shift(); if (!vis.length) continue }
    left = left.filter(i => !vis.some(v => v.i === i));
    // controls that render identically (same signature) are measured once per page, look, theme and width
    vis = vis.filter(v => { if (seenSig.has(v.sig)) return false; seenSig.add(v.sig); return true });
    if (!vis.length) continue;
    for (const st of STATES) await measureBatch(p, cdp, vis, st, ctx, out);
  }
}

(async () => {
  const out = [], notShown = [], optOut = [], errsAll = [], sceneFail = [];
  for (const page of PAGES) for (const w of WIDTHS) for (const look of LOOKS) for (const theme of THEMES) {
    const mock = /today-mockup/.test(page), fresh = /^app\//.test(page);
    const devs = mock ? (w > 700 ? pick(process.env.DEVS, ['phone', 'tablet', 'laptop']) : ['phone']) : [null];
    const scenes = mock ? pick(process.env.SCENES, Object.keys(SCENES)) : fresh ? pick(process.env.SCENES, Object.keys(NEW_SCENES).filter(k => /widgets=training/.test(page) ? k === 'rest' || k.startsWith('trn-') : !k.startsWith('trn-'))) : ['rest'];
    // tablet and laptop: the sheets open at the side with the same controls, so they take the scenes that differ
    for (const dev of devs) for (const scene of (dev === 'tablet' || dev === 'laptop') && !process.env.SCENES ? ['rest', 'quick', 'wset'] : scenes) {
      const {chromium} = require('playwright');
      for (let attempt = 1; attempt <= 3; attempt++) { let br; try {
      br = await chromium.launch(), cx = await br.newContext({viewport: {width: w, height: 900}, deviceScaleFactor: DPR});
      // a frozen clock, so every run sees the same day and hour: which blocks, chores and reminders are on Today follows the time
      // (Schedule's blocks show as passed, now or next by the hour, and the ticks' fill changes with it). NOW=off lets time run.
      if (NOW) await cx.clock.setFixedTime(NOW);
      await cx.addInitScript(() => { window.__btUpg = []; document.addEventListener('hub:upgraded', () => window.__btUpg.push(performance.now())); });
      const pg = await cx.newPage(); pg.on('pageerror', e => errsAll.push(page + ': ' + e.message));
      await cx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'hub.test') return r.fulfill({status: 200, body: ''}); const f = require('path').join(require('path').resolve(__dirname, '../..'), decodeURIComponent(u.pathname)); const fs = require('fs'); if (!fs.existsSync(f)) return r.fulfill({status: 404, body: ''}); r.fulfill({status: 200, contentType: /\.html$/.test(f) ? 'text/html' : /\.css$/.test(f) ? 'text/css' : /\.js$/.test(f) ? 'application/javascript' : /\.svg$/.test(f) ? 'image/svg+xml' : 'application/octet-stream', body: fs.readFileSync(f)}) });
      // the paywall scene looks at the locked "Get" state: every released app is open in dev, so ?own=none locks Budget and Pledge again (doors/dev-backends.js LOCKED_DEMO)
      await pg.goto('http://hub.test/' + page + (scene === 'paywall' && fresh ? (/\?/.test(page) ? '&' : '?') + 'own=none' : '')); await pg.waitForTimeout(+process.env.SETTLE || 1200);
      // and the apps' full widget code has arrived: at laptop width each app's widget is drawn first from its light code and drawn again with its
      // controls when the full code lands (doors/door.js 'hub:upgraded', 2 to 5 s in), so whether the Schedule widget's ticks were measured depended on
      // that race (the Daylight tick fail came and went between runs, 2026-12-25). The upgrades come when the page is idle, so their time varies: settled is 1 s after the last one, or 6 s in with none (a phone loads few); at most 10 s.
      await pg.waitForFunction(() => { const u = window.__btUpg || [], t = performance.now(); return (u.length ? t - Math.max(...u) > 1000 : t > 6000) && ![...document.querySelectorAll('.widget[data-state="loading"]')].some((w) => { const r = w.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0 }) }, null, {timeout: 10000, polling: 100}).catch(() => {});
      if (dev && await pg.$('#c-dev')) await pg.click('#c-dev [data-v=' + dev + ']');
      if (process.env.TODAY && await pg.$('#c-pages')) await pg.click('#c-pages [data-v=' + process.env.TODAY + ']');
      await setup(pg, look, theme); await pg.waitForTimeout(300);
      if (scene === 'rest' && dev !== 'tablet' && dev !== 'laptop') {
        const o = await pg.evaluate(() => { const m = document.querySelector('meta[name=color-scheme]'); return {meta: m && m.content, css: getComputedStyle(document.documentElement).colorScheme} });
        if (!o.meta || !/only/.test(o.meta) || !/only/.test(o.css)) optOut.push(page + ' ' + look + ' ' + theme + ': meta=' + o.meta + ' css=' + o.css);
      }
      let okScene = true;
      for (const st of (fresh ? NEW_SCENES : SCENES)[scene] || []) {
        try {
          if (Array.isArray(st)) { await pg.fill(st[1], st[2]) } else await pg.locator(st + ' >> visible=true').first().click({timeout: 4000});
          await pg.waitForTimeout(200);
        } catch (e) { okScene = false; notShown.push(page + ' ' + look + ' ' + dev + ' scene ' + scene + ': could not run step ' + st) ; break }
      }
      if (fresh) await settle(pg);
      await applyTheme(pg, theme);
      if (process.env.PROGRESS !== '0') process.stderr.write([page, w, look, theme, dev || '', scene, ((Date.now() - (global.__t0 || Date.now())) / 1000).toFixed(0) + 's', out.length].join(' ') + '\n'); global.__t0 = Date.now();
      if (okScene) { const cdp = await cx.newCDPSession(pg); await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); await runScene(pg, cdp, {page, look, theme, scene: (dev ? dev + ':' : '') + scene, w}, out, notShown) }
      await br.close();
        break } catch (e) { try { await br.close() } catch (_) {} ; const msg = page + ' ' + look + ' ' + theme + ' ' + (dev || '') + ' ' + scene + ': ' + e.message.split('\n')[0]; process.stderr.write('retry ' + attempt + ' ' + msg + '\n'); if (attempt === 3) sceneFail.push(msg) } }
    }
  }
  const fails = out.filter(r => (r.lab && !r.lab.ok) || (r.ico && !r.ico.ok));
  const key = r => [r.look, r.theme, r.state, r.cls, r.name, r.lab ? r.lab.fg + '/' + r.lab.bg : '', r.ico ? r.ico.fg + '/' + r.ico.bg : ''].join(' | ');
  const uniq = new Map(); for (const r of fails) { const k = key(r); if (!uniq.has(k)) uniq.set(k, r) }
  const measured = out.filter(r => r.lab || r.ico);
  console.log('buttons.js: ' + measured.length + ' control-state measurements (' + out.filter(r => r.lab).length + ' labels, ' + out.filter(r => r.ico).length + ' icons) over ' + PAGES.join(', ') + ' · looks ' + LOOKS.join('/') + ' · ' + THEMES.join('/') + ' · ' + STATES.join('/'));
  console.log('below target: ' + fails.length + ' (' + uniq.size + ' distinct)');
  for (const r of [...uniq.values()].slice(0, 200)) console.log('  FAIL ' + [r.page.replace('design/', ''), r.w, r.look, r.theme, r.scene, r.state].join(' ') + ' · ' + r.cls + ' "' + r.name + '"' + (r.dbg ? ' [dbg ' + r.dbg + ']' : '') + (r.lab && !r.lab.ok ? ' · label ' + r.lab.fg + ' on ' + r.lab.bg + ' ' + r.lab.r + (r.lab.whiteOnLight ? ' WHITE-ON-LIGHT' : '') : '') + (r.ico && !r.ico.ok ? ' · icon ' + r.ico.fg + ' on ' + r.ico.bg + ' ' + r.ico.r : ''));
  if (process.env.SHOW) for (const r of measured) console.log('  ok ' + key(r) + ' ' + (r.lab ? r.lab.r : '') + ' ' + (r.ico ? r.ico.r : ''));
  console.log('auto-dark opt-out: ' + (optOut.length ? 'MISSING ' + optOut.join('; ') : 'ok (meta color-scheme only light, root color-scheme only)'));
  console.log('not shown (could not be brought into view uncovered): ' + notShown.length);
  console.log('behind an open sheet (measured in the rest scene instead): ' + behindSheet.length);
  if (process.env.SHOW) notShown.slice(0, 50).forEach(x => console.log('  ' + x));
  console.log('scenes that could not run (browser closed 3 times): ' + (sceneFail.length ? sceneFail.join('; ') : 'none'));
  console.log('JS errors: ' + (errsAll.length ? [...new Set(errsAll)].join('; ') : 'none'));
  process.exitCode = fails.length || optOut.length || sceneFail.length ? 1 : 0;
})();
