// c2 tiles: the thirteen apps, each tile a working widget on the shared c2 household (design/landing-c2.html, boot).
import { W } from '../../kits/c2/kit.js';

export function mount(root){
  for(const t of root.querySelectorAll('.tile')) W[t.dataset.w](t.querySelector('.ws'),{who:'alex'});
}
