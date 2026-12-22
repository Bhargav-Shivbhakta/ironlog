// Exercise demos, our own (CEO 2026-12-22: no licence budget): one calm line figure in the kit colours, side view, moving between the start and the
// working position in a 2 s loop. With reduced motion it is a still: the start position, and the working position as a faint second figure.
// A figure is two poses of one skeleton (joint angles, worked out to points here), plus the equipment that moves with the hands or stays put.
// demoFor(name) finds the figure for an exercise name (the 40 most used in the ready programmes by their library names, the rest by the movement words
// in the name); demoSVG(name, {still}) draws it, or '' when there is none. Pure strings: no DOM.
import { escapeHTML as esc } from '../../core/widgets/frame.js';

const L = { torso: 30, neck: 11, ua: 17, fa: 15, th: 23, sh: 23, ft: 8 }, FLOOR = 112;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
// two-bone reach from S towards T (lengths a, b); of the two bends, the one the preference picks: r, l, u, d (furthest right, left, up, down)
function reach(S, T, a, b, pref) {
  const dx = T[0] - S[0], dy = T[1] - S[1], d = Math.max(0.01, Math.min(a + b - 0.01, Math.hypot(dx, dy))), th = Math.atan2(dy, dx);
  const k = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const M = [-1, 1].map((s) => [S[0] + a * Math.cos(th + s * k), S[1] + a * Math.sin(th + s * k)]);
  const score = { r: (p) => p[0], l: (p) => -p[0], u: (p) => -p[1], d: (p) => p[1] }[pref || 'd'];
  const mid = score(M[0]) >= score(M[1]) ? M[0] : M[1], u = [Math.cos(Math.atan2(T[1] - S[1], T[0] - S[0])), Math.sin(Math.atan2(T[1] - S[1], T[0] - S[0]))];
  return [S, mid, Math.hypot(dx, dy) > a + b ? [S[0] + u[0] * (a + b), S[1] + u[1] * (a + b)] : T];
}
const foot = (A, deg) => [A[0] + Math.sin(deg * Math.PI / 180) * L.ft, A[1] + Math.cos(deg * Math.PI / 180) * L.ft];
// a pose by where things are: P hip, N neck (or t, the torso's lean from upright, + forward), A1 A2 ankles, W1 W2 wrists, f1 f2 foot angle (90 = flat forward),
// k / k2 and e / e2 the way the knees and elbows bend (r l u d). Facing right. front: 1 draws the arms from two shoulders (front view).
export function joints(o) {
  const P = o.P, N = o.N || [P[0] + Math.sin((o.t || 0) * Math.PI / 180) * L.torso, P[1] - Math.cos((o.t || 0) * Math.PI / 180) * L.torso];
  const dl = Math.hypot(N[0] - P[0], N[1] - P[1]) || 1, ud = [(N[0] - P[0]) / dl, (N[1] - P[1]) / dl], hr = (o.hd || 0) * Math.PI / 180;
  const H = [N[0] + L.neck * (ud[0] * Math.cos(hr) - ud[1] * Math.sin(hr)), N[1] + L.neck * (ud[0] * Math.sin(hr) + ud[1] * Math.cos(hr))];
  const rel = (q) => (q && q[0] === 'N' ? [N[0] + q[1], N[1] + q[2]] : q && q[0] === 'P' ? [P[0] + q[1], P[1] + q[2]] : q);
  const leg = (A, k, f) => { const r = reach(P, rel(A), L.th, L.sh, k || 'r'); return [...r, foot(r[2], f == null ? 90 : f)]; };
  const SR = o.front ? [N[0] + 7, N[1] + 3] : N, SL = o.front ? [N[0] - 7, N[1] + 3] : N;
  const j = { H, N, P, l1: leg(o.A1, o.k, o.f1), l2: leg(o.A2 || o.A1, o.k2 || o.k, o.f2 ?? o.f1), r1: reach(SR, rel(o.W1), L.ua, L.fa, o.e || 'd'), r2: reach(SL, rel(o.W2 || o.W1), L.ua, L.fa, o.e2 || o.e || 'd') };
  if (o.front) { const lg = (dx) => [[P[0] + dx, P[1]], [P[0] + dx * 1.3, P[1] + L.th], [P[0] + dx * 1.3, P[1] + L.th + L.sh - 2]]; j.l1 = lg(5); j.l2 = lg(-5); j.t = [SL, SR]; }
  return j;
}
const ST = { P: [58, 64], A1: [58, 110], W1: ['N', 0, 32] }, st = (o) => ({ ...ST, ...o });
const SUP = { P: [70, 82], N: [40, 82], A1: [94, 110], k: 'u' };                     // lying on a bench, head to the left, feet on the floor
const PRONE = { A1: [6, 110], k: 'u', f1: 0 };
// the figures: [start, working position]; equipment and props are drawn from them (see kit)
const T = {
  squat: (eq) => { const w = eq === 'bar' ? ['N', -3, 2] : eq === 'kb' ? ['N', 9, 11] : null; return [st({ W1: w || [88, 44], e: w ? 'd' : 'd' }), st({ P: [44, 88], t: 36, W1: w || [92, 62] })]; },
  lunge: () => [st({ P: [56, 66], A1: [76, 110], A2: [36, 110], f2: 135, W1: ['N', 0, 32] }), st({ P: [54, 84], A1: [76, 110], A2: [30, 110], k2: 'd', f2: 140, W1: ['N', 0, 32] })],
  hinge: () => [st({ t: 6, W1: ['N', 2, 32] }), st({ P: [48, 62], t: 80, hd: -15, W1: ['N', 0, 32] })],
  row: (eq) => { const b = { P: [46, 64], t: 66, hd: -15, A1: [54, 110], k: 'r' }, far = eq === 'db' ? { W2: [100, 76], e2: 'u' } : {};
    return [{ ...b, ...far, W1: ['N', 0, 32] }, { ...b, ...far, W1: ['N', -12, 16], e: 'u' }]; },
  press: () => [{ ...SUP, W1: [40, 50] }, { ...SUP, W1: [44, 76], e: 'd' }],
  incline: () => [{ ...SUP, P: [74, 84], N: [48, 68], W1: [48, 36] }, { ...SUP, P: [74, 84], N: [48, 68], W1: [54, 62], e: 'd' }],
  ohp: () => [st({ W1: ['N', 6, 0], e: 'd' }), st({ W1: ['N', 2, -32] })],
  pullup: () => [{ P: [60, 66], N: [60, 36], A1: [52, 110], k: 'r', f1: 120, W1: [60, 4] }, { P: [60, 44], N: [60, 14], A1: [52, 88], k: 'r', f1: 120, W1: [60, 4], e: 'r' }],
  pulldown: () => [{ P: [50, 84], t: -8, A1: [74, 108], k: 'u', W1: [54, 22] }, { P: [50, 84], t: -8, A1: [74, 108], k: 'u', W1: [60, 56], e: 'd' }],
  pushdown: () => [st({ t: 6, W1: ['N', 14, 18], e: 'd' }), st({ t: 6, W1: ['N', 6, 32] })],
  pushup: () => [{ ...PRONE, P: [50, 92], N: [77, 78], W1: [78, 110] }, { ...PRONE, P: [50, 100], N: [79, 93], W1: [78, 110], e: 'u' }],
  plank: () => [{ ...PRONE, P: [52, 95], N: [80, 86], W1: [96, 109], e: 'd' }, { ...PRONE, P: [52, 93], N: [80, 85], W1: [96, 109], e: 'd' }],
  sideplank: () => [{ ...PRONE, P: [50, 92], N: [77, 78], W1: [78, 110] }, { ...PRONE, P: [50, 92], N: [77, 78], W1: [77, 46], W2: [78, 110] }],
  superman: () => [{ P: [50, 104], N: [80, 104], A1: [4, 106], W1: [112, 102], f1: 0 }, { P: [50, 104], N: [79, 96], A1: [6, 96], W1: [110, 86], f1: 0 }],
  bridge: (eq) => { const one = eq === 'one' ? { A2: [98, 72] } : {};
    return [{ P: [54, 104], N: [24, 106], A1: [88, 110], k: 'u', W1: [52, 110], ...one, ...(eq === 'one' ? { A2: [96, 84] } : {}) }, { P: [56, 86], N: [24, 106], A1: [88, 110], k: 'u', W1: [52, 110], ...one }]; },
  hipthrust: () => [{ P: [48, 104], N: [26, 80], A1: [86, 110], k: 'u', W1: ['P', 2, -4] }, { P: [54, 80], N: [24, 80], A1: [86, 110], k: 'u', W1: ['P', 2, -4] }],
  curl: () => [st({ W1: ['N', 2, 32] }), st({ W1: ['N', 12, 4], e: 'd' })],
  kickback: () => [{ P: [46, 64], t: 70, hd: -15, A1: [54, 110], W1: ['N', -8, 26], e: 'u' }, { P: [46, 64], t: 70, hd: -15, A1: [54, 110], W1: ['N', -30, 8] }],
  dips: () => [{ P: [42, 82], N: [38, 52], A1: [88, 108], k: 'u', W1: [28, 80], e: 'l' }, { P: [44, 96], N: [40, 66], A1: [88, 108], k: 'u', W1: [28, 80], e: 'l' }],
  skull: () => [{ ...SUP, W1: [40, 50] }, { ...SUP, W1: [26, 60], e: 'u' }],
  fly: () => [{ ...SUP, W1: [40, 50] }, { ...SUP, W1: [46, 96], e: 'u' }],
  calf: () => [st({ W1: ['N', 0, 32] }), st({ P: [58, 58], A1: [58, 104], f1: 40, W1: ['N', 0, 32] })],
  legraise: () => [{ P: [60, 68], N: [60, 38], A1: [56, 112], k: 'r', f1: 150, W1: [60, 6] }, { P: [60, 68], N: [58, 38], A1: [104, 66], k: 'u', f1: 170, W1: [60, 6] }],
  crunch: () => [{ P: [58, 106], N: [28, 106], A1: [86, 110], k: 'u', W1: ['N', -4, -6], e: 'u' }, { P: [58, 106], N: [34, 90], A1: [86, 110], k: 'u', W1: ['N', -4, -6], e: 'u', hd: 10 }],
  legpress: () => [{ P: [40, 88], N: [18, 68], A1: [70, 64], k: 'u', f1: 135, W1: [44, 92] }, { P: [40, 88], N: [18, 68], A1: [82, 52], k: 'u', f1: 135, W1: [44, 92] }],
  legcurl: () => [{ P: [50, 98], N: [80, 98], A1: [4, 100], k: 'd', f1: 0, W1: [96, 104] }, { P: [50, 98], N: [80, 98], A1: [28, 76], k: 'd', f1: 0, W1: [96, 104] }],
  ballcurl: () => [{ P: [52, 98], N: [22, 106], A1: [98, 92], k: 'u', f1: 0, W1: [44, 110] }, { P: [54, 86], N: [22, 106], A1: [80, 92], k: 'u', f1: 0, W1: [44, 110] }],
  facepull: () => [st({ W1: [90, 30], e: 'd' }), st({ W1: [62, 26], e: 'r' })],
  lateral: () => [st({ front: 1, W1: [68, 66], W2: [48, 66] }), st({ front: 1, W1: [96, 40], W2: [20, 40] })],
  pullapart: () => [st({ front: 1, W1: [64, 44], W2: [52, 44] }), st({ front: 1, W1: [96, 42], W2: [20, 42] })],
};
// the 40 most used exercises in the ready programmes (engines/training/programmes.js), by their library names: [figure, equipment]
export const DEMOS = {
  'Plank': ['plank'], 'Chin-Up': ['pullup', 'pullbar'], 'Dumbbell Lunges': ['lunge', 'db'], 'Superman': ['superman'], 'Single Leg Glute Bridge': ['bridge', 'one'], 'Push Up to Side Plank': ['sideplank'],
  'Side Lateral Raise': ['lateral', 'db'], 'Hammer Curls': ['curl', 'db'], 'Bent Over Barbell Row': ['row', 'bar'], 'One-Arm Dumbbell Row': ['row', 'db'], 'Barbell Squat': ['squat', 'bar'],
  'Hanging Leg Raise': ['legraise', 'pullbar'], 'Wide-Grip Lat Pulldown': ['pulldown', 'cableup'], 'Goblet Squat': ['squat', 'kb'], 'Barbell Bench Press - Medium Grip': ['press', 'bar'], 'Dumbbell Bench Press': ['press', 'db'],
  'Standing Military Press': ['ohp', 'bar'], 'Dumbbell Shoulder Press': ['ohp', 'db'], 'Bodyweight Squat': ['squat'], 'Pushups': ['pushup'], 'Crunches': ['crunch'], 'Split Squats': ['lunge'],
  'Barbell Curl': ['curl', 'bar'], 'Triceps Pushdown': ['pushdown', 'cableup'], 'Standing Calf Raises': ['calf', 'step'], 'Dumbbell Bicep Curl': ['curl', 'db'], 'Tricep Dumbbell Kickback': ['kickback', 'db'],
  'Calf Raise On A Dumbbell': ['calf', 'db'], 'Bench Dips': ['dips', 'dipbench'], 'Romanian Deadlift': ['hinge', 'bar'], 'Stiff-Legged Dumbbell Deadlift': ['hinge', 'db'], 'Bodyweight Walking Lunge': ['lunge'],
  'Barbell Incline Bench Press - Medium Grip': ['incline', 'bar'], 'Incline Dumbbell Press': ['incline', 'db'], 'Face Pull': ['facepull', 'cablefront'], 'Band Pull Apart': ['pullapart', 'band'], 'Leg Press': ['legpress', 'sled'],
  'Lying Leg Curls': ['legcurl', 'pad'], 'Ball Leg Curl': ['ballcurl', 'ball'], 'Barbell Hip Thrust': ['hipthrust', 'bar'],
};
// any other name, by the movement words in it (the first that fits), and the equipment words
const WORDS = [[/bench press|chest press/, 'press'], [/incline/, 'incline'], [/squat/, 'squat'], [/lunge|split/, 'lunge'], [/romanian|stiff|deadlift|good ?morning/, 'hinge'], [/pull-?up|chin-?up/, 'pullup'],
  [/pulldown/, 'pulldown'], [/row/, 'row'], [/overhead|shoulder press|military|arnold/, 'ohp'], [/lateral|side raise/, 'lateral'], [/face pull/, 'facepull'], [/pull ?apart/, 'pullapart'], [/push-?up/, 'pushup'],
  [/plank/, 'plank'], [/leg curl/, 'legcurl'], [/curl/, 'curl'], [/pushdown/, 'pushdown'], [/kickback/, 'kickback'], [/dip/, 'dips'], [/skull|lying triceps|triceps extension/, 'skull'], [/fly|flye/, 'fly'],
  [/calf/, 'calf'], [/leg raise|knee raise/, 'legraise'], [/crunch|sit-?up/, 'crunch'], [/leg press/, 'legpress'], [/hip thrust/, 'hipthrust'], [/bridge/, 'bridge'], [/superman|back extension/, 'superman']];
const EQ = [[/barbell|bench press|military|deadlift|back squat|front squat/, 'bar'], [/dumbbell|db /, 'db'], [/kettlebell|goblet/, 'kb'], [/band/, 'band'], [/cable|pulldown|pushdown|face pull/, 'cableup']];
export function demoFor(name) {
  if (DEMOS[name]) return DEMOS[name];
  const k = String(name || '').toLowerCase(), w = WORDS.find(([re]) => re.test(k)); if (!w) return null;
  const e = EQ.find(([re]) => re.test(k)); let eq = e ? e[1] : undefined;
  if (['pullup', 'legraise'].includes(w[1])) eq = 'pullbar'; if (w[1] === 'facepull') eq = 'cablefront'; if (w[1] === 'pullapart') eq = 'band';
  if (w[1] === 'fly' && eq === 'cableup') return null;        // a standing cable fly is not drawn yet: no figure rather than a wrong one
  return [w[1], eq];
}

const pt = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1), pts = (list) => list.map(pt).join(' ');
const SPL = ' calcMode="spline" keyTimes="0;0.5;1" keySplines=".42 0 .58 1;.42 0 .58 1" dur="2.4s" repeatCount="indefinite"';
const anim = (attr, a, b) => `<animate attributeName="${attr}" values="${a};${b};${a}"${SPL}/>`;
const shape = (o) => joints(o);
// the parts of a figure, far side first (lighter), as polylines and circles
function parts(j) {
  return [['far', pts(j.l2)], ['far', pts(j.r2)], ['body', pts(j.t ? [...j.t, j.N, j.P] : [j.N, j.P])], ['near', pts(j.l1)], ['near', pts(j.r1)]];
}
function kit(eq, A, B) {
  const w1 = [A.r1[2], B.r1[2]], w2 = [A.r2[2], B.r2[2]], g = 'class="eq"';
  const at = (tag, pa, pb, extra, xy = ['cx', 'cy']) => `<${tag} ${g} ${xy[0]}="${pa[0].toFixed(1)}" ${xy[1]}="${pa[1].toFixed(1)}" ${extra}>${anim(xy[0], pa[0].toFixed(1), pb[0].toFixed(1))}${anim(xy[1], pa[1].toFixed(1), pb[1].toFixed(1))}</${tag}>`;
  const off = (p, dx, dy) => [p[0] + dx, p[1] + dy];
  switch (eq) {
    case 'bar': return at('circle', w1[0], w1[1], 'r="8" fill="none"');
    case 'db': return at('rect', off(w1[0], -6, -3), off(w1[1], -6, -3), 'width="12" height="6" rx="2"', ['x', 'y']) + at('rect', off(w2[0], -6, -3), off(w2[1], -6, -3), 'width="12" height="6" rx="2" opacity=".5"', ['x', 'y']);
    case 'kb': return at('circle', off(w1[0], 0, 5), off(w1[1], 0, 5), 'r="5"');
    case 'band': return `<polyline ${g} fill="none" stroke-width="2" points="${pts([w1[0], w2[0]])}">${anim('points', pts([w1[0], w2[0]]), pts([w1[1], w2[1]]))}</polyline>`;
    case 'cableup': { const o = A.P[1] > 80 ? [56, 4] : [96, 8]; return `<rect class="sup" x="${o[0] - 4}" y="${o[1] - 4}" width="8" height="8" rx="1"/><polyline ${g} fill="none" stroke-width="1.6" points="${pts([o, w1[0]])}">${anim('points', pts([o, w1[0]]), pts([o, w1[1]]))}</polyline>` + (A.P[1] > 80 ? at('rect', off(w1[0], -12, -1.5), off(w1[1], -12, -1.5), 'width="24" height="3" rx="1.5"', ['x', 'y']) : ''); }
    case 'cablefront': return `<rect class="sup" x="104" y="24" width="8" height="8" rx="1"/><polyline ${g} fill="none" stroke-width="1.6" points="${pts([[106, 28], w1[0]])}">${anim('points', pts([[106, 28], w1[0]]), pts([[106, 28], w1[1]]))}</polyline>`;
    case 'pullbar': return `<line class="sup bar" x1="34" x2="92" y1="${(A.r1[2][1]).toFixed(1)}" y2="${(A.r1[2][1]).toFixed(1)}"/>`;
    case 'ball': return `<circle class="sup" cx="${(A.l1[2][0] + 2).toFixed(1)}" cy="${(FLOOR - 10).toFixed(1)}" r="10">${A === B ? '' : `<animate attributeName="cx" values="${(A.l1[2][0] + 2).toFixed(1)};${(B.l1[2][0] + 2).toFixed(1)};${(A.l1[2][0] + 2).toFixed(1)}"${SPL}/>`}</circle>`;
    case 'step': return `<rect class="sup" x="44" y="${FLOOR - 6}" width="34" height="6" rx="1"/>`;
    case 'dipbench': return `<rect class="sup" x="10" y="81" width="26" height="6" rx="2"/><line class="sup bar" x1="14" x2="14" y1="87" y2="${FLOOR}"/>`;
    case 'sled': return '';
    case 'pad': case 'one': return '';
    default: return '';
  }
}
// static props a figure lies or sits on
const BENCH = [20, 86, 72, 7], SUPPORT = { press: [BENCH], skull: [BENCH], fly: [BENCH], incline: [[50, 86, 40, 7], ['line', 26, 62, 52, 86]], hipthrust: [[8, 82, 24, 7]], pulldown: [[34, 88, 32, 6]], legpress: [['line', 12, 64, 44, 94], ['line', 76, 40, 96, 64]], legcurl: [[6, 104, 86, 6]] };

// the demo of an exercise name, as an <svg> string ('' when there is no figure); {still: true} for reduced motion; title names the movement for a screen reader
export function demoSVG(name, { still = false, size = 160 } = {}) {
  const d = demoFor(name); if (!d) return '';
  const [fig, eq] = d, [a, b] = T[fig](eq), A = shape(a), B = shape(b);
  const sup = (SUPPORT[fig] || []).map((r) => (r[0] === 'line' ? `<line class="sup bar" x1="${r[1]}" y1="${r[2]}" x2="${r[3]}" y2="${r[4]}"/>` : `<rect class="sup" x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="2"/>`)).join('') + (fig === 'row' && eq === 'db' ? '<rect class="sup" x="88" y="78" width="28" height="6" rx="2"/>' : '');
  const fig2 = (P, cls, extra = '') => parts(P).map(([k, p]) => `<polyline class="${k}${cls}" points="${p}"${extra}/>`).join('') + `<circle class="hd${cls}" cx="${P.H[0].toFixed(1)}" cy="${P.H[1].toFixed(1)}" r="7"/>`;
  let body;
  if (still) body = fig2(B, ' ghost') + fig2(A, '') + kit(eq, A, A).replace(/<animate[^>]*\/>/g, '');
  else {
    const pa = parts(A), pb = parts(B);
    body = pa.map(([k, p], i) => `<polyline class="${k}" points="${p}">${anim('points', p, pb[i][1])}</polyline>`).join('') +
      `<circle class="hd" cx="${A.H[0].toFixed(1)}" cy="${A.H[1].toFixed(1)}" r="7">${anim('cx', A.H[0].toFixed(1), B.H[0].toFixed(1))}${anim('cy', A.H[1].toFixed(1), B.H[1].toFixed(1))}</circle>` + kit(eq, A, B);
  }
  return `<svg class="trdemo" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${esc(name)}: how it moves${still ? ', start and end position' : ''}"><line class="fl" x1="6" x2="114" y1="${FLOOR + 0.5}" y2="${FLOOR + 0.5}"/>${sup}${body}</svg>`;
}
// still or moving, from the person's setting (prefers-reduced-motion), in a browser
export const demo = (name, size) => demoSVG(name, { still: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, size });
