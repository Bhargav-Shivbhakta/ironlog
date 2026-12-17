// Exercise and equipment libraries (training-ten #4, #5, #6): search, like-for-like swaps by equipment, how-to text, media links.
// Data: features/training/library/exercises.json (free-exercise-db, Unlicense), loaded only when a library sheet opens (not part of the first load).
// Images are linked by URL, never copied (their origin is not stated by the source): `imageUrls` returns [] while the media setting is off.
export const EQUIPMENT = [['body only', 'Body weight'], ['dumbbell', 'Dumbbells'], ['barbell', 'Barbell'], ['kettlebells', 'Kettlebells'], ['cable', 'Cable machine'], ['machine', 'Machines'], ['bands', 'Bands'], ['e-z curl bar', 'Curl bar'], ['exercise ball', 'Exercise ball'], ['medicine ball', 'Medicine ball'], ['foam roll', 'Foam roller'], ['other', 'Other']];
export const PRESETS = { gym: ['body only', 'dumbbell', 'barbell', 'kettlebells', 'cable', 'machine', 'bands', 'e-z curl bar', 'exercise ball', 'medicine ball', 'foam roll', 'other'], home: ['body only', 'dumbbell', 'bands', 'kettlebells', 'exercise ball'], none: ['body only'] };
const LEVEL = { beginner: 0, intermediate: 1, expert: 2 };
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function openLibrary(raw) {
  const L = raw.rows.map((r) => ({ id: r[0], name: r[1], equipment: raw.eq[r[2]], level: raw.lv[r[3]], primary: r[4].map((i) => raw.mu[i]), secondary: r[5].map((i) => raw.mu[i]), mechanic: r[6], force: r[7], category: r[8], how: r[9], images: r[10], key: norm(r[1]) }));
  const byId = new Map(L.map((x) => [x.id, x]));
  const lib = {
    size: L.length, muscles: raw.mu.slice().sort(), all: L, get: (id) => byId.get(id) || null, licence: raw.licence, src: raw.src,
    // the library entry for a name in a plan: exact, else every word of the name inside an entry (shortest wins)
    match(name) { const k = norm(name); if (!k) return null; const ex = L.find((x) => x.key === k); if (ex) return ex; const w = k.split(' '); return L.filter((x) => w.every((t) => x.key.includes(t))).sort((a, b) => a.key.length - b.key.length)[0] || null; },
    search(q, { muscle = null, equipment = null, limit = 30 } = {}) {
      const w = norm(q).split(' ').filter(Boolean);
      return L.filter((x) => (!muscle || x.primary.includes(muscle)) && (!equipment || equipment.includes(x.equipment)) && w.every((t) => x.key.includes(t) || x.primary.some((m) => m.includes(t)))).sort((a, b) => a.key.length - b.key.length).slice(0, limit);
    },
    // like-for-like: same main muscle, same movement kind, only equipment the person has, not above their level; best first
    alternatives(ex, owned, { limit = 5, level = 'intermediate', exclude = [] } = {}) {
      if (!ex) return [];
      const have = new Set(owned || PRESETS.gym), skip = new Set([ex.id, ...exclude]);
      return L.filter((x) => !skip.has(x.id) && have.has(x.equipment) && x.primary.some((m) => ex.primary.includes(m)) && (LEVEL[x.level] ?? 1) <= (LEVEL[level] ?? 1) + (ex.level === 'expert' ? 1 : 0))
        .map((x) => ({ x, s: 3 + (x.mechanic && x.mechanic === ex.mechanic ? 2 : 0) + (x.force && x.force === ex.force ? 1 : 0) + (x.equipment === ex.equipment ? 1 : 0) + (x.primary[0] === ex.primary[0] ? 1 : 0) - (LEVEL[x.level] > LEVEL[ex.level] ? 1 : 0) }))
        .sort((a, b) => b.s - a.s || a.x.key.length - b.x.key.length).slice(0, limit).map((o) => o.x);
    },
    imageUrls: (x, on) => (on && x ? Array.from({ length: Math.min(2, x.images) }, (_, i) => raw.imgBase + x.id + '/' + i + '.jpg') : []),
    label: (x) => cap(x.primary[0] || 'other') + ' · ' + (EQUIPMENT.find((e) => e[0] === x.equipment) || [0, cap(x.equipment)])[1],
  };
  return lib;
}
let cached = null;
export const peekLibrary = () => cached;
// browser: fetch the file next to this module once; tests pass their own `read`
export async function loadLibrary(read) {
  if (cached) return cached;
  const raw = read ? await read() : await (await fetch(new URL('./library/exercises.json', import.meta.url))).json();
  return (cached = openLibrary(raw));
}
