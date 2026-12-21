// Invitations and answers. Household people answer inside the app; people without it get an email link and answer with no sign-up. Going, Maybe or Can't; "Suggest another" sends a time back.
// Who is coming is shown to the people invited (and the organiser) only. Moving or cancelling tells everyone invited, in plain words, and the change is recorded.
import { normInvitees } from './model.js';
import { t as tr } from './strings.js';
import { niceWhen } from './fmt.js';

export const ANSWERS = [['yes', 'Going'], ['maybe', 'Maybe'], ['no', "Can't"]];
export const label = (s) => ({ yes: 'Going', maybe: 'Maybe', no: "Can't go", pending: 'Waiting' }[s] || 'Waiting');
export const summary = (inv) => { const c = { yes: 0, maybe: 0, no: 0, pending: 0 }; for (const x of inv || []) c[x.status || 'pending']++; const p = []; if (c.yes) p.push(tr('{n} going', { n: c.yes })); if (c.maybe) p.push(tr('{n} maybe', { n: c.maybe })); if (c.no) p.push(tr('{n} can\u2019t', { n: c.no })); if (c.pending) p.push(tr('{n} waiting', { n: c.pending })); return p.join(' \u00b7 '); };
export const keyOf = (x) => x.uid || x.email;
// the list a viewer may see: the organiser and the invited see everyone; anyone else sees nothing
export const visibleTo = (e, viewer) => { const inv = e.invitees || [], mine = e.createdBy === viewer || e.owner === viewer || inv.some((x) => x.uid === viewer || (viewer.includes('@') && x.email === viewer)); return mine ? inv : []; };
export function add(e, list) { return normInvitees([...(e.invitees || []), ...list]); }
export const remove = (e, key) => (e.invitees || []).filter((x) => keyOf(x) !== key);
// an answer from a person: -> the new invitee list ({uid} or {email})
export function answer(e, key, status, { suggest = null } = {}) {
  if (!['yes', 'maybe', 'no'].includes(status)) return null; const inv = (e.invitees || []).map((x) => (keyOf(x) === key ? { ...x, status, ...(suggest ? { suggest } : { suggest: undefined }), at: undefined } : x));
  return inv.some((x) => keyOf(x) === key) ? inv : null;
}
// events waiting for my answer (household invitees by uid)
export const waiting = (events, uid) => events.filter((e) => !e.deleted && (e.invitees || []).some((x) => x.uid === uid && x.status === 'pending' && e.createdBy !== uid));
// answers that came in by email link (server `responses`) -> the new invitee lists per event
export function applyResponses(events, responses) { const out = new Map(); for (const r of responses) { const e = events.find((x) => x.id === r.eventId); if (!e) continue; const cur = out.get(e.id) || e.invitees || []; const i = cur.findIndex((x) => x.email === r.email); if (i < 0) continue; const same = cur[i].status === r.status && JSON.stringify(cur[i].suggest || null) === JSON.stringify(r.suggest || null); if (same) continue; out.set(e.id, cur.map((x, k) => (k === i ? { ...x, status: r.status, ...(r.suggest ? { suggest: r.suggest } : {}) } : x))); } return out; }
// the plain sentence a change sends ("moved to Fri 18 Dec, 10:00")
export function changeText(before, after) { const p = []; if (before.start.date !== after.start.date || before.start.time !== after.start.time) p.push(tr('moved to {when}', { when: niceWhen(after.start.date, after.start.time) })); if ((before.place || '') !== (after.place || '')) p.push(tr('place is now {place}', { place: after.place || tr('not set') })); if (before.title !== after.title) p.push(tr('renamed')); return p.join(', '); }
// who must be told about a change: everyone invited except the person who made it
export const toTell = (e, me) => (e.invitees || []).filter((x) => x.uid !== me).map((x) => (x.uid ? { uid: x.uid } : { email: x.email }));
// a mailto fallback when the server mail is off: the person sends it from their own mail app
export function mailto(e, emails, link = '') { const when = niceWhen(e.start.date, e.start.time); return 'mailto:' + encodeURIComponent(emails.join(',')).replace(/%2C/g, ',') + '?subject=' + encodeURIComponent(tr('Invitation: {title}', { title: e.title })) + '&body=' + encodeURIComponent(e.title + '\n' + when + (e.place ? '\n' + e.place : '') + (link ? '\n\n' + tr('Answer here: {link}', { link }) : '')); }
