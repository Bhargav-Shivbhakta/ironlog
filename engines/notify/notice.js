// A notice: what an app asks the engine to tell a person. Apps never talk to a phone; they submit one of these.
import { PRIORITY, ACTIONS, MIN } from './config.js';
import { toZone, addDays, zonedToEpoch } from '../time/civil.js';

const DEFAULT_ACTIONS = { safety: ['done', 'snooze'], due: ['done', 'snooze', 'later'], nudge: ['done', 'snooze', 'later'], tip: ['done', 'later'] };
const endOfDay = (ms, tz) => zonedToEpoch(addDays(toZone(ms, tz).date, 1), '00:00', tz);
export const dayKey = (ms, tz) => toZone(ms, tz).date;

// raw: {app, kind, priority, title, body, at?, earliest?, deadline?, flex?, key?, ref?, link?, actions?, lock?, sensitive?, direct?}
// `exact: true` = the person asked for this very moment (an alarm, a timer): it rings alone, on time, through quiet hours, focus, sleep, pause and the cap; only a switch turned off stops it.
// `flex: true` = "any time from `earliest` to `deadline`": the engine picks the person's learned time. Otherwise it rings at `at`.
export function normalize(raw, { now, tz, who = 'me', ids }) {
  if (!raw || typeof raw !== 'object') throw new Error('notify.notice: expected an object');
  for (const f of ['app', 'kind']) if (!raw[f] || typeof raw[f] !== 'string') throw new Error('notify.notice: ' + f + ' is required');
  if (!PRIORITY.includes(raw.priority)) throw new Error('notify.notice: priority must be one of ' + PRIORITY.join(', '));
  if (!raw.title || typeof raw.title !== 'string') throw new Error('notify.notice: title is required');
  const at = Number.isFinite(raw.at) ? raw.at : Number.isFinite(raw.earliest) ? raw.earliest : now;
  const earliest = Number.isFinite(raw.earliest) ? raw.earliest : at;
  const deadline = Number.isFinite(raw.deadline) ? raw.deadline : raw.priority === 'safety' ? at + 24 * 60 * MIN : raw.priority === 'due' ? at + 60 * MIN : endOfDay(Math.max(at, now), tz);
  const actions = (raw.actions || DEFAULT_ACTIONS[raw.priority]).filter((a) => ACTIONS.includes(a));
  const refId = raw.ref && raw.ref.id != null ? raw.ref.id : '';
  const key = raw.key || `${raw.app}:${raw.kind}:${refId}:${dayKey(raw.flex ? earliest : at, tz)}`;
  return { id: raw.id || ids(), who: raw.who || who, app: raw.app, kind: raw.kind, priority: raw.priority, title: raw.title, body: raw.body || '', direct: raw.direct || null, kindLabel: raw.kindLabel || '',
    lock: raw.lock || null, sensitive: !!raw.sensitive, exact: !!raw.exact, ref: raw.ref || null, link: raw.link || '', flex: !!raw.flex, earliest, at, deadline, actions, key, snoozes: 0, again: false, born: now };
}
export const kindKey = (n) => `${n.app}.${n.kind}`;
// in-app (full) words, in the person's tone
export const fullText = (n, tone) => (tone === 'direct' && n.direct ? { title: n.direct.title || n.title, body: n.direct.body != null ? n.direct.body : n.body } : { title: n.title, body: n.body });
