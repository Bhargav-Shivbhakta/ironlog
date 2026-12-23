// c3 scenes: the kitchen-table chapters (Grocery from the week's dinners, one pot of tacos for two Diet days, Chores and Budget), each played
// once as it comes into view, with Wren landing on the panel (design/landing-c3.html, product scenes). Settle up is live.
import { RM, clamp, io, eo, Wren, drawWren, onFrame } from '../../kits/c3/kit.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
const scenes = $$('[data-anim]').map(el => ({ el, kind: el.dataset.anim, start: null, rows: [...el.querySelectorAll('[data-r]')], bars: [...el.querySelectorAll('[data-bar]')],
  perch: el.querySelector('.perch .wren') ? Wren(el.querySelector('.perch .wren'), { seed: Math.random(), key: el.querySelector('.perch').dataset.key }) : null, done: false }));
function armScenes() {
  scenes.forEach(s => {
    const r = s.el.getBoundingClientRect();
    if (r.top < innerHeight * .8) { s.done = true; return; }
    s.rows.forEach(e => { e.style.opacity = 0; e.style.transform = 'translateY(8px)'; });
    s.bars.forEach(e => e.style.transform = s.kind === 'chores' ? 'scaleY(0)' : 'scaleX(0)');
  });
}
function frameScenes(t) {
  for (const s of scenes) {
    const r = s.el.getBoundingClientRect();
    const vis = r.bottom > -100 && r.top < innerHeight + 100;
    if (s.start === null && !s.done && r.top < innerHeight * .72) s.start = t;
    if (s.start !== null && !s.done) {
      const e = t - s.start;
      s.rows.forEach((el, i) => { const k = eo(clamp((e - 120 - i * 70) / 380)); el.style.opacity = k; el.style.transform = `translateY(${(1 - k) * 8}px)`; });
      s.bars.forEach((el, i) => { const k = eo(clamp((e - 200 - i * 25) / 520)); el.style.transform = s.kind === 'chores' ? `scaleY(${k.toFixed(4)})` : `scaleX(${k.toFixed(4)})`; });
      if (e > 1900) { s.done = true; s.rows.forEach(el => { el.style.opacity = ''; el.style.transform = ''; }); s.bars.forEach(el => el.style.transform = ''); }
    }
    if (s.perch && vis) {
      const w = s.perch;
      w.x = 58; w.y = 70; w.fly = 0; w.r = 0; w.hop = 0; w.mood = 'idle'; w.op = 1; w.carryKey = w.key;
      if (s.start !== null) {
        const e = t - s.start;
        if (e < 700) { const k = io(clamp(e / 700)); w.y = 70 - (1 - k) * 60; w.x = 58 + (1 - k) * 40; w.fly = 1 - clamp((e - 560) / 140); w.op = clamp(e / 160); }
        else if (e < 2200) { w.mood = 'done'; w.hop = clamp((e - 700) / 560); }
      } else if (!s.done) w.op = 0;
      drawWren(w, t);
    }
  }
}
const settle = $('#c3-scenes--settle');
settle.addEventListener('click', () => {
  const on = settle.classList.toggle('done');
  settle.textContent = on ? 'Settled' : 'Settle up';
  settle.closest('.settle').querySelector('b').textContent = on ? 'All square with Sam' : 'Sam owes you $42.10';
});
  if (RM) {
    $$('.perch .wren').forEach(el => { const w = Wren(el, { carryKey: el.closest('.perch').dataset.key }); drawWren(w, 0); });
  } else {
    armScenes();
    onFrame((t) => frameScenes(t));
  }
}
