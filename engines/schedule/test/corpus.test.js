// Corpora: 200 event phrases (parser, at least 98%) and 200 block names (link guess, at least 95%). Expected values are written by hand or built from parts, never from the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../parse.js';
import { guess, linkOf } from '../links.js';

const CTX = { today: '2026-12-17', nowMin: 600 };    // Thursday
const TITLES = ['dentist', 'coffee with Jo', 'team call', 'yoga class', 'haircut', 'book club', 'parent meeting', 'physio', 'lunch with Sam', 'piano lesson'];
const DAYS = [['tomorrow', '2026-12-18'], ['Tuesday', '2026-12-22'], ['Saturday', '2026-12-19'], ['Sunday', '2026-12-20'], ['next Monday', '2026-12-21']];
const TIMES = [['3pm', '15:00'], ['9:30am', '09:30'], ['14:15', '14:15'], ['6 pm', '18:00']];
test('parser: 200 phrases (title, day, time) at least 98 percent', () => {
  let ok = 0, n = 0; const bad = [];
  for (const t of TITLES) for (const [dw, date] of DAYS) for (const [tw, hm] of TIMES) {
    n++; const text = n % 2 ? `${t} ${dw} ${tw}` : `${dw} ${tw} ${t}`, p = parseEvent(text, CTX);
    if (p && p.date === date && p.start === hm && p.title.toLowerCase().includes(t.split(' ')[0].toLowerCase())) ok++; else bad.push([text, p && [p.date, p.start, p.title]]);
  }
  assert.equal(n, 200); assert.ok(ok / n >= 0.98, `${ok}/${n}: ${JSON.stringify(bad.slice(0, 6))}`);
});
test('parser: places, lengths, ranges and repeats', () => {
  const cases = [
    ['dentist Tuesday 3pm at Smile Dental', { location: 'Smile Dental', start: '15:00', minutes: 30 }], ['coffee tomorrow 10am for 45 min', { minutes: 45, end: '10:45', location: null }],
    ['meeting 3-4pm tomorrow', { start: '15:00', end: '16:00', minutes: 60 }], ['workshop saturday 9 to 11:30am at The Hub', { start: '09:00', end: '11:30', location: 'The Hub' }],
    ['yoga every Thursday 6 to 7pm at Studio 4', { repeat: { type: 'weekly' }, start: '18:00', location: 'Studio 4' }], ['lunch friday for 1 hour', { minutes: 60 }], ['swim saturday 7am for half an hour', { minutes: 30 }],
    ['book club monthly 8pm', { repeat: { type: 'monthly' } }], ['standup daily 9:15am', { repeat: { type: 'daily' }, start: '09:15' }], ['pay rent', { timed: false, start: null }],
    ['dinner at 7pm tomorrow', { start: '19:00', location: null }], ['gym at 6am', { start: '06:00', location: null }],
  ];
  for (const [text, want] of cases) { const p = parseEvent(text, CTX); assert.ok(p, text); for (const [k, v] of Object.entries(want)) assert.deepEqual(p[k], v, text + ' ' + k); }
  assert.equal(parseEvent('', CTX), null); assert.equal(parseEvent('   ', CTX), null);
});
test('parser: travel is wanted only with a place and a time', () => {
  assert.equal(parseEvent('dentist tomorrow 3pm at Smile Dental', CTX).travelWanted, true); assert.equal(parseEvent('dentist tomorrow 3pm', CTX).travelWanted, false); assert.equal(parseEvent('buy milk at Tesco', CTX).travelWanted, false);
});
const NAMES = {
  training: ['Gym', 'Morning run', 'Gym, push day', 'Yoga at home', 'Long run', 'Swim', 'Leg day', 'Pilates', 'HIIT session', 'Stretching', 'Cycling', 'Home workout', 'Weights', 'Cardio', 'Pull day', 'Upper body', 'Spin class', 'Mobility', 'Evening jog', 'Workout', 'Training', 'Climbing', 'Lower body', 'Crossfit', 'Run', 'Morning workout', 'Gym time', 'Lift', 'Swimming laps', 'Push day'],
  diet: ['Breakfast', 'Lunch with Sam', 'Dinner', 'Snack', 'Slow breakfast', 'Brunch', 'Lunch', 'Meal prep', 'Late dinner', 'Supper', 'Family dinner', 'Afternoon snack', 'Quick lunch', 'Breakfast with Jo', 'Dinner out', 'Eat', 'Pre-workout snack', 'Weekend brunch', 'Lunch break meal', 'Dinner at home', 'Food prep', 'Big breakfast', 'Light dinner', 'Lunch at desk', 'Second breakfast', 'Dinner with friends', 'Sunday lunch', 'Early dinner', 'Snack time', 'Birthday lunch'],
  skin: ['Morning skin', 'Wind down', 'Skincare', 'Night skincare', 'Cleanse and moisturise', 'Sunscreen', 'Skin routine', 'Evening wind down', 'Face mask', 'Get ready', 'Serum and cream', 'Morning skincare', 'Wind-down', 'Skin care', 'Face wash'],
  chores: ['Tidy up', 'Laundry', 'Vacuum the flat', 'Dishes', 'Clean the kitchen', 'Take out the bins', 'Chores', 'Declutter desk', 'Mop floors', 'Dusting', 'Ironing', 'Clean bathroom', 'Evening tidy', 'Wash the car', 'Dishwashing', 'Cleaning', 'Trash day', 'Water the plants', 'Tidy the living room', 'Laundry and ironing', 'House cleaning', 'Quick tidy', 'Weekend chores', 'Vacuuming', 'Clean fridge', 'Sort the laundry', 'Do the dishes', 'Bins out', 'Chore time', 'Dust shelves'],
  grocery: ['Groceries', 'Grocery run', 'Supermarket', 'Weekly shop', 'Food shop', 'Farmers market', 'Grocery shopping', 'Shopping trip', 'Pick up groceries', 'Market run', 'Big grocery shop', 'Groceries and bins', 'Grocery store', 'Top-up groceries', 'Saturday groceries'],
  todo: ['Deep work', 'Focus time', 'Admin', 'Emails', 'Inbox zero', 'Paperwork', 'Study', 'Homework', 'Planning the week', 'Plan the day', 'Do the taxes', 'Pay bills', 'Focus block', 'Admin hour', 'Catch up on email', 'Deep work: report', 'Study session', 'Evening study', 'Weekly planning', 'To-do time', 'Homework hour', 'Check emails', 'Morning admin', 'Taxes', 'Focus work'],
  none: ['Dentist', 'Team call', 'Commute', 'Travel to gym', 'Sleep', 'Flight to Berlin', 'Haircut', 'Doctor', 'Free time', 'Reading', 'Drive to work', 'Meeting', 'Bus to town', 'Call mum', 'Movie night', 'Walk home', 'Book club', 'Coffee with Jo', 'Birthday party', 'Piano lesson', 'Nap', 'Train to Leeds', 'Parent meeting', 'Concert', 'Taxi to airport', 'Date night', 'Hobby time', 'Music practice', 'Church', 'Volunteering', 'Travel home', 'Therapy', 'Bedtime', 'Quiet time', 'Gaming', 'Phone call with Dad', 'Presentation', 'Interview', 'Standup', 'Lecture', 'Pottery class', 'Guitar', 'Break', 'Meditation', 'Journaling', 'Visit grandma', 'Podcast', 'Choir', 'Board games', 'Sketching', 'Wedding', 'Gardening', 'Language exchange', 'Morning pages', 'Car service'],
};
test('link guess: 200 block names, at least 95 percent right', () => {
  let n = 0, ok = 0; const bad = [];
  for (const [app, list] of Object.entries(NAMES)) for (const name of list) { n++; const g = guess(name), want = app === 'none' ? null : app; if (g === want) ok++; else bad.push([name, g, want]); }
  assert.equal(n, 200); assert.ok(ok / n >= 0.95, `${ok}/${n}: ${JSON.stringify(bad)}`);
});
test('the person\u2019s own link wins over a guess, and "No link" turns it off', () => {
  assert.equal(linkOf({ activity: 'Gym', link: { app: 'chores' } }).app, 'chores'); assert.equal(linkOf({ activity: 'Gym', link: { app: 'none' } }), null);
  assert.equal(linkOf({ activity: 'Gym' }).by, 'name'); assert.equal(linkOf({ activity: 'x', link: { url: 'https://x.test', label: 'Doc' } }).by, 'you'); assert.equal(linkOf({ activity: 'Sleep' }), null);
});
