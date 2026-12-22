// c3 nav: the lockup, three page links, the pause switch for every animation, one action (design/landing-c3.html).
import { RM, state, setPaused, onFrame } from '../../kits/c3/kit.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const nav = $('#c3-nav--nav');
  $('#c3-nav--pause').addEventListener('click', e => { setPaused(!state.paused); e.currentTarget.setAttribute('aria-pressed', state.paused); e.currentTarget.setAttribute('aria-label', state.paused ? 'Play the animation' : 'Pause the animation'); });
  if (RM) addEventListener('scroll', () => nav.classList.toggle('solid', scrollY > 24), { passive: true });
  else onFrame(() => nav.classList.toggle('solid', scrollY > 24));
}
