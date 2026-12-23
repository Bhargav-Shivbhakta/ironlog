// c2 tiles: the thirteen apps, each tile a working widget on the shared c2 household (design/landing-c2.html, boot).
// The tiles follow the app's own order (Plan, Health, Home, as in its sidebar); Wren sits by each group's title.
import { W, wren } from '../../kits/c2/kit.js';

export function mount(root){
  for(const t of root.querySelectorAll('.tile')) W[t.dataset.w](t.querySelector('.ws'),{who:'alex'});
  root.querySelectorAll('.band > h3').forEach((h, i)=>{ if (!h.querySelector('.mz')) h.insertAdjacentHTML('afterbegin', wren('idle')); h.classList.add('with-wren'); });
}
