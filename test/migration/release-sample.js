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
  // every old event shape (made-up): one-off, no end time, late at night, each repeat, an own weekday, an end date, shared
  { const k = 'schedule-profiles/Alex/data/events', list = JSON.parse((docs[k] || { json: '[]' }).json), one = (id, x) => ({ id, kind: 'event', title: 'Sample ' + id, ownerProfile: 'Alex', shared: false, recurring: false, repeat: null, time: '10:00', endTime: '11:00', date: '2027-01-12', ...x });
    const rep = (type, x) => ({ recurring: true, date: '2027-01-12', startDate: '2027-01-12', repeat: { type, until: null }, ...x });
    list.push(one('one', { reminderMinutes: 30, location: 'Room 1', link: 'https://example.test', notes: null }), one('noend', { endTime: null }), one('late', { time: '23:40', endTime: null }), one('allday', { time: null, endTime: null }),
      one('daily', rep('daily')), one('weekly', rep('weekly')), one('monthly', rep('monthly')), one('yearly', rep('yearly')), one('fortnight', rep('every2weeks')),
      one('weekday', rep('weekly', { weekday: 5 })), one('until', rep('daily', { repeat: { type: 'daily', until: '2027-01-15' } })), one('old', { recurring: true, startDate: '2027-01-11', date: null, repeat: undefined, weekday: 1 }),
      one('both', { shared: true, time: '09:00', endTime: '09:30' }), one('past', { date: '2025-03-04' }));
    docs[k] = j(list); }
  // Training settings (made-up): the app reads them as units / startOverride (copiers review 2)
  docs['profiles/alex/meta/exerciseUnits'] = { byId: { sq: 'lb', bp: null } };
  docs['profiles/alex/meta/startOverride'] = { date: '2026-12-01' };
  // Water (made-up): a day with only the old plain list, and a day whose list disagrees with its sips (the old Hub rebuilds both from `log`)
  { const k = 'hub-profiles/Alex/data/water', w = JSON.parse(docs[k].json); w.log = { '2027-01-03': [200, 300], '2027-01-05': [300, 200] }; w.goals = { '2027-01-04': 3000 }; docs[k] = j(w); }
  // To-Do (made-up): sub-steps as the old app wrote them ({text}), and shared tasks naming people
  { const k = 'todo-profiles/Sam/data/tasks', t = JSON.parse(docs[k].json); t[0].subtasks = [{ id: 'st1', text: 'Buy stamps', done: false }, { id: 'st2', text: 'Post it', done: true }]; docs[k] = j(t); }
  { const k = 'todo-shared/tasks', t = JSON.parse(docs[k].json); t[0].a = 'Alex'; t[0].by = 'Sam'; t[1].doneBy = 'Sam'; docs[k] = j(t); }
  // To-Do lists (made-up): one personal list, one shared; Alex's first task sits in the personal list
  docs['todo-profiles/Alex/data/lists'] = j([{ id: 'l1', name: 'Errands', color: '#FF383C' }, { id: 'l2', name: 'House', shared: true }]);
  const at = JSON.parse(docs['todo-profiles/Alex/data/tasks'].json); at[0].listId = 'l1'; docs['todo-profiles/Alex/data/tasks'] = j(at);
  // Sticky notes and Checklists (made-up words), in the old widget's shapes
  docs['todo-profiles/Alex/data/stickyNotes'] = j([{ id: 'note-1', text: 'Water the made-up fern\n<twice> & more', color: '#D9E8D3', pin: true, u: 1800000000100 }, { id: 'note-2', text: '<b>Bold</b> <div>idea</div>', color: '#F6E7A6', u: 1800000000200, from: 'Sam' }, { id: 'note-3', text: 'binned', color: '#F1D7DE', u: 1800000000300, del: true }]);
  docs['todo-profiles/Sam/data/stickyNotes'] = j([{ id: 'note-4', text: 'Sam only', color: '#DCE6EE', u: 1800000000400 }]);
  docs['apps/checklist/data/state'] = j({ version: 1, lists: [
    { id: 'cl-a', title: 'Camping', owner: 'shared', due: '2027-02-01', hide: 'keep', color: '#E6DCF0', pin: true, u: 1800000000500, hist: [{ at: 1, by: 'Alex', k: 'new', t: 'x' }], items: [{ id: 'i1', t: 'Tent', done: true, at: 1800000000600 }, { id: 'i2', t: 'Cooking', done: false }, { id: 'i3', t: 'Pot', done: false, parent: 'i2', a: 'Sam' }] },
    { id: 'cl-b', title: 'Errands', owner: 'Sam', archived: true, u: 1800000000700, items: [{ id: 'i1', t: 'Stamps', done: false }] },
    { id: 'cl-c', title: 'Old one', owner: 'Alex', deleted: true, u: 1800000000800, items: [{ id: 'i1', t: 'gone soon', done: false }] },
    { id: 'cl-d', title: 'Packing template', owner: 'Alex', template: true, u: 1800000000900, items: [{ id: 'i1', t: 'Socks' }] },
    { id: 'cl-e', title: 'Groceries run', owner: 'Alex', color: '#F6E7A6', u: 1800000001000, items: [{ id: 'i1', t: 'Bags', done: false }] },
    { id: 'cl-f', title: 'Purged', owner: 'Alex', gone: true, items: [] }] });
  // Budget (made-up amounts): personal per profile and shared; `who` is a profile name in the old app
  docs['budget-profiles/Alex/data/transactions'] = j([
    { id: 'tx1', amount: 12.5, type: 'expense', categoryId: 'c1', date: '2027-01-04', note: 'lunch', createdAt: 1800000000000 },
    { id: 'tx2', amount: 2000, type: 'income', categoryId: 'i1', date: '2027-01-01', note: 'pay', createdAt: 1800000000001 },
    { amount: 3.2, type: 'expense', categoryId: 'c1', date: '2026-12-30', note: 'no id' }]);
  docs['budget-profiles/Alex/data/categories'] = j([{ id: 'c1', name: 'Food', budget: 300, color: '#AD7B20' }]);
  docs['budget-profiles/Alex/data/incomeCats'] = j([{ id: 'i1', name: 'Salary', budget: 0, color: '#2A78D6' }]);
  docs['budget-profiles/Alex/data/accounts'] = j([{ id: 'a1', name: 'Savings', type: 'savings', balance: 1234.56 }]);
  docs['budget-profiles/Alex/data/prefs'] = j({ acct: { a1: true }, hide: {} });
  docs['budget-profiles/Sam/data/transactions'] = j([{ id: 'tx3', amount: 40, type: 'expense', categoryId: 'c2', date: '2027-01-05' }]);
  docs['budget-profiles/Sam/data/debts'] = j([{ id: 'd1', name: 'Card', balance: 500.1, apr: 19.9, min: 25, dueDay: 3 }]);
  docs['budget-profiles/Sam/data/taxReturns'] = j([{ id: 'y2026', year: 2026, refund: 10 }]);
  docs['budget-shared/transactions'] = j([
    { id: 'st1', amount: 90, type: 'expense', categoryId: 'sc1', who: 'Alex', date: '2027-01-03', splitMethod: 'half', owedAmount: 45, settled: false, createdAt: 1800000000002 },
    { id: 'st2', amount: 60, type: 'expense', categoryId: 'sc1', who: 'Sam', date: '2027-01-06', splitMethod: 'exact', owedAmount: 20, settled: true },
    { id: 'st3', amount: 5, type: 'expense', categoryId: 'sc1', who: 'Pat', date: '2027-01-06' }]);
  docs['budget-shared/categories'] = j([{ id: 'sc1', name: 'Household', budget: 400, color: '#2F7C5A' }]);
  docs['budget-shared/bills'] = j([{ id: 'b1', name: 'Power', amount: 80.25, categoryId: 'sc1', dueDay: 12, freq: 'monthly', nextDue: '2027-01-12' }]);
  docs['budget-shared/recurring'] = j([{ id: 'r1', amount: 15, type: 'expense', categoryId: 'sc1', who: 'Sam', freq: 'monthly', startDate: '2027-01-01', nextIndex: 0, paused: false, createdAt: 1800000000003 }]);
  // Grocery (made-up products and prices): the whole app in modernState, plus the old pantry copy
  docs['apps/grocery-v4/data/modernState'] = j({ version: 2, startDate: '2027-01-02', activeWeek: 2, budget: 120,
    products: [{ id: 'p-rice', name: 'Rice', store: 'Shop A', price: 9.99, purchaseQty: 1 }, { id: 'p-milk', name: 'Milk', store: 'Shop A', price: 3.49, category: 'food' }],
    inventory: { 'p-rice': { onHand: 2 }, 'p-milk': { onHand: 1 } },
    weeks: { 1: { completed: true, items: [{ id: 'line-1-p-rice-0', productId: 'p-rice', plannedQty: 1, purchasedQty: 1, unitPrice: 9.99, actualPrice: 10.49 }, { id: 'extra-1', productId: null, name: 'Candles', plannedQty: 2, purchasedQty: 0, unitPrice: 0, actualPrice: null }] },
      2: { completed: false, items: [{ id: 'line-2-p-milk-0', productId: 'p-milk', plannedQty: 2, purchasedQty: 1, unitPrice: 3.49, actualPrice: 3.49 }, { id: 'extra-1', productId: null, name: 'Same id again', plannedQty: 1, purchasedQty: 0 }] } },
    history: [{ week: 1, date: '2027-01-03', planned: 3, actual: 1, lines: 2 }], purchaseLog: [{ key: '1:line-1-p-rice-0', date: '2027-01-03' }],
    stockLog: [{ pid: 'p-rice', delta: -1, date: '2027-01-05' }, { pid: 'p-milk', delta: 1, date: '2027-01-06' }] });
  docs['apps/grocery-v4/data/inventory'] = j({ 'p-rice': { onHand: 3 }, 'p-oil': { onHand: 1 } });          // rice differs (modernState wins), oil only here
  // Pledge (made-up): both people's pledges in one document, owner = profile name; one deleted, one with a tiny made-up photo, one unusable
  docs['apps/pledge-v3/data/state'] = j({ version: 3, pledges: [
    { id: 'pl1', owner: 'Alex', title: 'Walk daily', why: 'feel good', kind: 'own', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], start: '2027-01-01', perWeek: 7, misses: 1, log: { '2027-01-01': 1, '2027-01-02': 0 }, prize: { name: 'Shoes', url: '', image: 'data:image/png;base64,iVBORw0KGgo=' }, claimed: null, u: 5 },
    { id: 'pl2', owner: 'Sam', title: 'Read', kind: 'linked', mode: 'days', src: { type: 'schedule', name: 'Reading' }, days: [1, 3, 5], start: '2027-01-02', perWeek: 3, log: { '2027-01-04': 1 }, claimed: '2027-01-09', u: 6 },
    { id: 'pl3', owner: 'Sam', title: 'Old one', mode: 'days', start: '2026-11-01', log: {}, deleted: true, u: 7 },
    { id: 'pl4', owner: 'Pat', title: 'Not ours', start: '2027-01-01' }, { id: 'pl5', owner: 'Alex', title: 'No start' }] });
  // Skin (made-up): Alex's stock, check-ins, nightly tracking, weekly reviews and old position-based ticks
  docs['skin-profiles/Alex/data/productState'] = j({ cleanser: { capacity: 120, remaining: 80.5, refills: 1 }, gone: { capacity: 0, remaining: 0 } });
  docs['skin-profiles/Alex/data/checkins'] = j({ weight: [], waist: [], photos: [{ date: '2027-01-02' }], pimples: [{ date: '2027-01-02', value: 3 }, { date: '2027-01-02', value: 2 }, { date: '2027-01-05', value: 1 }] });
  docs['skin-profiles/Alex/data/trackingLog'] = j({ '2027-01-02': { overall: 'better', observation: 'calm', reactions: ['none'], hydration: 4, savedAt: '2027-01-02T21:00:00.000Z' }, bad: { x: 1 } });
  docs['skin-profiles/Alex/data/weeklyReviews'] = j({ '2027-01-03': 'less redness' });
  docs['skin-profiles/Alex/data/monthReviews'] = j({ '2027-01': { results: { a: 'better' }, score: 7, note: '' } });
  // ticked milestones (made-up words): one month's review, one of the person's own, one unticked
  docs['skin-profiles/Alex/data/milestoneLog'] = j({ '2027-01-05:Month 1 — Sample Start review — photos taken': true, '2027-01-07:Buy a made-up hat': true, '2027-01-08:Month 2 — Sample Middle review — photos taken': false });
  docs['skin-profiles/Alex/data/stepLog'] = j({ '2027-01-02:am:0': true });
  docs['skin-profiles/Alex/data/programStart'] = { startDate: '2026-12-01' };
  // Clock (per profile; made up): a repeating and a one-time alarm, one alarm with no usable time, a paused and a running timer, a stopwatch,
  // focus sessions (one with no minutes), a goal, history and world cities (one with a zone that does not exist)
  docs['clock-profiles/Alex/data/alarms'] = j([{ id: 'alarm-1', time: '06:30', label: 'Wake', days: [1, 2, 3, 4, 5], sound: 'chime', on: true }, { id: 'alarm-2', time: '18:45', label: 'Call', days: [], sound: 'bells', on: false }, { id: 'alarm-3', time: 'soon', label: 'Bad', days: [], on: true }]);
  docs['clock-profiles/Alex/data/timers'] = j([{ id: 't1', name: 'Tea', total: 300, remaining: 120, running: false, startedAt: null, remainingAtStart: null }, { id: 't2', name: 'Oven', total: 1200, remaining: 1200, running: true, startedAt: Date.parse('2027-01-09T23:50:00Z'), remainingAtStart: 1200 }]);
  docs['clock-profiles/Alex/data/stopwatch'] = j({ elapsedMs: 65000, running: false, startTs: null, laps: [20000, 45000] });
  docs['clock-profiles/Alex/data/focusSessions'] = j([{ date: '2027-01-04T09:00:00.000Z', minutes: 25, task: 'Read' }, { date: '2027-01-04T23:30:00.000Z', minutes: 50, task: '' }, { date: '2027-01-05T10:00:00.000Z', minutes: 0, task: 'none' }]);
  docs['clock-profiles/Alex/data/focusGoal'] = { value: '120' };
  docs['clock-profiles/Alex/data/history'] = j([{ type: 'timer', title: 'Tea', meta: '5 min', at: 1 }, { type: 'focus', title: 'Read', meta: '25 min', at: 2 }]);
  docs['clock-profiles/Alex/data/worldCities'] = j([{ id: 'c1', label: 'London', tz: 'Europe/London', lat: 51.5, lon: -0.13 }, { id: 'c2', label: 'Nowhere', tz: 'Mars/Base' }]);
  docs['clock-profiles/Sam/data/alarms'] = j([{ id: 'alarm-9', time: '07:00', label: '', days: [0, 6], sound: 'chime', on: true }]);
  // Calendar (household; made up): yearly days with the old two-digit month/day strings, a custom kind, one day that cannot exist
  docs['apps/calendar/data/reminderCategories'] = j([{ id: 'cat-birthday', name: 'Birthday' }, { id: 'cat-anniversary', name: 'Anniversary' }, { id: 'cat-1', name: 'Name day' }]);
  docs['apps/calendar/data/reminders'] = j([{ id: 'rem-1', name: 'Jo', month: '03', day: '14', categoryId: 'cat-birthday', circle: 'C' }, { id: 'rem-2', name: 'Us', month: '06', day: '01', categoryId: 'cat-anniversary', circle: 'O' },
    { id: 'rem-3', name: 'Kim', month: '02', day: '29', categoryId: 'cat-1' }, { id: 'rem-4', name: 'Bad', month: '02', day: '31', categoryId: 'cat-birthday', circle: 'O' }]);
  docs['apps/calendar/data/birthdays'] = j([{ id: 'b-old', name: 'Old list', month: '01', day: '02' }]);   // ignored: the newer docs exist
  return docs;
}
module.exports = { releaseSample };
