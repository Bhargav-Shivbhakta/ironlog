'use strict';
// Tasks added for the Diet, Schedule, To-Do, Notes and Skin apps (functions/README.md "Server contract added in integration round 3"; the client side of each is named in its header).
// Same rules as tasks.js: a task name picks a bundle, a model tier, an input schema and a tool-shaped answer. Sample ids and values are invented.
//   task.flag    the task is off unless config/flags.<flag> === true (Skin AI is its own switch)
//   task.images  how many photos the task takes (the payload cap scales with it); task.maxBytes the cap for a text-heavy task
//   task.finish  server-set fields added after the checks pass (the model never decides them)
const ALLERGENS = ['milk', 'eggs', 'fish', 'crustaceans', 'molluscs', 'treenuts', 'peanuts', 'wheat', 'soy', 'sesame', 'celery', 'mustard', 'lupin', 'sulphites'];   // the 14 declared names (engines/diet/allergen.js)
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

module.exports = ({ S, N, I, A, O, HM, IMAGE }) => {
  const DATE = S(10, { pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
  const MACROS = { kcal: N(0, 5000), proteinG: N(0, 500), carbG: N(0, 800), fatG: N(0, 400) };
  const ALG = { type: 'string', enum: ALLERGENS };
  const PHOTO = O({ role: { type: 'string', enum: ['before', 'after'] }, date: { type: ['string', 'null'], maxLength: 32, pattern: '^\\d{4}-\\d{2}-\\d{2}([T ][\\d:.]{4,12}Z?)?$' }, mediaType: IMAGE.properties.mediaType, data: IMAGE.properties.data }, ['role', 'mediaType', 'data']);
  return {
    // ---- Diet ------------------------------------------------------------------------------------------------------------------
    'diet.estimatePlate': { bundle: 'b', model: 'haiku', maxOut: 900, units: 3, vision: true,
      instruction: 'Look at the photo of a plate or meal. List each separate food you can see with an estimated weight in grams and estimated energy and macros for that portion. These are estimates only. For each food list in "allergens" the declared allergen names it very likely contains and in "mayContain" those it could contain (sauces, frying oil, shared surfaces). You can never confirm a food is free of an allergen: leave a list empty when you are unsure and never write that a food is "free of", "without" or "safe for" anything. If the photo is not food, set isFood false and return no items. Use only the allergen names allowed by the schema.',
      input: O({ image: IMAGE, hint: S(60) }, ['image']),
      output: O({ isFood: { type: 'boolean' }, items: A(O({ name: S(80), grams: N(1, 2000), ...MACROS, allergens: A(ALG, 14), mayContain: A(ALG, 14), confidence: N(0, 1) }, ['name', 'grams', 'kcal', 'allergens', 'mayContain', 'confidence']), 12), confidence: N(0, 1) }, ['isFood', 'items', 'confidence']),
      // A photo can never prove an allergen is absent: whatever the model said, the answer is marked an estimate with allergens NOT verified (the app shows "unknown", never "none").
      finish: (out) => ({ ...out, source: 'photo', isEstimate: true, allergensVerified: false, items: out.items.map((i) => ({ ...i, allergensVerified: false })) }) },

    // ---- Schedule --------------------------------------------------------------------------------------------------------------
    'schedule.readTimetable': { bundle: 'd', model: 'haiku', maxOut: 1500, units: 3, vision: true,
      instruction: 'Read the weekly timetable in the image (a school, work or class timetable). Return one block per slot with the weekday name, start and end as 24-hour HH:MM, and the activity text as printed. Put any line you cannot read into "unread". If the image is not a timetable, return no blocks and confidence 0.',
      input: O({ image: IMAGE }),
      output: O({ blocks: A(O({ day: { type: 'string', enum: WEEKDAYS }, start: HM, end: HM, activity: S(80) }), 80), unread: A(S(80), 20), confidence: N(0, 1) }, ['blocks', 'confidence']) },

    // ---- To-Do (client names adapters.ai.breakDown, adapters.ai.splitDump) ------------------------------------------------------
    'todo.breakDown': { bundle: 'd', model: 'haiku', maxOut: 500, units: 1,
      instruction: 'Break the task into at most 12 short, concrete steps in the order they would be done. Each step starts with a verb. Do not add steps that are not needed.',
      input: O({ title: S(200) }), output: O({ steps: A(S(120), 12) }) },
    'todo.splitDump': { bundle: 'd', model: 'haiku', maxOut: 1500, units: 1, maxBytes: 24 * 1024,
      instruction: 'Split the pasted text into separate tasks (at most 25). Give each a short title. Add "due" (YYYY-MM-DD) only when the text names a day, resolved from today\'s date; "time" (24-hour HH:MM) only when it names a time; "priority" 0 to 3 only when the text says it is urgent or important.',
      input: O({ text: S(4000), today: DATE }, ['text']),
      output: O({ tasks: A(O({ title: S(120), due: DATE, time: HM, priority: I(0, 3) }, ['title']), 25) }) },

    // ---- Notes (the schemas are the header of engines/notes/ai.js) --------------------------------------------------------------
    'notes.readImage': { bundle: 'h', model: 'haiku', maxOut: 2500, units: 3, vision: true,
      instruction: 'Read a photo of a handwritten or printed list or note. If it is a list, return its items in order (a sub-item names the index of its parent item in "parent"; a heading or shop section goes in "section"). If it is prose, return it as "text" with no items. Copy words as written. If the photo is neither a list nor a note, return kind "note", no items, empty text and confidence 0.',
      input: O({ image: IMAGE, hint: { type: 'string', enum: ['list', 'note', 'sticker'] } }, ['image']),
      output: O({ kind: { type: 'string', enum: ['list', 'note'] }, title: S(80), items: A(O({ t: S(120), parent: I(0, 199), section: S(40) }, ['t']), 200), text: S(20000), confidence: N(0, 1) }, ['kind', 'title', 'items', 'text', 'confidence']) },
    'notes.structure': { bundle: 'h', model: 'haiku', maxOut: 2000, units: 1, maxBytes: 70 * 1024,
      instruction: 'Turn the pasted text into a checklist: a short title, the items (at most 100, one thing each, with an optional shop or topic "section"), and up to 5 short lowercase tags. Keep the person\'s words; do not add items.',
      input: O({ text: S(8000) }), output: O({ title: S(80), items: A(O({ t: S(120), section: S(40) }, ['t']), 100), tags: A(S(30), 5) }, ['title', 'items', 'tags']) },
    'notes.sections': { bundle: 'h', model: 'haiku', maxOut: 1500, units: 1,
      instruction: 'Put each item under exactly one of the section names given, or "Other" when none fits. Copy each item text exactly as given. Do not invent sections.',
      input: O({ items: A(S(60), 60), sections: A(S(40), 30) }), output: O({ assign: A(O({ t: S(60), section: S(40) }), 60) }) },
    'notes.splitItems': { bundle: 'h', model: 'haiku', maxOut: 1500, units: 1, maxBytes: 24 * 1024,
      instruction: 'Split the text into separate list items (at most 100). If the text names the list it belongs to ("add milk and eggs to the shopping list"), return that name in "target". Do not add items that are not in the text.',
      input: O({ text: S(4000) }), output: O({ target: S(80), items: A(S(120), 100) }, ['items']) },
    'notes.tags': { bundle: 'h', model: 'haiku', maxOut: 200, units: 1,
      instruction: 'Suggest up to 5 short lowercase tags for the note. Prefer tags from the known list when they fit. Never use a person\'s name as a tag.',
      input: O({ title: S(80), text: S(2000), known: A(S(30), 30) }, ['text']), output: O({ tags: A(S(30), 5) }) },
    'notes.summarise': { bundle: 'h', model: 'haiku', maxOut: 800, units: 1, maxBytes: 70 * 1024,
      instruction: 'Summarise the note in at most two sentences, then list up to 8 short bullet points of the key facts, decisions or to-dos. Use only what the note says.',
      input: O({ text: S(20000) }), output: O({ summary: S(600), bullets: A(S(200), 8) }) },

    // ---- Skin (behind config/flags.skinAi; describe what changed, never diagnose) -----------------------------------------------
    'skin.readLabel': { bundle: 'b', model: 'haiku', maxOut: 1200, units: 3, vision: true, flag: 'skinAi',
      instruction: 'Read the product label in the image: the product name and the ingredient list in the order printed (INCI names), one per entry. If the image is not a product label, return no ingredients and confidence 0.',
      input: O({ image: IMAGE }), output: O({ name: S(80), ingredients: A(S(60), 100), confidence: N(0, 1) }, ['ingredients', 'confidence']) },
    'skin.compare': { bundle: 'b', model: 'sonnet', maxOut: 600, units: 6, vision: true, images: 2, flag: 'skinAi',
      instruction: 'Two photos of the same skin area are given, labelled before and after. Describe in at most 3 short plain sentences what looks different (for example colour evenness, visible dryness, shine, texture). Describe only what is visible. Never name a skin condition or disease, never say what caused a change, never advise a treatment or product, and never identify the person. If the photos do not show the same area or are too unclear to compare, say so in one sentence.',
      input: O({ images: { type: 'array', items: PHOTO, minItems: 2, maxItems: 2 }, consent: { type: 'boolean', enum: [true] }, area: S(30) }, ['images', 'consent']),
      output: O({ notes: A(S(240), 3) }) },
  };
};
module.exports.ALLERGENS = ALLERGENS;
