// The c3 kit (from design/landing-c3.html): the thirteen apps, Wren (one drawing function for every Wren on the page), the one animation
// loop all c3 sections share, the pause switch and the capture clock (?capture: time moves only by window.__advance(ms)).
// Scoped CSS: site/landing/kits/c3/kit.css.
export const APPS = [["todo", "To-Do", "Plan", "Tasks for you, for Sam, or for both."], ["schedule", "Schedule", "Plan", "The day in blocks. A missed one gets replanned."], ["calendar", "Calendar", "Plan", "Swim at six, the dentist, Mum’s birthday."], ["clock", "Clock", "Plan", "Reminders, timers and a focus timer."], ["notes", "Notes", "Plan", "Checklists that reset, like the packing list."], ["training", "Training", "Health", "Sets, weights and the plate maths."], ["diet", "Diet", "Health", "Meals and protein, one plate per person."], ["water", "Water", "Health", "A glass at a time, through the day."], ["skin", "Skin", "Health", "Routines and photos, encrypted on your phone."], ["pledge", "Pledge", "Health", "A promise with a referee and a prize."], ["grocery", "Grocery", "Home", "The list from this week’s meals, with Cook."], ["chores", "Chores", "Home", "Turns, a fair share and points."], ["budget", "Budget", "Home", "Shared money, and who owes what."]];
export const GROUND = [[252.0, 688.0, -17], [335.2, 692.0, -14], [402.8, 687.0, -11], [486.1, 684.3, -8], [569.1, 690.0, -5], [636.7, 691.2, -2], [720.2, 685.2, 1], [296.1, 715.5, 4], [363.7, 721.4, 7], [447.3, 719.6, 10], [530.0, 714.2, 13], [597.6, 717.4, 16], [681.4, 722.0, -15]];
export const NEST = {"cx": 500, "cy": 356, "rim": 340};
export const LINES = APPS.map(a => a[3]);
const root = document.documentElement;
export const RM = root.classList.contains('rm');
export const CAP = /[?&]capture/.test(location.search);
export const state = { paused: false, T: 0 };
export const now = () => CAP ? state.T : performance.now();
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const eo = t => 1 - Math.pow(1 - t, 3);
export const lerp = (a, b, t) => a + (b - a) * t;
export const quad = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

/* ---------- Wren */
export function Wren(el, o = {}) {
  const q = s => el.querySelector(s);
  return Object.assign({ el, pos: q('.w-pos'), inn: q('.w-in'), wl: q('.w-wl'), wr: q('.w-wr'), eo: q('.w-eo'), eh: q('.w-eh'), tail: q('.w-tail'), fold: q('.w-fold'), feet: q('.w-feet'), carry: q('.w-carry'), waves: q('.w-waves'), dots: q('.w-dots'),
    x: 58, y: 70, s: 1, r: 0, fly: 0, carryKey: null, mood: 'idle', hop: 0, lean: 0, look: 0, seed: o.seed || 0, op: 1 }, o);
}
export function drawWren(w, t) {
  const amb = state.paused ? 0 : 1;
  const tt = state.paused ? 0 : t;
  const br = Math.sin((tt + w.seed * 997) / 3600 * 6.2832) * .02 * (1 - w.fly) * amb;
  const hopY = -Math.sin(clamp(w.hop) * Math.PI) * 16;
  w.pos.setAttribute('transform', `translate(${w.x.toFixed(2)} ${(w.y + hopY).toFixed(2)}) rotate(${(w.r + w.lean).toFixed(2)}) scale(${w.s}) translate(-58 -70)`);
  w.pos.style.opacity = w.op;
  const sq = w.hop > 0 && w.hop < 1 ? Math.sin(w.hop * Math.PI * 2) * .04 : 0;
  w.inn.setAttribute('transform', `translate(58 106) scale(${(1 + br - sq).toFixed(4)} ${(1 - br * .6 + sq).toFixed(4)}) translate(-58 -106)`);
  const ph = (tt + w.seed * 2311) % 5200;
  const bl = ph < 160 ? Math.max(.08, Math.abs(ph - 80) / 80) : 1;
  const happy = w.mood === 'done';
  w.eo.style.opacity = happy ? 0 : 1;
  w.eh.style.opacity = happy ? 1 : 0;
  const ly = w.mood === 'think' ? -3 : w.look;
  w.eo.setAttribute('transform', `translate(${w.mood === 'think' ? 2 : 0} ${ly}) translate(0 64) scale(1 ${bl.toFixed(3)}) translate(0 -64)`);
  const flap = w.fly > 0 ? Math.sin(t / 1000 * 6.2832 * 7.5) : 0;
  const a = flap * 34 - 6;
  w.wl.style.opacity = w.wr.style.opacity = w.fly;
  w.wl.setAttribute('transform', `rotate(${a.toFixed(2)} 34 66)`);
  w.wr.setAttribute('transform', `rotate(${(-a).toFixed(2)} 82 66)`);
  w.fold.style.opacity = 1 - w.fly;
  w.feet.setAttribute('transform', `translate(0 ${(-w.fly * 5).toFixed(2)})`);
  const wag = happy ? Math.sin(tt / 1000 * 6.2832 * 3) * 9 * amb : (w.mood === 'listen' ? -10 : Math.sin((tt + w.seed * 500) / 1000 * 1.7) * 1.5 * amb);
  w.tail.setAttribute('transform', `rotate(${wag.toFixed(2)} 82 60)`);
  if (w.carry) {
    w.carry.style.opacity = w.carryKey ? 1 : 0;
    if (w.carryKey && w.carry.dataset.k !== w.carryKey) { w.carry.style.setProperty('--tw', `var(--c-${w.carryKey})`); w.carry.dataset.k = w.carryKey; }
  }
  if (w.waves) {
    const lis = w.mood === 'listen';
    w.waves.style.opacity = lis ? 1 : 0;
    if (lis) [...w.waves.children].forEach((p, i) => p.style.opacity = (.35 + .65 * (.5 + .5 * Math.sin(t / 1000 * 6.2832 * 1.6 - (i % 2) * 1.1))).toFixed(3));
  }
  if (w.dots) {
    const th = w.mood === 'think';
    w.dots.style.opacity = th ? 1 : 0;
    if (th) [...w.dots.children].forEach((c, i) => c.setAttribute('transform', `translate(0 ${(-Math.max(0, Math.sin(t / 1000 * 6.2832 * 1.4 - i * .9)) * 6).toFixed(2)})`));
  }
}

/* ---------- the pause switch: every c3 section on the page */
export function setPaused(on) { state.paused = on; document.querySelectorAll('.lp-c3').forEach((w) => w.classList.toggle('is-paused', on)); }

/* ---------- one loop for every c3 section: fn(t, dt) each frame (never under reduced motion; the sections draw their still version then) */
const fns = [];
let started = false, lastT = null;
function frame(t) {
  const dt = lastT === null ? 16 : Math.min(64, t - lastT); lastT = t;
  for (const f of fns) f(t, dt);
}
export function onFrame(fn) {
  fns.push(fn);
  if (started || RM) return;
  started = true;
  // after every section has mounted (they mount in one task)
  queueMicrotask(() => {
    if (CAP) { window.__advance = ms => { state.T += ms; frame(state.T); }; frame(0); }
    else { const loop = t => { frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  });
}
