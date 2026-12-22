// Skin community (CEO 2026-12-22): share a routine as a template, copy others', product reviews with a short text, a report button. Off until the person turns
// it on. What is shared is step names only (no photos, notes, amounts, products list, dates or ids), anonymous unless "with my first name" is chosen.
// Everything new waits for a moderator. The rules (firestore.rules community/*) enforce the same limits; this file gives the person a reason in plain words.
export const DISCLAIMER = 'Other people’s routines and opinions, not medical advice. Patch test anything new and ask a pharmacist or dermatologist.';
export const REASONS = [['spam', 'Spam or advertising'], ['harmful', 'Could hurt someone'], ['personal', 'Has personal details'], ['medical', 'Makes a medical claim'], ['other', 'Something else']];
export const PER_DAY = 5;
const CONTACT = /@|https?:|www\.|(\d[ .()-]?){7}/i, CLAIM = /\b(cures?|cured|heals?|healed|diagnos\w*|prescri\w*|guaranteed)\b/i;
export const screen = (text) => (CONTACT.test(text) ? 'Leave out links, email addresses and phone numbers.' : CLAIM.test(text) ? 'No medical claims: say what you noticed, not that it cures or heals.' : '');
export const keyOf = (name) => String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80).trim();
const PARTS = ['am', 'pm', 'other'], ALT = ' (every other day)';
export const PART_NAMES = { am: 'Morning', pm: 'Night', other: 'Other' };

// a plan -> the shared template. skip: Set of step ids the person unticked
export function templateOf(plan, skip = new Set()) {
  const t = { am: [], pm: [], other: [] };
  for (const r of (plan && plan.routines) || []) {
    const part = r.slot === 'am' || r.slot === 'pm' ? r.slot : 'other';
    for (const s of r.steps) if (!skip.has(s.id) && t[part].length < 12) t[part].push(String(s.name).replace(/\|/g, ' ').slice(0, 45) + (s.freq && s.freq.t === 'alt' ? ALT : ''));
  }
  return t;
}
// a template added to my plan, as routines of their own (nothing of mine changes)
export function withTemplate(plan, tpl) {
  const next = JSON.parse(JSON.stringify(plan)), used = new Set(next.routines.map((r) => r.id));
  for (const part of PARTS) {
    const steps = (tpl[part] || []).slice(0, 12); if (!steps.length) continue;
    let n = 1; while (used.has('copy' + n)) n++; const id = 'copy' + n; used.add(id);
    next.routines.push({ id, name: `${tpl.title}, ${PART_NAMES[part].toLowerCase()}`.slice(0, 60), slot: part === 'other' ? 'custom' : part, time: '',
      steps: steps.map((x, i) => { const alt = String(x).endsWith(ALT); return { id: `${id}-s${i + 1}`, name: String(x).slice(0, alt ? -ALT.length : 60).slice(0, 60), kind: 'other', seconds: 30, amount: '', ...(alt ? { freq: { t: 'alt' } } : {}) }; }) });
  }
  return next;
}

const item = (kind, id) => `community/${kind}/items/${id}`;
const fail = (say) => ({ ok: false, say });
// deps: {port (data/store/firestore-backend.js createCommunityPort), now?: () => ms, online?: () => boolean}
export function createCommunity({ port, now = Date.now, online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false) }) {
  const guard = async (fn) => {
    if (!online()) return fail('You are offline. Nothing was sent.');
    try { return await fn(); } catch (e) { return fail(e && e.code === 'permission-denied' ? 'That was not accepted.' : 'The community is not answering. Try again later.'); }
  };
  const me = () => port.uid();
  // the owner record and the day's counter, written with a new item
  async function newOps(kind, id) {
    const path = `community/people/users/${me()}`, cur = await port.get(path), fresh = !cur || now() - cur.start > 864e5;
    if (!fresh && cur.n >= PER_DAY) return null;
    return [{ set: `community/owners/items/${id}`, data: { uid: me(), kind } },
      fresh ? { set: path, data: { start: port.ts(), n: 1, last: id, at: port.ts() } } : { update: path, data: { n: cur.n + 1, last: id, at: port.ts() } }];
  }
  const TOO_MANY = `${PER_DAY} posts a day. Try again tomorrow.`;
  const byName = (named) => (named ? port.firstName() : '');
  const newest = (l) => l.sort((a, b) => b.at - a.at);
  const api = {
    firstName: () => port.firstName(),
    routines: () => guard(async () => ({ ok: true, items: newest(await port.list('community/routines/items', [['state', 'live']])) })),
    reviews: (name) => guard(async () => {
      const key = keyOf(name); if (!key) return { ok: true, items: [], mine: null, stars: 0 };
      const items = newest(await port.list('community/reviews/items', [['state', 'live'], ['key', key]]));
      const marker = await port.get(`community/people/users/${me()}/reviewed/${key}`), mine = marker ? await port.get(item('reviews', marker.item)) : null;
      return { ok: true, items: items.filter((r) => !mine || r.id !== mine.id), mine, stars: items.length ? Math.round((items.reduce((t, r) => t + r.stars, 0) / items.length) * 10) / 10 : 0 };
    }),
    mine: () => guard(async () => {
      const owned = await port.list('community/owners/items', [['uid', me()]]), items = [];
      for (const o of owned) { const d = await port.get(item(o.kind, o.id)); if (d) items.push({ ...d, kind: o.kind }); }
      return { ok: true, items: newest(items) };
    }),
    async shareRoutine({ title, template, named = false }) {
      const t = String(title || '').trim().slice(0, 40); if (!t) return fail('Give it a name.');
      if (!PARTS.some((p) => template[p].length)) return fail('Keep at least one step.');
      const bad = screen([t, ...PARTS.flatMap((p) => template[p])].join(' | ')); if (bad) return fail(bad);
      return guard(async () => {
        const id = port.newId(), ops = await newOps('routines', id); if (!ops) return fail(TOO_MANY);
        await port.commit([{ set: item('routines', id), data: { state: 'pending', title: t, by: byName(named), am: template.am, pm: template.pm, other: template.other, at: port.ts() } }, ...ops]);
        return { ok: true, id };
      });
    },
    // one review a product: a second one changes the first
    async review({ product, stars, text = '', named = false }) {
      const key = keyOf(product), words = String(text).trim().slice(0, 280), n = Math.round(Number(stars));
      if (!key) return fail('Which product?'); if (!(n >= 1 && n <= 5)) return fail('Choose 1 to 5 stars.');
      const bad = screen(words); if (bad) return fail(bad);
      return guard(async () => {
        const marker = `community/people/users/${me()}/reviewed/${key}`, had = await port.get(marker);
        const data = { state: 'pending', key, product: String(product).trim().slice(0, 80), stars: n, text: words, by: byName(named), at: port.ts() };
        if (had) { await port.commit([{ set: item('reviews', had.item), data }]); return { ok: true, id: had.item, changed: true }; }
        const id = port.newId(), ops = await newOps('reviews', id); if (!ops) return fail(TOO_MANY);
        await port.commit([{ set: item('reviews', id), data }, ...ops, { set: marker, data: { item: id } }]);
        return { ok: true, id };
      });
    },
    remove: (kind, id) => guard(async () => {
      const d = await port.get(item(kind, id)), ops = [{ del: item(kind, id) }, { del: `community/owners/items/${id}` }];
      if (kind === 'reviews' && d) ops.push({ del: `community/people/users/${me()}/reviewed/${d.key}` });
      await port.commit(ops); return { ok: true };
    }),
    report: (kind, id, reason) => guard(async () => { await port.commit([{ set: `community/reports/items/${id}_${me()}`, data: { item: id, kind, reason, by: me(), at: port.ts() } }]); return { ok: true }; }),
    // "Delete all my skin data" takes what was shared with it
    async removeAll() { const r = await api.mine(); if (!r.ok) return r; for (const x of r.items) { const d = await api.remove(x.kind, x.id); if (!d.ok) return d; } return { ok: true, removed: r.items.length }; },
  };
  return api;
}
