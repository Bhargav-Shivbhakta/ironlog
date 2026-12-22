// c3 share: what Sam can do in each app, and the one sentence Wrenna shows before anything is shared (design/landing-c3.html).
import {  } from '../../kits/c3/kit.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
function sumShare() {
  const lv = { 0: [], 1: [], 2: [] };
  $$('#c3-share--sharePanel fieldset').forEach(f => { const c = f.querySelector('input:checked'); lv[c ? c.value : 0].push(f.dataset.app); });
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const parts = [];
  if (lv[2].length) parts.push('can change ' + list(lv[2]));
  if (lv[1].length) parts.push('can see ' + list(lv[1]));
  let s = parts.length ? 'Sam ' + parts.join(', and ') + '.' : 'Sam sees nothing yet.';
  if (lv[0].length) s += ' ' + list(lv[0]) + (lv[0].length > 1 ? ' stay' : ' stays') + ' yours.';
  $('#c3-share--sum').firstChild.textContent = s;
}
$$('#c3-share--sharePanel input').forEach(i => i.addEventListener('change', sumShare));
}
