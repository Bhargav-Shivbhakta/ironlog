// Helper links (kid-safe, or for someone doing the shop), enforced by firestore.rules (`groceryLinks`, test/rules/grocery-links.test.js): no server, no account.
// The link id is the key (160 random bits). A KID link can only send asks and sees nothing. A SHOPPER link sees names and amounts of one week's open lines
// (no prices, pantry, Budget or names of people), may send ticks and notes, and ends after 24 h or when the trip is finished. A guest writes only into the
// link's inbox, 30 slots at most (s00 to s29); a member's app reads the inbox, applies it and empties it. Stopping a link is final.
export const KID_DAYS = 30, SHOP_HOURS = 24, SLOTS = 30, MAX_ITEMS = 150;
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
export const SLOT = (i) => 's' + String(i).padStart(2, '0');

export function newLinkId(random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))) {
  return [...random(20)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// lines: [{id, name, qty, done}] of the week (family.lines); only the open ones go out, and only their name and amount
export function newLink({ kind, hid, uid, label, week = 0, lines = [], now = Date.now() }) {
  const shop = kind === 'shopper', items = shop ? lines.filter((x) => !x.done).slice(0, MAX_ITEMS).map((x) => ({ id: x.id, name: clip(x.name, 80), qty: x.qty })) : [];
  return { hid, kind: shop ? 'shopper' : 'kid', label: clip(label, 40) || (shop ? 'Helper' : 'Kid link'), createdBy: uid, createdAt: now, week: shop ? week : 0, expiresAt: now + (shop ? SHOP_HOURS * 3600e3 : KID_DAYS * 86400e3), revoked: false, ids: items.map((x) => x.id), items };
}
// what a guest may send; returns {entry} or {error}
export function guestEntry(link, { type, text = '', qty = 1, itemId = null }) {
  if (link.kind === 'kid' && type !== 'ask') return { error: 'This link can only ask' };
  if (link.kind === 'shopper' && !['tick', 'note'].includes(type)) return { error: 'This link can only tick and leave a note' };
  if (type === 'tick') return link.ids.includes(itemId) ? { entry: { type, itemId } } : { error: 'That item is not on the list' };
  const t = clip(text, type === 'ask' ? 60 : 120); if (!t) return { error: type === 'ask' ? 'Type what you would like' : 'Type a note' };
  return { entry: type === 'ask' ? { type, text: t, qty: Math.max(1, Math.min(20, Math.round(+qty || 1))) } : { type, text: t } };
}
// the same limits as the rules, in memory: for the dev page and tests. `links` in the app is createRestLinks (features/grocery/family-rest.js).
export function memoryLinks({ now = Date.now } = {}) {
  const docs = new Map(), live = (d) => d && !d.revoked && d.expiresAt > now();
  return {
    docs,
    async create(id, doc) { docs.set(id, { ...doc, inbox: new Map() }); return { id }; },
    async get(id) { const d = docs.get(id); if (!live(d)) return null; const { inbox, ...doc } = d; return doc; },
    async list(hid) { return [...docs].filter(([, d]) => d.hid === hid).map(([id, { inbox, ...d }]) => ({ id, ...d })); },
    async revoke(id) { const d = docs.get(id); if (d) d.revoked = true; },
    async send(id, entry) { const d = docs.get(id); if (!live(d)) return { error: 'This link has ended' }; for (let i = 0; i < SLOTS; i++) if (!d.inbox.has(SLOT(i))) { d.inbox.set(SLOT(i), { ...entry, at: now() }); return { ok: true }; } return { error: 'This link is full for now' }; },
    async inbox(id) { return [...((docs.get(id) || {}).inbox || [])].map(([slot, e]) => ({ slot, ...e })).sort((a, b) => a.at - b.at); },
    async take(id, slot) { const d = docs.get(id); if (d) d.inbox.delete(slot); },
  };
}
// The member side: apply what guests sent, and end shopper links whose week is finished. -> {applied: [msg]}
export async function syncLinks({ links, family, hid, doneWeek = async () => false, now = Date.now() }) {
  const applied = [];
  for (const l of await links.list(hid)) {
    for (const e of await links.inbox(l.id)) { if (!l.revoked && e.at <= l.expiresAt) { const r = await family.fromLink(e, l); if (r && r.msg && !r.error) applied.push(r.msg); } await links.take(l.id, e.slot); }
    if (!l.revoked && l.kind === 'shopper' && (await doneWeek(l.week))) await links.revoke(l.id);
    if (l.expiresAt <= now && !l.revoked) await links.revoke(l.id);
  }
  return { applied };
}
