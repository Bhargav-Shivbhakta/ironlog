// Made-up data for the dev page and the tests (design/widgets/notes.html's sample, Monday 14 December). No real names, emails or amounts.
export const PEOPLE = [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }];
// [title, kind, {space, pin, due, remind, color, tags, items:[[text, done, parentIndex, assignee]], html, archived, deleted, shopping, reset}]
export const LISTS = [
  ['Packing', 'list', { space: 'household', pin: true, due: 2, remind: 'before', items: [['Passport', 1, null, 'alex'], ['Charger', 0, null, 'sam'], ['Sunscreen'], ['Toiletries'], ['Toothbrush', 1, 3], ['Razor', 0, 3], ['Book', 0, null, 'alex'], ['Adapter'], ['Headphones']] }],
  ['Weekly reset', 'list', { space: 'household', due: 6, remind: 'day', reset: { freq: 'weekly', weekday: 0, time: '09:00' }, items: [['Change the sheets', 1, null, 'alex'], ['Water the plants', 0, null, 'sam'], ['Take out recycling'], ['Wipe the hob']] }],
  ['Ideas', 'note', { space: 'household', color: 'grocery', tags: ['home'], html: '<div>Try the new pasta recipe on Friday</div><div><b>Weekend</b></div><ul><li>Farmers market at 9</li><li>Call Mum about Sunday lunch</li><li>Fix the bike light</li></ul>' }],
  ['Gift ideas', 'list', { space: 'me', items: [['Scarf'], ['Board game'], ['Plant']] }],
  ['Shopping', 'list', { space: 'household', shopping: true, items: [['Milk'], ['Bananas'], ['Bread'], ['Chicken thighs'], ['Washing-up liquid'], ['Frozen peas'], ['Rice']] }],
  ['Moving day', 'list', { space: 'household', archived: true, items: [['Read the meters', 1], ['Hand back the keys', 1]] }],
  ['Old shopping list', 'list', { space: 'me', deleted: true, items: [['Bread'], ['Butter']] }],
];
const LONG = 'Rearrangement of the unbelievably extraordinarily complicated administration paperwork for reference 123456';
export const longen = (s, i) => (i % 3 === 0 ? s + ' ' + LONG : i % 3 === 1 ? s + ' Pneumonoultramicroscopicsilicovolcanoconiosis' : s + ' 123456 789012');
export const manyItems = (n) => Array.from({ length: n }, (_, i) => ['Item number ' + (i + 1) + ' with a few more words']);
