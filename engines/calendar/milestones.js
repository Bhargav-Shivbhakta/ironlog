// Shared milestones for circles (CR-43): an all-day day-with-a-countdown that a circle shares (a group exam, a race, a launch).
// A circle is a few people (2 to 5) outside the household. This file is only the shapes and the wording; the circle layer (members, sharing) is a port:
//   ports.circles = { list() -> [{id, name, members:[{name}]}], share(circleId, {kind:'events', id}) -> {ok}|{error, message}, unshare(circleId, ref), milestones(from, to) -> [{id, title, date, circleId, circleName, by?, note?}] }
// A member sees the day, the title and who is in the circle. Nothing else of the owner's calendar is shared.
import { daysBetween } from '../time/civil.js';

export const MAX_TITLE = 120;
export const milestoneOf = (e) => (e && e.milestone && e.milestone.circleId ? { circleId: String(e.milestone.circleId).slice(0, 80), name: String(e.milestone.name || '').slice(0, 80) } : null);
export const clean = (m, circles = []) => { if (!m || !m.circleId) return null; const c = circles.find((x) => x.id === m.circleId); return { circleId: String(m.circleId).slice(0, 80), name: c ? c.name : String(m.name || '').slice(0, 80) }; };
// the line on a card: "Study group milestone · 12 days to go"
export function line(m, date, today) { const n = daysBetween(today, date); return (m.name || 'Circle') + ' milestone' + (n > 1 ? ' \u00b7 ' + n + ' days to go' : n === 1 ? ' \u00b7 tomorrow' : n === 0 ? ' \u00b7 today' : ''); }
// the circle's own milestones from other members, as read-only items
export const items = (list, from, to) => (list || []).filter((m) => m && m.date >= from && m.date <= to && m.title).map((m) => ({ id: 'ms:' + m.circleId + ':' + m.id, ref: 'ms:' + m.id, src: 'sub', kind: 'milestone', title: String(m.title).slice(0, MAX_TITLE), date: m.date, t: null, dur: 0, who: 'both', place: '', link: '', sub: (m.circleName || 'Circle') + (m.by ? ' \u00b7 ' + m.by : ''), note: m.note || '', readOnly: true, milestone: { circleId: m.circleId, name: m.circleName || '' } }));
// what the port said, in plain words
export const failText = (r) => (r && r.message) || 'The circle could not be updated. The milestone is saved for you only.';
