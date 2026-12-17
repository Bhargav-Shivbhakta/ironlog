// Tips and short courses in our own words (no outside text). DRAFT until reviewed. One idea each, everyday words, no claims about conditions.
export const TIPS = [
  { id: 'patch', title: 'Patch test a new product', body: 'Dab a little on your inner arm. Wait a day. Stop if it stings or turns red.', when: 'newProduct' },
  { id: 'one-new', title: 'Add one new thing at a time', body: 'Then you can tell which product did what. Wait two weeks before the next.', when: 'newProduct' },
  { id: 'spf', title: 'Sunscreen is the last step in the morning', body: 'Two finger lengths for face and neck. Put more on after two hours outdoors.', when: 'morning' },
  { id: 'wet', title: 'Moisturise on damp skin', body: 'Within a few minutes of washing, so it holds in water.', when: 'night' },
  { id: 'light', title: 'Same light, same place, every photo', body: 'Daylight by a window, no filter, the same distance each time.', when: 'photo' },
  { id: 'doctor', title: 'When to see a doctor', body: 'Anything painful, new, changing, bleeding or that does not heal.', when: 'always' },
];
export const COURSES = [
  { id: 'start', title: 'Your first week', days: [
    { t: 'Day 1: Keep it simple', b: 'Cleanse, moisturise, protect. Nothing else this week.' }, { t: 'Day 2: Patch test', b: 'Test anything new on your inner arm first.' },
    { t: 'Day 3: Photos', b: 'Take one set in daylight. You will compare it in a month.' }, { t: 'Day 4: Mornings', b: 'Sunscreen last, every day.' },
    { t: 'Day 5: Nights', b: 'Cleanse well, then moisturise on damp skin.' }, { t: 'Day 6: Notes', b: 'Tap how your skin feels each night. It takes a second.' }, { t: 'Day 7: Look back', b: 'Read your week. Change one thing, or nothing.' } ] },
];
export const tipsFor = (when) => TIPS.filter((t) => t.when === when || t.when === 'always');
