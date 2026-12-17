// Focus together: the pure side. A room is one live document {id, host, members: {uid: {name, state, minutes, label, at}}, total}; the transport (Firestore live doc
// with presence) is passed in by the app layer (`deps.rooms`, see README). Up to 5 people, no chat, no content: only who is focusing now and the minutes (App Store 1.2).
import { CFG } from './config.js';
export const MAX = CFG.together.max;
export const code = (id) => String(id).slice(0, 8).toUpperCase();
// a person's line in the room from their focus state
export const presence = (f, now, name) => ({ name: String(name || '').slice(0, 24), state: !f || f.phase === 'idle' ? 'idle' : f.paused ? 'paused' : f.phase, at: now });
export const isLive = (m, now) => !!m && m.state !== 'idle' && now - m.at <= CFG.together.staleSec * 1000;
// the card: who is focusing, minutes today together, a plain line
export function summary(room, now, me) {
  const all = Object.entries((room && room.members) || {}).map(([uid, m]) => ({ uid, name: m.name || 'Someone', state: m.state, minutes: m.minutes || 0, label: m.label || '', live: isLive(m, now), me: uid === me }));
  const live = all.filter((m) => m.live), minutes = all.reduce((s, m) => s + m.minutes, 0);
  return { members: all, live: live.length, minutes, full: all.length >= MAX, line: !all.length ? 'Nobody is here yet.' : live.length ? live.map((m) => (m.me ? 'You' : m.name)).join(', ') + (live.length === 1 && !live[0].me ? ' is' : live.length === 1 ? ' are' : ' are') + ' focusing.' : 'Nobody is focusing right now.' };
}
export function canJoin(room, uid, blocked = []) { const n = Object.keys((room && room.members) || {}); if (!room) return { ok: false, why: 'This room is closed.' }; if (n.includes(uid)) return { ok: true }; if (n.length >= MAX) return { ok: false, why: 'This room is full (up to ' + MAX + ' people).' }; if ((blocked || []).some((b) => n.includes(b))) return { ok: false, why: 'You cannot join this room.' }; return { ok: true }; }
