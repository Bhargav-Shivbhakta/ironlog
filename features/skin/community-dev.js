// The community on the dev page: the same port as createCommunityPort in data/store/firestore-backend.js, in memory, with made-up people and posts. Not part of the shipped app.
export function createDevCommunity({ now = () => Date.now(), empty = false } = {}) {
  const docs = new Map(); let n = 0;
  const post = (path, data) => docs.set(path, data);
  if (!empty) {
    post('community/routines/items/r1', { state: 'live', title: 'Calm and simple', by: 'Kim', am: ['Gentle cleanser', 'Moisturiser', 'Sunscreen SPF 50'], pm: ['Gentle cleanser', 'Retinol serum (every other day)', 'Moisturiser'], other: [], at: now() - 1000 });
    post('community/routines/items/r2', { state: 'live', title: 'Three steps at night', by: '', am: [], pm: ['Cleansing balm', 'Hydrating serum', 'Night cream'], other: [], at: now() - 2000 });
    post('community/reviews/items/v1', { state: 'live', key: 'barrier moisturiser', product: 'Barrier moisturiser', stars: 4, text: 'Sits well under sunscreen. A bit rich for summer.', by: 'Ria', at: now() - 3000 });
    post('community/reviews/items/v2', { state: 'live', key: 'barrier moisturiser', product: 'Barrier moisturiser', stars: 5, text: 'No stinging for me.', by: '', at: now() - 4000 });
  }
  const read = (path) => (docs.has(path) ? { id: path.split('/').pop(), ...docs.get(path) } : null);
  return {
    docs, uid: () => 'alex', firstName: () => 'Alex', ts: () => now(), newId: () => 'new' + ++n,
    async get(path) { return read(path); },
    async list(coll, where, limit = 50) { return [...docs.keys()].filter((p) => p.startsWith(coll + '/') && p.split('/').length === coll.split('/').length + 1).map(read).filter((d) => where.every(([f, v]) => d[f] === v)).slice(0, limit); },
    async commit(ops) { for (const o of ops) if (o.set) docs.set(o.set, o.data); else if (o.update) docs.set(o.update, { ...docs.get(o.update), ...o.data }); else docs.delete(o.del); },
  };
}
