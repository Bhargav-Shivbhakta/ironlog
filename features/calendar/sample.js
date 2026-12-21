// Made-up data for the dev page and the tests (design/widgets/calendar.html's sample week, Monday 14 December 2026). No real names, emails or places.
export const PEOPLE = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }];
// [title, day offset from the sample Monday, 'HH:MM'|null, minutes, extra]
export const EVENTS = [
  ['Team call', 0, '15:00', 60, { url: 'meet.example.com/team', repeat: { freq: 'weekly', every: 1 }, alerts: [10], kind: 'meeting' }],
  ['Dinner with Sam', 0, '19:30', 120, { place: 'Lina’s, Harbour Street', shared: true, alerts: [60], kind: 'meal' }],
  ['Dentist', 1, '10:00', 45, { place: 'Harbour Dental', alerts: [1440], kind: 'appointment' }],
  ['Call with the bank', 1, '10:30', 30, { alerts: [10] }],
  ['Pottery class', 2, '18:30', 90, { who: 'sam', place: 'Clay Studio', repeat: { freq: 'weekly', every: 1 } }],
  ['Yoga', 3, '18:00', 60, { place: 'Riverside studio', repeat: { freq: 'weekly', every: 1 } }],
  ['Movie night', 4, '20:00', 150, { shared: true }],
  ['Farmers market', 5, '09:00', 90, { shared: true, place: 'Old Square' }],
  ['Haircut', -4, '17:00', 45, { place: 'Cut & Co' }],
  ['Book club', -3, '19:00', 90, { who: 'sam', place: 'Library café' }],
  ['Train to the coast', 9, '08:15', 150, { shared: true, place: 'Central Station', kind: 'flight' }],
  ['Team planning', 22, '10:00', 90, { url: 'meet.example.com/plan' }],
  ['Spring trip', 40, null, 0, { allDay: true, endOff: 44, kind: 'trip', shared: true, countdown: true }],
];
export const OCCASIONS = [['Jo', 12, 19, 'close', 'cat-birthday'], ['Robin', 12, 29, 'other', 'cat-birthday'], ['Our anniversary', 1, 9, 'close', 'cat-anniversary']];
export const TASKS = [
  { id: 'tk1', title: 'Call the plumber', due: '2026-12-14', est: 20 }, { id: 'tk7', title: 'Plan the running route', due: null, blockRefs: [{ label: 'Morning run', weekday: 'Tuesday' }] }, { id: 'tk2', title: 'Book flights for March', due: '2026-12-15', est: 60 }, { id: 'tk3', title: 'Send the weekly report', due: '2026-12-18', dueTime: '12:00', est: 45, priority: 2 },
  { id: 'tk4', title: 'Plan the spring garden', due: null, est: 60 }, { id: 'tk5', title: 'Fix the squeaky hall door', due: null, est: 30, priority: 1 }, { id: 'tk6', title: 'Write the team update', due: '2026-12-17', est: 90, priority: 3 },
];
export const CHORES = [{ id: 'ch1', name: 'Take out the recycling', freqType: 'specificDays', days: ['Monday'], lastCompleted: '2026-12-07', assignee: 'sam' }, { id: 'ch2', name: 'Water the plants', freqType: 'everyNDays', freqDays: 7, lastCompleted: '2026-12-09' }];
export const ROUTINE = { 1: [{ start: '07:00', end: '07:45', activity: 'Morning run' }], 2: [{ start: '07:00', end: '07:45', activity: 'Morning run' }], 3: [{ start: '07:00', end: '07:45', activity: 'Morning run' }], 4: [{ start: '07:00', end: '07:45', activity: 'Morning run' }], 5: [{ start: '07:00', end: '07:45', activity: 'Morning run' }], 0: [{ start: '18:00', end: '18:30', activity: 'Plan the week' }] };
export const DEADLINES = [{ id: 'bill1', app: 'budget', title: 'Water bill due', date: '2026-12-16', sub: 'Budget' }, { id: 'tax1', app: 'budget', title: 'Insurance renewal', date: '2026-12-22', sub: 'Budget' }];
export const HOLIDAYS = [{ date: '2026-12-25', name: 'Christmas Day' }, { date: '2026-12-26', name: 'Boxing Day' }, { date: '2027-01-01', name: 'New Year’s Day' }];
const LONG = 'Rearrangement of the unbelievably extraordinarily complicated administration paperwork for reference 123456';
// ?long=1: every title and place longer and with a huge word; ?many=1: a very busy week
export const longen = (s, i) => (i % 3 === 0 ? s + ' ' + LONG : i % 3 === 1 ? s + ' Pneumonoultramicroscopicsilicovolcanoconiosis' : s + ' 123456 789012');
export const manyEvents = (n, monday) => Array.from({ length: n }, (_, i) => ['Meeting number ' + (i + 1) + ' with a few more words', i % 7, String(8 + (i % 10)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00'), 30 + (i % 3) * 15, { place: i % 4 ? '' : 'Room ' + i }]).map((x) => x.concat(monday));
