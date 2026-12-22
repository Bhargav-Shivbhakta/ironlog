// Wake-up missions: something to do before a ringing reminder can be stopped. Pure: the caller keeps the mission and feeds what the person does.
export const MISSIONS = [['none', 'Just stop'], ['puzzle', 'Solve a sum'], ['steps', 'Walk 30 steps'], ['phrase', 'Type a phrase']];
export const PHRASES = ['I am awake and out of bed', 'Today starts right now', 'No more snoozing this morning', 'Feet on the floor, eyes open'];
export const STEPS_NEEDED = 30;
const rnd = (seed) => { let x = (seed >>> 0) || 1; return (n) => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return (x >>> 16) % n; }; };

export function makeMission(kind, seed = Date.now()) {
  if (kind === 'puzzle') { const r = rnd(seed), a = 12 + r(8), b = 3 + r(7), c = 2 + r(18); return { kind, q: `${a} × ${b} + ${c}`, answer: a * b + c }; }
  if (kind === 'phrase') { const r = rnd(seed), p = PHRASES[r(PHRASES.length)]; return { kind, q: p, answer: p }; }
  if (kind === 'steps') return { kind, q: `Walk ${STEPS_NEEDED} steps`, answer: STEPS_NEEDED, count: 0 };
  return null;
}
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();
export function solved(m, input) {
  if (!m) return true;
  if (m.kind === 'steps') return m.count >= m.answer;
  if (m.kind === 'puzzle') return String(input || '').trim() === String(m.answer);
  return words(input) === words(m.answer);
}
// A step is a swing of the phone's acceleration (with gravity) over the line, at least 300 ms after the last one.
export function stepCounter({ high = 11.8, low = 10.2, gap = 300 } = {}) {
  let up = false, last = -Infinity, count = 0;
  return (x, y, z, ms) => { const g = Math.hypot(x || 0, y || 0, z || 0); if (!up && g > high && ms - last >= gap) { up = true; last = ms; count++; } else if (up && g < low) up = false; return count; };
}
