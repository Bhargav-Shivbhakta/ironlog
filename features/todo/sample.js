// Made-up data for the dev page and the tests (design/widgets/todo.html's sample day, Monday 14 December). No real names, emails or amounts.
export const PEOPLE = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }];
export const LISTS = ['Home', 'Errands', 'Work', 'Travel'];
export const AREAS = [['Home', 'Home'], ['Errands', 'Home'], ['Work', 'Work']];     // made-up areas above the lists
export const BLOCKS = ['Breakfast', 'Deep work', 'Lunch with Sam', 'Team call', 'Gym, legs'];
// [title, day offset|null, extra]
export const TASKS = [
  ['Call the dentist', 0, { dueTime: '12:00', list: 'Home', tags: ['call'], priority: 3, notes: 'Ask about a check-up in January.' }],
  ['Reply to Sam about Saturday', 0, { list: 'Home', from: 'sam' }],
  ['Pick up the dry cleaning', 0, { list: 'Errands', tags: ['outside'], blocks: ['Lunch with Sam'] }],
  ['Pay the water bill', -1, { list: 'Home', priority: 2, repeat: { freq: 'monthly', every: 1 }, link: 'https://example.com/water' }],
  ['Book flights for March', 2, { list: 'Travel', steps: [['Compare prices', true], ['Check passport dates', false], ['Pick seats', false]], key: 'flights' }],
  ['Pack for the trip', 4, { list: 'Travel', after: 'flights' }],
  ['Return the library books', 4, { list: 'Errands', tags: ['outside', 'quick'] }],
  ['Buy a card for Jo’s birthday', 5, { list: 'Errands', to: 'sam' }],
  ['Renew the parking permit', 1, { list: 'Home', tags: ['quick'] }],
  ['Fix the squeaky hall door', null, { list: 'Home' }],
  ['Plan the spring garden', null, { list: 'Home' }],
  ['Tidy the desk', -1, { list: 'Home', done: true }],
  ['Call the bank', -2, { list: 'Errands', done: true }],
  ['Water the herbs', -3, { list: 'Home', done: true }],
  ['Water the plants', 0, { list: 'Home', done: true, by: 'sam' }],
  ['Send the weekly report', 0, { list: 'Work', done: true, repeat: { freq: 'weekly', every: 1 } }],
  ['Prepare the team update', 3, { list: 'Work', dueTime: '14:00' }],
];
export const TEMPLATES = [['Weekly reset', 'Home', 0, ['Tidy the desk', 'Plan meals for the week', 'Check the calendar together', 'Back up photos']], ['Trip prep', 'Travel', 4, ['Check passports', 'Pack chargers', 'Hold the post', 'Ask a neighbour to water the plants', 'Print the tickets']], ['Guests this weekend', 'Home', 5, ['Make up the guest room', 'Buy fresh flowers', 'Plan Saturday dinner']]];
// Up next items from the other apps (made up; the real ones come from each app's source)
export const UP = [
  { app: 'schedule', title: 'Deep work', min: 540, until: 660, act: 'tick', day: 0 }, { app: 'water', title: 'Glass of water', sub: '250 ml', min: 630, act: 'drank', day: 0 },
  { app: 'diet', title: 'Lunch with Sam', sub: 'Chicken rice bowl, 640 kcal', min: 750, act: 'ate', day: 0 }, { app: 'calendar', title: 'Team call', min: 840, day: 0 },
  { app: 'training', title: 'Gym, legs', sub: '5 exercises', min: 1050, day: 0 }, { app: 'diet', title: 'Dinner with Sam', sub: 'Dal, rice and greens', min: 1170, act: 'ate', day: 0 },
  { app: 'schedule', title: 'Morning run', min: 420, act: 'tick', day: 1 }, { app: 'diet', title: 'Breakfast', sub: 'Oats and berries', min: 480, act: 'ate', day: 1 },
  { app: 'calendar', title: 'Dentist check-up', min: 600, day: 1 }, { app: 'schedule', title: 'Deep work', min: 660, act: 'tick', day: 1 },
];
const LONG = 'Rearrangement of the unbelievably extraordinarily complicated administration paperwork for reference 123456';
// ?long=1: every title and list name longer and with a huge word; ?many=1: a long list
export const longen = (s, i) => (i % 3 === 0 ? s + ' ' + LONG : i % 3 === 1 ? s.replace(/ /g, '\u200b ') + ' ' + 'Pneumonoultramicroscopicsilicovolcanoconiosis'.slice(0, 30) : s + ' 123456 789012');
export const manyTasks = (n) => Array.from({ length: n }, (_, i) => ['Task number ' + (i + 1) + ' with a few more words', i % 9 === 0 ? -1 : i % 7 === 0 ? null : i % 5, { list: LISTS[i % 4], tags: i % 4 ? [] : ['quick'], priority: i % 6 === 0 ? 3 : 0 }]);
