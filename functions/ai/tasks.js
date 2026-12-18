'use strict';
// The fixed task list (docs/architecture/10-ai.md 10.2). There is no "send any prompt": a task name selects a bundle, a model tier,
// an input schema, a tool-shaped answer schema and short instructions. Input unknown fields are dropped. All sample ids/values here are invented.
const S = (maxLength = 80, extra = {}) => ({ type: 'string', maxLength, ...extra });
const N = (minimum, maximum, extra = {}) => ({ type: 'number', minimum, maximum, ...extra });
const I = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
const A = (items, maxItems = 20) => ({ type: 'array', items, maxItems });
const O = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const DAY = { type: 'string', enum: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'] };
const HM = S(5, { pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const MACROS = { kcal: N(0, 5000), proteinG: N(0, 500), carbG: N(0, 800), fatG: N(0, 400) };
const IMAGE = O({ mediaType: { type: 'string', enum: ['image/jpeg', 'image/png', 'image/webp'] }, data: S(2200000, { pattern: '^[A-Za-z0-9+/=]+$' }) });
const FOOD = O({ name: S(80), ...MACROS }, ['name', 'kcal']);

const TASKS = {
  'schedule.parseRepeat': { bundle: 'd', model: 'haiku', maxOut: 400, units: 1,
    instruction: 'Turn a repeat phrase (for example "every other Tuesday") into at most 3 structured repeat rules. Use only the allowed fields. If the phrase is not a repeat, return an empty list.',
    input: O({ text: S(200), today: S(10, { pattern: '^\\d{4}-\\d{2}-\\d{2}$' }) }, ['text']),
    output: O({ rules: A(O({ freq: { type: 'string', enum: ['daily', 'weekly', 'monthly', 'yearly'] }, interval: I(1, 52), byDay: A(DAY, 7), dayOfMonth: I(1, 31), until: S(10) }, ['freq', 'interval']), 3) }) },
  'schedule.planWeek': { bundle: 'd', model: 'sonnet', maxOut: 1500, units: 1,
    instruction: 'Plan one week of time blocks around the fixed events and work hours given. Respect wake and sleep times. Never overlap blocks. Give at most 5 short reasons.',
    input: O({ wake: HM, sleep: HM, work: A(O({ day: DAY, start: HM, end: HM }), 7), events: A(O({ day: DAY, start: HM, end: HM, title: S(60) }), 30), habits: A(O({ title: S(60), minutes: I(5, 240), perWeek: I(1, 7) }), 12), goals: A(S(80), 5) }, ['wake', 'sleep']),
    output: O({ blocks: A(O({ day: DAY, start: HM, end: HM, title: S(60), category: S(30) }), 60), reasons: A(S(160), 5) }) },
  'schedule.reschedule': { bundle: 'd', model: 'haiku', maxOut: 600, units: 1,
    instruction: 'Place each missed item into one of the free slots that is long enough. Keep the same item ids. Do not invent items.',
    input: O({ missed: A(O({ id: S(40), title: S(60), minutes: I(5, 480) }), 20), freeSlots: A(O({ day: DAY, start: HM, end: HM }), 40) }),
    output: O({ moves: A(O({ id: S(40), day: DAY, start: HM, end: HM }), 20) }) },
  'diet.mealPlan': { bundle: 'b', model: 'sonnet', maxOut: 1500, units: 1,
    instruction: 'Build a meal plan for the number of days asked that meets the targets using the recipes given where possible. Per-day energy must not fall below the safety floor stated in the rules. Estimates only.',
    input: O({ targets: O(MACROS, ['kcal']), days: I(1, 7), recipes: A(O({ id: S(40), name: S(80), ...MACROS }, ['id', 'name', 'kcal']), 40), pantry: A(S(40), 40), diet: S(30), budgetPerDay: N(0, 1000) }, ['targets', 'days']),
    output: O({ days: A(O({ day: I(1, 7), meals: A(O({ slot: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] }, recipeId: S(40), name: S(80), ...MACROS }, ['slot', 'name', 'kcal']), 8) }), 7), notes: S(300) }) },
  'diet.swap': { bundle: 'b', model: 'haiku', maxOut: 500, units: 1,
    instruction: 'Suggest up to 5 swaps for the food that keep similar energy and macros. Give a one-sentence reason each.',
    input: O({ food: FOOD, goal: S(60) }, ['food']),
    output: O({ options: A(O({ name: S(80), ...MACROS, why: S(120) }, ['name', 'kcal', 'why']), 5) }) },
  'diet.readLabel': { bundle: 'b', model: 'haiku', maxOut: 500, units: 3, vision: true,
    instruction: 'Read the nutrition facts panel in the image. Return per-serving values exactly as printed. If the image is not a nutrition label, set confidence to 0.',
    input: O({ image: IMAGE }), output: O({ name: S(80), servingG: N(0, 2000), ...MACROS, fiberG: N(0, 200), sugarG: N(0, 500), sodiumMg: N(0, 20000), confidence: N(0, 1) }, ['kcal', 'confidence']) },
  'diet.estimateFood': { bundle: 'b', model: 'haiku', maxOut: 400, units: 1,
    instruction: 'Estimate the nutrition of the named dish for one typical serving. This is an estimate and must be labelled as one (isEstimate true).',
    input: O({ description: S(160), portion: S(60) }, ['description']),
    output: O({ name: S(80), servingDescription: S(80), ...MACROS, isEstimate: { type: 'boolean' }, confidence: N(0, 1) }, ['name', 'kcal', 'isEstimate', 'confidence']) },
  'training.programme': { bundle: 'b', model: 'sonnet', maxOut: 1500, units: 1,
    instruction: 'Design a weekly programme for the experience, days and equipment given. At most 10 exercises per day and 6 sets per exercise. No medical claims.',
    input: O({ experience: { type: 'string', enum: ['new', 'some', 'experienced'] }, daysPerWeek: I(1, 7), equipment: A(S(30), 12), goal: { type: 'string', enum: ['strength', 'muscle', 'fitness', 'fat-loss'] } }, ['experience', 'daysPerWeek']),
    output: O({ days: A(O({ name: S(40), exercises: A(O({ name: S(60), sets: I(1, 8), reps: I(1, 30), restSec: I(0, 600) }), 12) }), 7), notes: S(300) }) },
  'training.progression': { bundle: 'b', model: 'haiku', maxOut: 600, units: 1,
    instruction: 'From the recent sessions, propose the next load and reps per exercise. Never raise load by more than 10 percent or reps by more than 2. Suggest a deload only after repeated stalls.',
    input: O({ history: A(O({ exercise: S(60), sets: A(O({ reps: I(0, 100), kg: N(0, 600) }), 12) }), 40) }),
    output: O({ changes: A(O({ exercise: S(60), nextKg: N(0, 600), nextReps: I(1, 100), reason: S(120) }), 20), deload: { type: 'boolean' } }) },
  'training.swapDay': { bundle: 'b', model: 'haiku', maxOut: 500, units: 1,
    instruction: 'Rebalance the week after a missed day: return each training day with its name. Keep rest days.',
    input: O({ week: A(O({ day: DAY, name: S(40) }), 7), missedDay: DAY }, ['week']), output: O({ week: A(O({ day: DAY, name: S(40) }), 7) }) },
  'command.interpret': { bundle: 'any', model: 'haiku', maxOut: 300, units: 1,
    instruction: 'Pick exactly one command id from the list that matches the sentence, with its arguments as strings. If none fits, return null as the command.',
    input: O({ text: S(200), commands: A(O({ id: S(40), args: A(S(30), 6) }), 60) }),
    output: { type: 'object', required: ['command'], additionalProperties: false, properties: { command: { type: ['string', 'null'], maxLength: 40 }, args: { type: 'object', maxProperties: 6, additionalProperties: { type: 'string', maxLength: 60 } } } } },   // closed: at most 6 short strings (review L5)
  'onboarding.starter': { bundle: 'any', model: 'sonnet', maxOut: 1500, units: 1,
    instruction: 'From the short answers given, propose one coherent starting set: a daily schedule outline, a diet energy target range, and a training days-per-week. Explain in two sentences.',
    input: O({ wake: HM, sleep: HM, goal: S(60), daysPerWeek: I(0, 7), ageBand: { type: 'string', enum: ['18-29', '30-44', '45-59', '60+'] }, workHours: S(30) }, ['wake', 'sleep']),
    output: O({ schedule: A(O({ start: HM, end: HM, title: S(60) }), 20), kcalRange: O({ low: N(1200, 5000), high: N(1200, 6000) }), trainingDays: I(0, 7), explain: S(400) }, ['schedule', 'trainingDays', 'explain']) },
  'receipt.read': { bundle: 'h', model: 'haiku', maxOut: 800, units: 3, vision: true,
    instruction: 'Read the receipt in the image: merchant, date, currency and the line items with prices as printed, and the total. If it is not a receipt, set isReceipt false.',
    input: O({ image: IMAGE }), output: O({ isReceipt: { type: 'boolean' }, merchant: S(80), date: S(10), currency: S(3), total: N(0, 1000000), lines: A(O({ name: S(80), qty: N(0, 1000), price: N(0, 1000000) }, ['name', 'price']), 60) }, ['isReceipt']) },
};
Object.assign(TASKS, require('./tasks-more')({ S, N, I, A, O, HM, IMAGE }));
for (const [name, t] of Object.entries(TASKS)) { t.name = name; t.tool = { name: 'answer', description: `Return the answer for ${name}.`, input_schema: t.output }; }
const get = (name) => (Object.prototype.hasOwnProperty.call(TASKS, name) ? TASKS[name] : null);
module.exports = { TASKS, get };
