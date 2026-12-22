// c3 nest film: Wren builds the nest under the hero, one coloured twig per app, and the finished nest opens into the Today screen
// (design/landing-c3.html, the story stage). Pinned while it plays; the still version shows the finished nest.
import { APPS, GROUND, NEST, LINES, RM, CAP, clamp, io, eo, lerp, quad, Wren, drawWren, onFrame } from '../../kits/c3/kit.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
const story = $('#c3-nest-film--top'), stage = $('#c3-nest-film--stage');
const heroL = $('#c3-nest-film--heroL'), nestL = $('#c3-nest-film--nestL'), boardWrap = $('#c3-nest-film--boardWrap'), cam = $('.scene .cam');
const main = Wren($('#c3-nest-film--wren-main'), { seed: .13 });
const arcs = $$('.scene .ntwig[data-i]').sort((a, b) => a.dataset.i - b.dataset.i), gtw = $$('.ground .gtwig'), items = $$('.app');
const nowName = $('#c3-nest-film--nowName'), nowLine = $('#c3-nest-film--nowLine'), nowCount = $('#c3-nest-film--nowCount'), nowBox = $('#c3-nest-film--now');
const PER = [NEST.cx + 6, NEST.rim - 38];
const wrenEl = $('#c3-nest-film--wren-main'), nestBack = $('.scene .nest-back'), camG = $('.scene .cam');
let onTop = false;
function wrenLayer(top) { if (top === onTop) return; onTop = top; if (top) camG.appendChild(wrenEl); else camG.insertBefore(wrenEl, nestBack); }
main.s = 1.15;
const P0 = .085, P1 = .78, P2 = .86;
let ps = 0, introStart = null, lastK = -2;
const board = $('.board'), boardCap = $('.board-cap'), sbRows = $$('.board .sb-r'), widgets = $$('.board .w');
let fit = 1, fitDirty = true;
function fitBoard() {
  fitDirty = false;
  const avail = innerHeight - (innerWidth > 700 ? 112 : 92) - boardCap.offsetHeight - 18;
  fit = Math.min(1, avail / board.offsetHeight);
  board.style.transformOrigin = '50% 0';
}
addEventListener('resize', () => fitDirty = true);
const pickPt = i => [GROUND[i][0] + 2, GROUND[i][1] - 38];

function storyP() {
  const r = story.getBoundingClientRect();
  const span = r.height - innerHeight;
  return span > 0 ? clamp(-r.top / span) : 0;
}
function setItems(k, all) {
  items.forEach((li, j) => { li.classList.toggle('done', all || j < k); li.classList.toggle('cur', !all && j === k); });
  if (k !== lastK) {
    lastK = k;
    const j = clamp(k, 0, 12);
    nowName.textContent = APPS[j][1];
    nowLine.textContent = all ? 'Keep scrolling to see what the nest becomes.' : LINES[j];
    nowCount.textContent = all ? '13 of 13' : `${j + 1} of 13`;
    nowBox.style.setProperty('--now-ink', `var(--ci-${APPS[j][0]})`);
    if (all) { nowName.textContent = 'All thirteen woven in'; nowBox.style.removeProperty('--now-ink'); }
  }
}
function frameStory(t, dt) {
  const p = storyP();
  ps = CAP ? lerp(ps, p, 1 - Math.exp(-dt / 70)) : lerp(ps, p, 1 - Math.exp(-dt / 90));
  if (Math.abs(ps - p) < .0004) ps = p;
  // text layers
  const a = clamp((ps - .012) / .035);
  heroL.style.opacity = 1 - a; heroL.style.transform = `translateY(${-28 * a}px)`;
  heroL.style.visibility = a >= 1 ? 'hidden' : 'visible';
  const b = clamp((ps - .052) / .03);
  const z = io(clamp((ps - P2) / (1 - P2 - .03)));
  nestL.style.opacity = b * (1 - clamp(z * 2.2)); nestL.style.transform = `translateY(${(1 - b) * 24}px)`;
  nestL.style.visibility = b > 0 && z < .5 ? 'visible' : 'hidden';
  // Wren
  main.carryKey = null; main.mood = 'idle'; main.hop = 0; main.lean = 0; main.fly = 0; main.r = 0; main.look = 0;
  let k = -1, u = 0;
  if (ps < P0) {
    if (introStart === null) introStart = t + 500;
    const it = clamp((t - introStart) / 2300);
    if (it < 1 && ps < .01) {
      const e = io(it);
      const [x, y] = quad([960, 60], [780, -70], PER, e);
      main.x = x; main.y = y; main.fly = it < .92 ? 1 : (1 - it) / .08; main.r = -10 * Math.sin(Math.PI * e);
    } else {
      main.x = PER[0]; main.y = PER[1];
      const since = t - (introStart + 2300);
      if (since > 0 && since < 700) main.hop = since / 600;
      if (since > 0 && since < 1500) main.mood = 'done';
    }
    arcs.forEach(e => e.style.strokeDashoffset = 1);
    gtw.forEach(g => g.style.opacity = 1);
    setItems(0, false);
  } else if (ps < P1) {
    const f = (ps - P0) / (P1 - P0) * 13;
    k = Math.min(12, Math.floor(f)); u = f - k;
    const G = pickPt(k), key = APPS[k][0];
    const ctrlOut = [(PER[0] + G[0]) / 2, Math.min(PER[1], G[1]) - 150];
    if (u < .38) {
      const e = io(u / .38);
      [main.x, main.y] = quad(PER, ctrlOut, G, e);
      main.fly = clamp(Math.min(u / .03, (.38 - u) / .04));
      main.r = Math.sign(G[0] - PER[0]) * 12 * Math.sin(Math.PI * e);
    } else if (u < .5) {
      const v = (u - .38) / .12;
      main.x = G[0]; main.y = G[1] + Math.sin(Math.PI * v) * 9;
      main.lean = Math.sin(Math.PI * v) * 6 * Math.sign(GROUND[k][2] || 1);
      main.look = Math.sin(Math.PI * v) * 3;
      if (v > .5) main.carryKey = key;
    } else if (u < .86) {
      const e = io((u - .5) / .36);
      const ctrlIn = [(PER[0] + G[0]) / 2 + 40, Math.min(PER[1], G[1]) - 190];
      [main.x, main.y] = quad(G, ctrlIn, PER, e);
      main.fly = clamp(Math.min((u - .5) / .03, (.86 - u) / .04));
      main.r = Math.sign(PER[0] - G[0]) * 12 * Math.sin(Math.PI * e);
      main.carryKey = key;
    } else {
      const v = (u - .86) / .14;
      main.x = PER[0]; main.y = PER[1] + Math.sin(Math.PI * v) * 4;
      main.lean = Math.sin(Math.PI * v * 2) * 5;
    }
    arcs.forEach((e, j) => e.style.strokeDashoffset = j < k ? 0 : j > k ? 1 : (u < .86 ? 1 : 1 - eo((u - .86) / .14)));
    gtw.forEach((g, j) => {
      const gone = j < k || (j === k && u >= .44);
      g.style.opacity = gone ? 0 : 1;
      g.setAttribute('transform', `translate(${GROUND[j][0]} ${GROUND[j][1] - (j === k && !gone ? 4 : 0)}) rotate(${GROUND[j][2]})`);
    });
    setItems(k, false);
  } else {
    main.x = PER[0]; main.y = PER[1];
    arcs.forEach(e => e.style.strokeDashoffset = 0);
    gtw.forEach(g => g.style.opacity = 0);
    if (ps < P2 + .02) { main.mood = 'done'; main.hop = ((ps - P1) / (P2 - P1) * 2) % 1; }
    setItems(13, true);
  }
  wrenLayer(Math.hypot(main.x - PER[0], main.y - PER[1]) > 70);
  drawWren(main, t);
  // the zoom into Today
  if (z > 0) {
    const sc = 1 + z * 2.4;
    cam.setAttribute('transform', `translate(${NEST.cx} ${NEST.rim}) scale(${sc.toFixed(4)}) translate(${-NEST.cx} ${-NEST.rim})`);
  } else cam.removeAttribute('transform');
  $('#c3-nest-film--art').style.opacity = 1 - clamp((z - .25) / .45);
  const bz = clamp((z - .35) / .5);
  if (fitDirty) fitBoard();
  boardWrap.style.opacity = eo(bz);
  boardWrap.style.visibility = bz > 0 ? 'visible' : 'hidden';
  sbRows.forEach((r, i) => { const k = eo(clamp((bz - .25 - i * .035) / .3)); r.style.opacity = k; r.style.transform = `translateX(${((1 - k) * -10).toFixed(2)}px)`; });
  widgets.forEach((r, i) => { const k = eo(clamp((bz - .3 - i * .06) / .35)); r.style.opacity = k; r.style.transform = `translateY(${((1 - k) * 10).toFixed(2)}px)`; });
  board.style.transform = `translateY(${(1 - eo(bz)) * 26}px) scale(${(fit * (.94 + .06 * eo(bz))).toFixed(4)})`;
}
  if (RM) {
    // the still, illustrated version: finished nest, Wren at home, happy
    main.x = PER[0]; main.y = PER[1]; main.mood = 'done'; drawWren(main, 0);
    arcs.forEach(e => e.style.strokeDashoffset = 0); gtw.forEach(g => g.style.opacity = 0);
  } else {
    arcs.forEach(e => { e.style.strokeDasharray = '1 1'; e.style.strokeDashoffset = 1; });
    onFrame((t, dt) => frameStory(t, dt));
  }
  window.__state = () => ({ ps, k: lastK });
}
