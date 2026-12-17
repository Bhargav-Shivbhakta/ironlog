// Helper links (chores-ten #7): a cleaner or a child gets a link, no account. The link carries only a name, the chores it covers and an end day; the server signs it (choreHelperCreate).
// What the household keeps: the list below (no personal data beyond the label you typed). A helper's tick counts as done, with the helper's label as who did it. Pure.
const DAY = 86400000;
export const HELPER_DAYS = [[7, 'A week'], [30, 'A month'], [90, '3 months']];
export const newRecord = ({ id, label, choreIds, expiresAt }) => ({ id, label: String(label).trim().slice(0, 40), choreIds: [...new Set(choreIds)], expiresAt, revoked: false });
export const isLive = (l, nowMs) => !!l && !l.revoked && l.expiresAt > nowMs;
export const liveLinks = (list, nowMs) => (list || []).filter((l) => isLive(l, nowMs));
export const daysLeft = (l, nowMs) => Math.max(0, Math.ceil((l.expiresAt - nowMs) / DAY));
export const leftText = (l, nowMs) => (l.revoked ? 'Stopped' : l.expiresAt <= nowMs ? 'Ended' : daysLeft(l, nowMs) === 1 ? 'Ends tomorrow' : 'Ends in ' + daysLeft(l, nowMs) + ' days');
// a tick that arrives from a helper: is it allowed? (link still live, chore on the link)
export function checkTick(link, choreId, nowMs) {
  if (!link) return { error: 'unknown', message: 'This link is not known.' }; if (link.revoked) return { error: 'revoked', message: 'This link was stopped.' };
  if (link.expiresAt <= nowMs) return { error: 'ended', message: 'This link has ended.' }; if (!link.choreIds.includes(choreId)) return { error: 'scope', message: 'This chore is not on the link.' };
  return { ok: true };
}
