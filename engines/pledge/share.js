// What other people may see of a pledge, and the claim flow with a referee (pledge-next §4). Pure functions; the store's `permit` and the circle grants decide who is allowed at all.
// Rules: a supporter or squad member sees the title (if the owner allows), streak, days left, misses and the prize name, never the source data (steps, weight, meals),
// never notes or numbers. A pledge title can reveal health, so `hideTitle` shows "A pledge". Strava-derived data is never part of a view (the view has no source data at all).
import { calc, dueToday } from './core.js';

export const ROLES = ['supporter', 'referee'];
// `titles` is the owner's switch "Show pledge names to my partners" (default off): off, or `hideTitle` on the pledge, shows "A pledge" and no prize name.
export function view(p, T, { level = 'view', titles = false } = {}) {
  if (!p || p.deleted) return null; const c = calc(p, T), open = titles && !p.hideTitle;
  return { id: p.id, title: open ? p.title : 'A pledge', status: c.status, streak: c.streak, daysLeft: c.daysLeft, missed: c.missed, allowed: c.allowed, prize: open ? (p.prize && p.prize.name) || '' : '', tickedToday: !!(p.log && p.log[T]), dueToday: dueToday(p, T), claim: p.claim ? p.claim.state : null, level };
}
// The ONE record a partner may read (kind `pledgeShares`, id = the pledge id). Built here from what the owner chose; the pledge itself stays owner-only.
// It never holds notes, numbers, source data, the why, the prize photo or the link. The one photo it can hold is a proof photo (rating gap 6):
// the newest of the last 7 days, only for an agreed referee and only when the owner switched on proofShare for that pledge.
// It never holds notes, numbers, source data, the why or the link. `reply` and `claimReply` (each with its writer, `replyBy` / `claimReplyBy`) are written by the partner, never by this function.
export function proofFor(p, T) {
  const s = p && p.supporter; if (!s || s.role !== 'referee' || s.state !== 'agreed' || p.proofShare !== true) return null;
  const from = new Date(Date.parse(T + 'T12:00:00Z') - 6 * 864e5).toISOString().slice(0, 10), d = Object.keys(p.proofs || {}).filter((k) => k >= from && k <= T && /^data:image\/jpeg;base64,/.test(p.proofs[k])).sort().pop();
  return d ? { date: d, img: p.proofs[d] } : null;
}
export function shareRecord(p, T, { titles = false } = {}) {
  const v = view(p, T, { titles }), s = p && p.supporter;
  if (!v || !(s || p.squad)) return { active: false, title: '', prize: '', status: 'stopped', streak: 0, daysLeft: 0, missed: 0, allowed: 0, tickedToday: false, dueToday: false, claim: null, supporter: null, squad: false, day: T };
  return { active: true, title: v.title, prize: v.prize, status: v.status, streak: v.streak, daysLeft: v.daysLeft, missed: v.missed, allowed: v.allowed, tickedToday: v.tickedToday, dueToday: v.dueToday, claim: v.claim, supporter: s ? { uid: s.uid, role: s.role, state: s.state, cheer: s.cheer !== false, since: s.since || null } : null, squad: !!p.squad, day: T, proof: proofFor(p, T) };
}
// squad: who ticked today, nothing else. `items` are share records (own ones built with shareRecord, others read from `pledgeShares`)
export function squadRow(members, itemsByUid, T) {
  return members.map((m) => { const list = (itemsByUid[m.uid] || []).filter((r) => r && r.active && r.squad && r.status === 'active'), due = list.filter((r) => r.dueToday); return { uid: m.uid, name: m.name, due: due.length, ticked: due.filter((r) => r.day === T && r.tickedToday).length, best: list.reduce((s, r) => Math.max(s, r.streak || 0), 0) }; });
}
// choosing a supporter: any member of the household or a circle, never yourself; both must agree (the other person accepts)
export function invite(p, uid, role = 'supporter', me) { if (!uid || uid === me) return { error: 'self' }; if (!ROLES.includes(role)) return { error: 'role' }; return { supporter: { uid, role, state: 'invited', cheer: true, nudge: true, confirm: role === 'referee', since: null } }; }
export const accept = (s, at) => ({ ...s, state: 'agreed', since: at }); export const stop = () => null;
// claim: with a referee who must confirm, the claim waits; otherwise it is claimed at once
export function claimStep(p, now) {
  const s = p.supporter, needs = !!(s && s.state === 'agreed' && s.role === 'referee' && s.confirm !== false);
  if (needs) return { claim: { state: 'awaiting', at: now, by: s.uid }, claimed: null, waiting: true };
  return { claim: null, claimed: now, waiting: false };
}
export const confirmStep = (p, now) => ({ claim: { ...(p.claim || {}), state: 'ok', at: now }, claimed: now });
export const rejectStep = (p, now) => ({ claim: { ...(p.claim || {}), state: 'no', at: now }, claimed: null });
// the cheer a supporter can send (a short fixed set: no free text, nothing to moderate)
export const CHEERS = ['Nice one', 'Keep going', 'Proud of you', 'You can do it'];
