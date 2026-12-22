// Outside sources, each off until the person switches it on. GitHub is read from its public API (no key; public activity only). Strava goes through the server
// (functions/pledge/strava.js), which holds the sign-in; with no server or no key it says so. Returns the set of days that count.
import { toZone, deviceZone } from '../time/civil.js';

export const GITHUB_USER = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const COUNTS = new Set(['PushEvent', 'PullRequestEvent', 'IssuesEvent', 'PullRequestReviewEvent', 'CreateEvent']);
export async function githubDays(user, { fetchFn = (...a) => fetch(...a), zone = deviceZone() } = {}) {
  if (!GITHUB_USER.test(String(user || ''))) return { error: 'user', message: 'Enter a GitHub user name.' };
  let r; try { r = await fetchFn(`https://api.github.com/users/${encodeURIComponent(user)}/events/public?per_page=100`, { headers: { accept: 'application/vnd.github+json' } }); } catch { return { error: 'offline', message: 'GitHub could not be reached.' }; }
  if (r.status === 404) return { error: 'user', message: 'No GitHub user with that name.' };
  if (!r.ok) return { error: 'busy', message: 'GitHub is busy. It will try again later.' };
  return { days: (await r.json()).filter((e) => COUNTS.has(e.type)).map((e) => toZone(Date.parse(e.created_at), zone).date) };
}
export async function stravaDays(call, from) {
  if (!call) return { error: 'server', message: 'Strava is not available yet.' };
  try { const r = await call('stravaDays', { from }); return { days: (r && r.days) || [] }; } catch (e) { return { error: (e && e.code) || 'server', message: 'Strava is not connected yet.' }; }
}
// cfg: the person's Pledge settings. -> {github: [dates] | undefined, strava: ...}
export async function externalFacts(needs, cfg, { call, fetchFn, zone, from } = {}) {
  const out = {};
  if (needs.has('github') && cfg.github && cfg.githubUser) { const r = await githubDays(cfg.githubUser, { fetchFn, zone }); if (r.days) out.github = r.days; }
  if (needs.has('strava') && cfg.strava) { const r = await stravaDays(call, from); if (r.days) out.strava = r.days; }
  return out;
}
