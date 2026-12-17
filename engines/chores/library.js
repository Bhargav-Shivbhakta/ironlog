// The starter chore library and room setup (chores-ten #4). Our own text, written for this app (no copying of other apps' templates; source: "own text").
// Tick rooms and a few household facts, get chores with times, effort, how-to steps and supplies; confirm all, or untick a few.
import { addDays } from '../time/civil.js';
import { CFG } from './config.js';
import { inferCategory } from './infer.js';

export const ROOMS = [
  { id: 'kitchen', label: 'Kitchen', icon: 'cooking-pot', category: 'Kitchen' }, { id: 'bathroom', label: 'Bathroom', icon: 'bath', category: 'Bathroom' },
  { id: 'bedroom', label: 'Bedroom', icon: 'bed-double', category: 'Cleaning' }, { id: 'living', label: 'Living room', icon: 'sofa', category: 'Cleaning' },
  { id: 'hall', label: 'Hall and stairs', icon: 'door-open', category: 'Cleaning' }, { id: 'laundry', label: 'Laundry', icon: 'shirt', category: 'Laundry' },
  { id: 'office', label: 'Home office', icon: 'laptop', category: 'Cleaning' }, { id: 'kids', label: 'Kids\u2019 room', icon: 'blocks', category: 'Cleaning', flag: 'kids' },
  { id: 'balcony', label: 'Balcony', icon: 'flower-2', category: 'Home', flag: 'balcony' }, { id: 'home', label: 'Whole home', icon: 'house', category: 'Home', always: true },
];
// "Has a ..." toggles: each one adds the chores that need it (and the kids' and balcony rooms follow their toggle)
export const FLAGS = [{ id: 'pet', label: 'Has a pet', icon: 'paw-print' }, { id: 'kids', label: 'Has kids', icon: 'baby' }, { id: 'balcony', label: 'Has a balcony', icon: 'flower-2' }, { id: 'plants', label: 'Has plants', icon: 'sprout' }];
export const LEVELS = [['light', 'Light'], ['normal', 'Normal'], ['thorough', 'Thorough']];

// [id, room, name, minutes, effort 1-3, every N days (normal level), steps, supplies, needs-flag]
const T = [
  ['k-counters', 'kitchen', 'Wipe the kitchen counters', 5, 1, 1, ['Clear the counters', 'Spray and wipe', 'Dry the edges'], ['Kitchen spray', 'Cloth']],
  ['k-dishes', 'kitchen', 'Wash the dishes', 15, 2, 1, ['Scrape the plates', 'Wash or load the machine', 'Dry and put away'], ['Dish soap', 'Sponge']],
  ['k-bin', 'kitchen', 'Empty the kitchen bin', 3, 1, 2, ['Tie the bag', 'Take it out', 'Fit a fresh bag'], ['Bin bags']],
  ['k-sink', 'kitchen', 'Scrub the kitchen sink', 5, 1, 3, ['Clear the sink', 'Scrub with cleaner', 'Rinse and wipe dry'], ['Sink cleaner', 'Sponge']],
  ['k-floor', 'kitchen', 'Mop the kitchen floor', 15, 2, 7, ['Sweep first', 'Mop with warm water', 'Let it dry'], ['Floor cleaner']],
  ['k-micro', 'kitchen', 'Wipe the microwave', 5, 1, 14, ['Heat a bowl of water for a minute', 'Wipe the inside', 'Wipe the door'], ['Cloth']],
  ['k-fridge', 'kitchen', 'Clean the fridge', 20, 2, 30, ['Take everything out and bin old food', 'Wipe the shelves with warm soapy water', 'Dry, then put things back'], ['Sponge', 'Dish soap', 'Cloth']],
  ['k-doors', 'kitchen', 'Wipe the cupboard doors', 10, 1, 30, ['Spray a cloth, not the door', 'Wipe handles first', 'Dry it off'], ['Kitchen spray', 'Cloth']],
  ['k-kettle', 'kitchen', 'Descale the kettle', 10, 1, 45, ['Boil water with vinegar', 'Leave it for ten minutes', 'Rinse twice'], ['White vinegar']],
  ['k-pantry', 'kitchen', 'Tidy the pantry', 15, 1, 30, ['Check dates', 'Group like with like', 'Make a list of what is low'], []],
  ['k-oven', 'kitchen', 'Clean the oven', 30, 3, 60, ['Take out the racks', 'Apply oven cleaner and wait', 'Wipe out and rinse the racks'], ['Oven cleaner', 'Gloves']],
  ['b-sink', 'bathroom', 'Wipe the bathroom sink and mirror', 5, 1, 3, ['Spray the sink', 'Wipe the taps and basin', 'Buff the mirror'], ['Bathroom spray', 'Cloth']],
  ['b-toilet', 'bathroom', 'Clean the toilet', 10, 2, 4, ['Apply cleaner under the rim', 'Scrub the bowl', 'Wipe the seat and base'], ['Toilet cleaner', 'Brush', 'Gloves']],
  ['b-bin', 'bathroom', 'Empty the bathroom bin', 3, 1, 4, ['Tie the bag', 'Take it out', 'Fit a fresh bag'], ['Bin bags']],
  ['b-towels', 'bathroom', 'Swap the bath towels', 5, 1, 4, ['Take the used ones', 'Hang fresh ones', 'Add them to the wash'], []],
  ['b-shower', 'bathroom', 'Scrub the shower', 20, 3, 7, ['Spray the walls and tray', 'Scrub corners and taps', 'Rinse and squeegee the glass'], ['Bathroom spray', 'Scrub brush']],
  ['b-floor', 'bathroom', 'Mop the bathroom floor', 10, 2, 7, ['Lift the mats', 'Mop corners first', 'Let it dry'], ['Floor cleaner']],
  ['b-grout', 'bathroom', 'Scrub the grout', 25, 3, 45, ['Apply paste to the lines', 'Scrub with a small brush', 'Rinse well'], ['Grout brush', 'Baking soda']],
  ['r-bed', 'bedroom', 'Make the bed', 3, 1, 1, ['Pull the sheet tight', 'Straighten the duvet', 'Plump the pillows'], []],
  ['r-vac', 'bedroom', 'Vacuum the bedroom', 10, 2, 7, ['Pick things off the floor', 'Vacuum under the bed', 'Do the edges last'], []],
  ['r-dust', 'bedroom', 'Dust the bedroom surfaces', 10, 1, 14, ['Top to bottom', 'Use a damp cloth', 'Skip nothing behind the lamp'], ['Duster']],
  ['r-sheets', 'bedroom', 'Change the bed sheets', 15, 2, 14, ['Strip the bed', 'Put on fresh sheets', 'Start a wash'], ['Clean sheets']],
  ['r-mattress', 'bedroom', 'Turn the mattress', 10, 2, 90, ['Strip the bed', 'Rotate it end to end', 'Remake the bed'], []],
  ['r-wardrobe', 'bedroom', 'Sort the wardrobe', 25, 2, 90, ['Take out what you have not worn', 'Fold or hang the rest', 'Bag what to give away'], ['Bags']],
  ['l-tidy', 'living', 'Tidy the living room', 10, 1, 1, ['Cups and plates to the kitchen', 'Cushions back in place', 'Clear the table'], []],
  ['l-vac', 'living', 'Vacuum the living room', 20, 2, 7, ['Clear the floor', 'Vacuum under the sofa', 'Empty the bin when full'], ['Vacuum bags']],
  ['l-dust', 'living', 'Dust the shelves', 10, 1, 10, ['Top to bottom', 'Lift the small things', 'Wipe, then put back'], ['Duster']],
  ['l-sofa', 'living', 'Vacuum the sofa', 10, 1, 21, ['Lift the cushions', 'Use the soft brush', 'Check the gaps'], []],
  ['l-windows', 'living', 'Clean the windows', 30, 3, 60, ['Dust the frames', 'Spray and wipe the glass', 'Dry with a clean cloth'], ['Glass cleaner', 'Cloth']],
  ['h-sweep', 'hall', 'Sweep the hall', 8, 1, 7, ['Move the shoes', 'Sweep towards the door', 'Pick up with a pan'], ['Broom and pan']],
  ['h-shoes', 'hall', 'Tidy the shoes', 5, 1, 7, ['Pair them up', 'Wipe the rack', 'Put away off-season pairs'], []],
  ['h-stairs', 'hall', 'Vacuum the stairs', 15, 2, 7, ['Start at the top', 'Use the small nozzle on the edges', 'Wipe the rail'], []],
  ['h-mat', 'hall', 'Shake out the doormat', 3, 1, 14, ['Take it outside', 'Shake or beat it', 'Sweep the step'], []],
  ['u-wash', 'laundry', 'Do a load of laundry', 20, 2, 3, ['Sort lights and darks', 'Wash at the right setting', 'Hang or dry'], ['Detergent']],
  ['u-fold', 'laundry', 'Fold and put away the laundry', 15, 1, 3, ['Fold while it is warm', 'Sort by person', 'Put it away'], []],
  ['u-iron', 'laundry', 'Iron the shirts', 25, 2, 14, ['Fill the iron', 'Start with collars', 'Hang straight away'], []],
  ['u-machine', 'laundry', 'Clean the washing machine', 15, 2, 60, ['Wipe the door seal', 'Run an empty hot wash with cleaner', 'Leave the door open to dry'], ['Machine cleaner']],
  ['o-desk', 'office', 'Clear the desk', 5, 1, 7, ['Bin the scrap', 'File what stays', 'Wipe the surface'], []],
  ['o-dust', 'office', 'Dust the desk and screens', 10, 1, 14, ['Switch the screen off', 'Use a dry microfibre cloth', 'Wipe keys and the mouse'], ['Microfibre cloth']],
  ['kr-toys', 'kids', 'Tidy the toys', 10, 1, 1, ['Sort into the boxes', 'Check under the bed', 'Put the books back'], []],
  ['kr-vac', 'kids', 'Vacuum the kids\u2019 room', 10, 2, 7, ['Pick up small pieces first', 'Vacuum the whole floor', 'Check the corners'], []],
  ['kr-sheets', 'kids', 'Change the kids\u2019 bed sheets', 15, 2, 14, ['Strip the bed', 'Put on fresh sheets', 'Start a wash'], ['Clean sheets']],
  ['kr-clothes', 'kids', 'Sort outgrown clothes', 20, 2, 90, ['Try the doubtful pieces', 'Bag what is too small', 'Note what is needed'], ['Bags']],
  ['bl-sweep', 'balcony', 'Sweep the balcony', 10, 1, 14, ['Clear the pots', 'Sweep towards the drain', 'Put it all back'], ['Broom and pan']],
  ['bl-furniture', 'balcony', 'Wipe the balcony furniture', 10, 1, 30, ['Brush off the dirt', 'Wipe with soapy water', 'Dry the seats'], ['Cloth', 'Dish soap']],
  ['p-bowls', 'home', 'Wash the pet bowls', 5, 1, 1, ['Empty the old food', 'Wash with hot soapy water', 'Dry and refill'], ['Dish soap'], 'pet'],
  ['p-hair', 'home', 'Vacuum the pet hair', 15, 2, 4, ['Start with the sofa', 'Do the floor', 'Empty the vacuum'], [], 'pet'],
  ['p-brush', 'home', 'Brush the pet', 10, 1, 7, ['Pick a calm moment', 'Brush with the coat', 'Wipe the brush clean'], ['Pet brush'], 'pet'],
  ['p-bed', 'home', 'Wash the pet bed', 15, 2, 30, ['Shake it out', 'Wash on a warm setting', 'Dry fully'], [], 'pet'],
  ['pl-water', 'home', 'Water the plants', 5, 1, 4, ['Check the soil first', 'Water until it drains', 'Empty the saucers'], [], 'plants'],
  ['pl-leaves', 'home', 'Wipe the plant leaves', 10, 1, 30, ['Use a damp cloth', 'Support each leaf', 'Turn the pot a quarter'], ['Cloth'], 'plants'],
  ['g-bins', 'home', 'Take out the rubbish and recycling', 5, 1, 4, ['Tie the bags', 'Rinse and flatten recycling', 'Fit fresh liners'], ['Bin bags']],
  ['g-shop', 'home', 'Do the grocery shop', 45, 2, 7, ['Check the list', 'Shop', 'Put it away'], []],
  ['g-restock', 'home', 'Restock household supplies', 15, 1, 14, ['Check cleaning supplies and paper goods', 'Add what is low to the list', 'Shelve the new stock'], []],
].map((x) => ({ id: x[0], room: x[1], name: x[2], minutes: x[3], effort: x[4], every: x[5], steps: x[6], supplies: x[7], needs: x[8] || null }));

export const TEMPLATES = Object.freeze(T);
const roomOf = (id) => ROOMS.find((r) => r.id === id);
export const every = (t, level) => Math.max(1, Math.round(t.every * (CFG.levels[level] || 1)));

// which templates a selection brings: ticked rooms (Whole home always), a room's own toggle, and the toggles' chores
export function pick({ rooms = [], flags = [] }) {
  const rs = new Set(rooms.concat(['home'])), fl = new Set(flags);
  return TEMPLATES.filter((t) => { const r = roomOf(t.room); if (!rs.has(t.room)) return false; if (r.flag && !fl.has(r.flag)) return false; if (t.needs && !fl.has(t.needs)) return false; return true; });
}
// selection: {rooms, flags, level: light|normal|thorough, people: [A, B], today, skip: [templateId], existing: [chore]}
// -> {chores (ready to save), groups: [{room, label, chores}], count, minutes (a week's worth), perPerson}
export function preview(sel) {
  const level = sel.level || 'normal', people = sel.people || [], skip = new Set(sel.skip || []), today = sel.today;
  const have = new Set((sel.existing || []).map((c) => c.libraryId).filter(Boolean)), haveNames = new Set((sel.existing || []).map((c) => String(c.name).toLowerCase()));
  const list = pick(sel).filter((t) => !skip.has(t.id) && !have.has(t.id) && !haveNames.has(t.name.toLowerCase()));
  const weekly = (t) => (t.minutes * CFG.effort[t.effort]) * 7 / every(t, level);
  const load = Object.fromEntries(people.map((p) => [p, 0])), made = [];
  const stagger = {};
  for (const t of list.slice().sort((a, b) => weekly(b) - weekly(a) || a.id.localeCompare(b.id))) {    // the heaviest first, each to whoever has less so far
    const who = people.length ? people.slice().sort((a, b) => load[a] - load[b] || people.indexOf(a) - people.indexOf(b))[0] : null;
    if (who) load[who] += weekly(t);
    const n = every(t, level), k = (stagger[n] = (stagger[n] || 0) + 1) - 1;
    const c = { libraryId: t.id, name: t.name, room: roomOf(t.room).label, category: roomOf(t.room).category || inferCategory(t.name), estimatedMinutes: t.minutes, effort: t.effort, steps: t.steps.slice(), instructions: t.steps.join(' \u2192 '), supplies: t.supplies.join(', ') || null, suppliesList: t.supplies.slice(),
      freqType: n === 1 ? 'daily' : 'everyNDays', ...(n === 1 ? {} : { freqDays: n }), assignedTo: who ? [who] : [], lastCompleted: null, notes: null, source: 'library' };
    if (today && n > 1) c.dueOverride = addDays(today, k % Math.min(n, 7));      // spread the first round over up to a week
    made.push(c);
  }
  const order = list.map((t) => t.id);
  made.sort((a, b) => order.indexOf(a.libraryId) - order.indexOf(b.libraryId));
  const groups = ROOMS.filter((r) => made.some((c) => c.room === r.label)).map((r) => ({ room: r.id, label: r.label, icon: r.icon, chores: made.filter((c) => c.room === r.label) }));
  return { chores: made, groups, count: made.length, minutes: Math.round(made.reduce((s, c) => s + c.estimatedMinutes * 7 / (c.freqType === 'daily' ? 1 : c.freqDays), 0)), perPerson: Object.fromEntries(people.map((p) => [p, Math.round(load[p])])) };
}
