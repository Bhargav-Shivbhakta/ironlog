// session.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export const LIVE_KEY = 'ironlog-gym-live-v12';
export const REST_KEY = 'ironlog-gym-rest-v1';
export function startState(existing, { profileId, date, day, mode = 'regular', now }) {
  const same = !!existing && existing.profileId === profileId && existing.date === date && existing.day === day && (existing.mode || 'regular') === mode;
  const replaced = existing && !same && existing.profileId === profileId ? existing : null;
  return { state: same ? existing : { profileId, date, day, mode, index: 0, startedAt: now, floor: false }, replaced };
}
