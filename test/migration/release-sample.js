'use strict';
// MADE-UP old-shape data for the per-app release migration tests (tools/release/migrate-core.js), on the REAL old paths
// (relative to the old account's users/{uid}/). Built from test/migration/sample.js (Alex and Sam, Jo without a login) plus Schedule.
const { sample } = require('./sample');
const j = (v) => ({ json: JSON.stringify(v), updatedAt: 1 });
function releaseSample() {
  const docs = {};
  for (const [p, v] of Object.entries(sample().docs)) docs[p.replace(/^hub-profiles\/([^/]+)\/water$/, 'hub-profiles/$1/data/water')] = v;
  const week = { Monday: [{ start: '07:00', end: '08:00', activity: 'Gym' }, { start: '09:00', end: '17:00', activity: 'Work', link: { appKey: 'todo', url: '../apps/todo.html', label: 'To-Do' } }],
    Tuesday: [{ start: '06:30', end: '07:00', activity: 'Run' }], Saturday: [{ start: '10:00', end: '11:00', activity: 'Groceries' }] };
  docs['schedule-profiles/Alex/data/dayTemplates'] = j(week);
  // 2027-01-04 is a Monday: two ticks on Monday's blocks, one past the end (index 5), one unticked; 2027-01-05 Tuesday
  docs['schedule-profiles/Alex/data/templateLog'] = j({ '2027-01-04:0': true, '2027-01-04:1': true, '2027-01-04:5': true, '2027-01-04:2': false, '2027-01-05:0': true });
  docs['schedule-profiles/Alex/data/autoConfig'] = j({ workoutsOn: true, groceryOn: false });
  docs['schedule-profiles/Sam/data/dayTemplates'] = j({ MonWed: [{ start: '08:00', end: '09:00', activity: 'Class' }], TueThu: [], Fri: [], Sat: [], Sun: [] });   // the oldest saved shape
  // a To-Do item mirrored into the events array is left to the To-Do migration
  const ev = JSON.parse(docs['schedule-profiles/Sam/data/events'].json); ev.push({ id: 'tk1', kind: 'task', title: 'mirrored task', date: '2027-01-09' });
  docs['schedule-profiles/Sam/data/events'] = j(ev);
  return docs;
}
module.exports = { releaseSample };
