// c3 Hey Wren: pick a sentence, press the button, and Wren listens, thinks and answers from the apps (design/landing-c3.html). A demo:
// the page never uses the microphone.
import { RM, now, clamp, eo, Wren, drawWren, onFrame } from '../../kits/c3/kit.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
const ASKS = [
  { say: 'Hey Wren, add milk and eggs to the list.', app: 'grocery', icon: 'shopping-basket', title: 'Added milk and eggs to Grocery', sub: '2 L and a dozen, in Dairy. Sam sees it too.' },
  { say: 'Hey Wren, remind Sam about the bins at eight.', app: 'clock', icon: 'alarm-clock', title: 'Reminder for Sam at 20:00', sub: 'Put the bins out. It rings on Sam’s phone.' },
  { say: 'Hey Wren, what’s for dinner tonight?', app: 'diet', icon: 'chef-hat', title: 'Chicken tacos at 19:30', sub: 'From this week’s plan. You have everything except limes.' },
];
const hey = Wren($('#c3-hey-wren--wren-hey'), { seed: .71 });
const rings = $$('.hey-ring');
const heyGo = $('#c3-hey-wren--heyGo'), heyGoT = $('#c3-hey-wren--heyGoT'), heard = $('#c3-hey-wren--heard'), hstate = $('#c3-hey-wren--hstate'), result = $('#c3-hey-wren--result');
let heyStart = null, heyAsk = 0, heyFinal = false;
function startHey() {
  if (heyStart !== null && !heyFinal) return;
  heyAsk = +($('input[name="ask"]:checked') || { value: 0 }).value;
  heyStart = now(); heyFinal = false;
  heyGo.setAttribute('aria-disabled', 'true'); heyGoT.textContent = 'Listening…';
  result.style.opacity = 0; result.style.transform = 'translateY(10px)'; result.classList.remove('on');
  hstate.textContent = 'Listening';
  if (RM) finishHey();
}
function finishHey() {
  const a = ASKS[heyAsk];
  heard.textContent = `“${a.say}”`;
  $('#c3-hey-wren--rTile').style.setProperty('--a', `var(--c-${a.app})`);
  $('#c3-hey-wren--rIcon').setAttribute('href', `#i-${a.icon}`);
  $('#c3-hey-wren--rTitle').textContent = a.title; $('#c3-hey-wren--rSub').textContent = a.sub;
  hstate.textContent = 'Done. ' + a.title + '.';
  heyGo.removeAttribute('aria-disabled'); heyGoT.textContent = 'Say it again';
  result.style.opacity = 1; result.style.transform = 'none'; result.classList.add('on');
  heyFinal = true;
}
heyGo.addEventListener('click', startHey);
$('#c3-hey-wren--undo').addEventListener('click', () => { hstate.textContent = 'Undone. Nothing was changed.'; result.style.opacity = 0; result.classList.remove('on'); heyGo.focus(); heyStart = null; heyFinal = false; heyGoT.textContent = 'Say “Hey Wren”'; heard.innerHTML = '<span class="q">Wren listens for “Hey Wren”.</span>'; });
let frameHey = function (t) {
  const r = $('#hey').getBoundingClientRect();
  if (r.bottom < -50 || r.top > innerHeight + 50) return;
  hey.x = 58; hey.y = 70; hey.s = 1; hey.fly = 0; hey.r = 0; hey.lean = 0; hey.hop = 0; hey.mood = 'idle'; hey.look = 0;
  if (heyStart !== null) {
    const e = t - heyStart, a = ASKS[heyAsk];
    if (e < 2100 && !RM) {
      hey.mood = 'listen'; hey.lean = -6 * eo(clamp(e / 260));
      const words = a.say.split(' ');
      const n = Math.floor(clamp((e - 300) / 1500) * words.length);
      const txt = words.slice(0, n).join(' ');
      rings.forEach((c, i) => { const q = ((e + i * 700) % 1400) / 1400; c.setAttribute('transform', `translate(58 70) scale(${(1 + q * .45).toFixed(3)}) translate(-58 -70)`); c.style.opacity = (1 - q) * .7; });
      if (heard.dataset.t !== txt) { heard.dataset.t = txt; heard.textContent = n ? `“${txt}${n < words.length ? '…' : '”'}` : ''; }
    } else if (e < 2900 && !RM) {
      rings.forEach(c => c.style.opacity = 0);
      hey.mood = 'think'; if (hstate.textContent !== 'Thinking') hstate.textContent = 'Thinking';
      if (heard.dataset.t !== 'full') { heard.dataset.t = 'full'; heard.textContent = `“${a.say}”`; }
    } else {
      if (!heyFinal) finishHey();
      const d = e - 2900;
      if (d < 600) hey.hop = d / 600;
      if (d < 2400) hey.mood = 'done';
      const k = eo(clamp(d / 320));
      result.style.opacity = k; result.style.transform = `translateY(${(1 - k) * 10}px)`;
    }
  }
  drawWren(hey, t);
};
  if (RM) {
    drawWren(hey, 0);
    frameHey = (t) => { const a = heyStart !== null; hey.mood = a && heyFinal ? 'done' : 'idle'; drawWren(hey, 0); };
    heyGo.addEventListener('click', () => frameHey(0));
  } else onFrame((t) => frameHey(t));
}
