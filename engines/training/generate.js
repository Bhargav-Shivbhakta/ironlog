// A session made for you (rating 2026-12-23, Training gap 3: Fitbod, Apple Fitness+ Gym Strength): from the time you have, the equipment you have and
// which muscles are still recovering (trained in the last two days), a list of exercises from the exercise library, the big lift of a group first.
// Pure: the library entries, the groups recovering and the choices are passed in. Nothing is written; the screen asks before it replaces today's plan.
//   lib: [{id, name, equipment, level, primary: [muscle], mechanic, category}] (features/training/library.js `all`)
//   o: {minutes, owned: [equipment], recovering: Set(group), focus: [group] | null, known: Set(name) (well-known moves first), level}
export const GROUP_OF = { chest: 'Chest', lats: 'Back', 'middle back': 'Back', 'lower back': 'Back', traps: 'Back', shoulders: 'Shoulders', biceps: 'Arms', triceps: 'Arms', forearms: 'Arms',
  quadriceps: 'Legs', hamstrings: 'Legs', glutes: 'Legs', calves: 'Legs', adductors: 'Legs', abductors: 'Legs', abdominals: 'Core' };
export const GROUPS = ['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core'];
const LEVEL = { beginner: 0, intermediate: 1, expert: 2 };
export const SET_MIN = 2.25;                    // about 45 s of work and 90 s of rest a set
export const sessionSize = (minutes) => Math.max(2, Math.min(7, Math.floor((+minutes || 30) / (3 * SET_MIN))));
// the groups to train: the ones asked for, else the rested ones, big groups first; recovering groups only when nothing else is left
export function pickGroups({ recovering = new Set(), focus = null, n }) {
  if (focus && focus.length) return focus.filter((g) => GROUPS.includes(g));
  const rested = GROUPS.filter((g) => !recovering.has(g)), pool = rested.length >= 2 ? rested : GROUPS;
  return pool.slice(0, Math.max(2, Math.min(pool.length, n <= 3 ? 2 : n <= 5 ? 3 : 4)));
}
export function generateSession(lib, { minutes = 30, owned = null, recovering = new Set(), focus = null, known = new Set(), level = 'intermediate' } = {}) {
  const have = new Set(owned && owned.length ? owned : ['body only']), n = sessionSize(minutes), groups = pickGroups({ recovering, focus, n });
  const ok = (x) => x.category === 'strength' && have.has(x.equipment) && (LEVEL[x.level] ?? 1) <= (LEVEL[level] ?? 1) && GROUP_OF[x.primary[0]];
  const weights = ['barbell', 'dumbbell', 'kettlebells', 'cable', 'machine'].some((e) => have.has(e));
  const rank = (x) => (known.has(x.name) ? 0 : 10) + (weights && x.equipment === 'body only' ? 3 : 0) + (x.level === 'beginner' ? 0 : 1) + Math.min(9, Math.floor(x.name.length / 8));      // well-known moves first; with weights at hand, loaded moves first
  const by = {}; for (const x of lib) if (ok(x)) (by[GROUP_OF[x.primary[0]]] = by[GROUP_OF[x.primary[0]]] || []).push(x);
  for (const g of Object.keys(by)) by[g].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const out = [], used = new Set();
  // round by round: each group's compound first, then its isolation moves, until the session is full
  for (let round = 0; out.length < n && round < 4; round++) {
    for (const g of groups) {
      if (out.length >= n) break;
      const list = (by[g] || []).filter((x) => !used.has(x.id));
      const fresh = list.filter((x) => !out.some((y) => y.primary[0] === x.primary[0])), top = list[0] ? rank(list[0]) : 0, near = (x) => rank(x) <= top + 3;
      const want = round === 0 ? list.find((x) => x.mechanic === 'compound' && near(x)) || list[0] : fresh[0] || list[0];
      if (!want) continue; used.add(want.id); out.push(want);
    }
    if (!groups.some((g) => (by[g] || []).some((x) => !used.has(x.id)))) break;
  }
  return { groups, minutes: Math.round(out.length * 3 * SET_MIN), exercises: out.map((x) => ({ libId: x.id, name: x.name, group: GROUP_OF[x.primary[0]], equipment: x.equipment, sets: 3, repMin: x.mechanic === 'compound' ? 6 : 10, repMax: x.mechanic === 'compound' ? 10 : 15, rest: x.mechanic === 'compound' ? 120 : 75, movementType: x.mechanic === 'compound' ? 'compound' : 'isolation', muscle: GROUP_OF[x.primary[0]].toLowerCase() })) };
}
