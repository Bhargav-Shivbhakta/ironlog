// Focus together, the transport (rating gap 12): a room is the set of `focusPresence` records with the same code, in the household space (owner null).
// Each person writes only their own record ({room, uid, name, state, minutes, label, at}), so no one edits anyone else's. Up to TG.MAX people; a
// record older than CFG.together.staleSec is "away". firestore.rules (presenceOk) lets each member write only their own record ({room}_{uid}) at any share level.
import * as TG from './together.js';
import { CFG } from './config.js';

const KIND = 'focusPresence', AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (rand = Math.random) => Array.from({ length: 6 }, () => AB[Math.floor(rand() * AB.length)]).join('');
export const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
// store: data/store (create/query/update); me(): uid; who(): {name}; focus(): the Clock focus state; minutes(): focus minutes today;
// nameOf(uid): the name the household's member list gives that person. The name shown always comes from there, never from the record, so a
// record cannot pose as someone else (security review L6; firestore.rules presenceOk also limits every field). Unknown: 'Someone'.
export function createRooms(store, { me, who = () => ({}), focus = () => null, minutes = () => 0, now = Date.now, rand = Math.random, nameOf = () => null } = {}) {
  const idOf = (code) => code + '_' + me();
  // until the kind is in data/kinds.js and firestore.rules, the store refuses it: say so plainly, never the store's own words
  const safe = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { if (e && /unknown kind|permission/i.test(String(e.message || e.code))) throw new Error('Focus together is not switched on yet.'); throw e; } };
  const roomOf = async (code) => { const rows = (await store.query(KIND, [['room', '==', code]], { owner: null })).filter((r) => !r.deleted && r.state !== 'left');
    const shownName = (u) => { const n = (u === me() && (who() || {}).name) || nameOf(u); return typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : 'Someone'; };
    return { id: code, members: Object.fromEntries(rows.map((r) => [r.uid, { name: shownName(r.uid), state: r.state, minutes: Math.max(0, Math.min(1440, +r.minutes || 0)), label: String(r.label || '').slice(0, 40), at: +r.at || 0 }])) }; };
  const write = async (code, extra = {}) => { const p = TG.presence(focus(), now(), (who() || {}).name || 'Someone'), f = focus();
    await store.create(KIND, { room: code, uid: me(), name: p.name, state: p.state, at: p.at, minutes: Math.max(0, Math.min(1440, Math.round(minutes() || 0))), label: f && f.phase !== 'idle' ? String(f.label || '').slice(0, 40) : '', ...extra }, { id: idOf(code), owner: null }); };
  return {
    create: safe(async () => { const code = newCode(rand); await write(code, { host: true }); return roomOf(code); }),
    join: safe(async (c) => { const code = cleanCode(c); if (code.length < 4) throw new Error('Type the room code you were given.');
      const room = await roomOf(code), ok = TG.canJoin(Object.keys(room.members).length ? room : null, me()); if (!ok.ok) throw new Error(Object.keys(room.members).length ? ok.why : 'No room with that code.');
      await write(code); return roomOf(code); }),
    leave: safe(async (c) => { const code = cleanCode(c && c.id ? c.id : c); if (code) await store.create(KIND, { room: code, uid: me(), state: 'left', at: now() }, { id: idOf(code), owner: null }); return null; }),   // `left` takes you out (deleted is the store's own field: it refused the write)
    beat: async (c) => { const code = cleanCode(c); if (!code) return null; await write(code); return roomOf(code); },
    room: (c) => roomOf(cleanCode(c)),
    staleMs: CFG.together.staleSec * 1000,
  };
}
