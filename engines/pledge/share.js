// What other people may see of a pledge, and the claim flow with a referee (pledge-next §4). Pure functions; the store's `permit` and the circle grants decide who is allowed at all.
// Rules: a supporter or squad member sees the title (if the owner allows), streak, days left, misses and the prize name, never the source data (steps, weight, meals),
// never notes or numbers. A pledge title can reveal health, so `hideTitle` shows "A pledge". Strava-derived data is never part of a view (the view has no source data at all).
import { calc, dueToday } from './core.js';

export const ROLES = ['supporter', 'referee'];
export function view(p, T, { level = 'view' } = {}) {
  if (!p || p.deleted) return null; const c = calc(p, T);
  return { id: p.id, title: p.hideTitle ? 'A pledge' : p.title, status: c.status, streak: c.streak, daysLeft: c.daysLeft, missed: c.missed, allowed: c.allowed, prize: p.hideTitle ? '' : (p.prize && p.prize.name) || '', tickedToday: !!(p.log && p.log[T]), dueToday: dueToday(p, T), claim: p.claim ? p.claim.state : null, level };
}
// squad: who ticked today, nothing else (a source-ticked pledge shows only as ticked)
export function squadRow(members, pledgesByUid, T) {
  return members.map((m) => { const list = (pledgesByUid[m.uid] || []).filter((p) => !p.deleted && p.squad && calc(p, T).status === 'active'), due = list.filter((p) => dueToday(p, T)); return { uid: m.uid, name: m.name, due: due.length, ticked: due.filter((p) => p.log && p.log[T]).length, best: list.reduce((s, p) => Math.max(s, calc(p, T).streak), 0) }; });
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
