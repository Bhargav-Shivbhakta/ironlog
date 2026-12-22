// "How this works" (TRN-007): shown once the first time the app pages open, and from the info button at any time.
import { openSheet } from '../../core/ui/sheet.js';
import { ic, esc } from './html.js';

export const HELP = [
  ['play', 'Start', 'Check in, then tap Log set. Guided takes you one set at a time.'],
  ['pencil', 'Log', 'Change weight and reps, then tick the set. The next exercise opens by itself.'],
  ['timer', 'Rest', 'A rest timer starts after each set.'],
  ['info', 'Words', 'Easy, Good and Hard are how a set felt. A new best is your best ever.'],
];
export function helpSheet() {
  const h = openSheet({ title: 'How this works', detent: 'medium', body: `<ul class="list tr-help">${HELP.map(([i, t, x]) => `<li class="row">${ic(i)}<span class="row-text"><span class="row-title">${esc(t)}</span><span class="row-sub">${esc(x)}</span></span></li>`).join('')}</ul>`,
    footer: '<button type="button" class="btn btn--primary" data-act="tp.help.ok">Got it</button>' });
  h.el.dataset.app = 'training'; h.el.classList.add('tr-help-sheet');
  return h;
}
