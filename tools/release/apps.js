'use strict';
// Per-app migration registry (tools/release/migrate-app.js). For each app: the OLD documents it reads (relative to the old account's
// users/{uid}/), the NEW paths it may write (nothing else is ever written), the converter, the before/after checks and what is NOT
// copied yet (shown in every dry run; a run with gaps needs --accept-gaps). Converters: src/migration/ (DATA-MODEL 4.2).
const { convertTraining } = require('../../src/migration/convert-training');
const { convertDiet } = require('../../src/migration/convert-diet');
const { convertChores, convertTasks } = require('../../src/migration/convert-home');
const { convertSchedule, scheduleOldCounts } = require('../../src/migration/convert-schedule');
const { runChecks } = require('../../src/migration/checks');
const { convertBudget, budgetOld, budgetNew, LISTS: BUDGET_LISTS } = require('../../src/migration/convert-budget');
const G = require('../../src/migration/convert-grocery');

const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1);
// a profile folder name as the old app wrote it: Training lower case, the others with a capital (DATA-MODEL 1.1); both are tried
const variants = (n) => [...new Set([cap(n), n, n.toLowerCase()])];
const GENERIC = ['Records missing owner or stamps', 'Personal records whose owner is not the space owner', 'Household records whose owner is not null or a household person', 'Records without migratedFrom'];
const pick = (names) => (old, out, cfg, reported) => runChecks({ docs: old }, { docs: out }, { ...cfg, people: null }, reported).rows.filter((r) => names.includes(r.name) || GENERIC.includes(r.name));
const kindsIn = (out, re) => Object.keys(out).filter((p) => re.test(p));

const APPS = {
  training: {
    door: 'training', ready: 'partial',
    gaps: ['Training plan and settings (profiles/{p}/meta/*: custom exercises, overrides, warm-ups, removals, units, order) -> trainingPlan/main: no converter yet',
      'History trash (profiles/{p}/trash): archive only, by design (DATA-MODEL 4.2)'],
    read: (names) => names.flatMap((n) => [{ doc: `profiles/${n.toLowerCase()}` }, ...['workoutLogs', 'cardioLogs', 'dailyLogs'].map((c) => ({ col: `profiles/${n.toLowerCase()}/${c}` }))]),
    writes: /^users\/[^/]+\/(workouts|cardio|checkins|body)\/[^/]+$/,
    convert: (old, ctx, s) => convertTraining(old, ctx, s),
    checks: pick(['Workouts', 'Workout sets', 'Cardio sessions', 'Check-ins']),
  },
  today: {
    door: 'today', ready: 'partial',
    gaps: ['Hub layouts, appearance, photos, theme, insight settings, link rules -> settings/layouts/photos/automations: no converter yet',
      'Calendar occasions (apps/calendar/data/reminders) -> occasions: no converter yet', 'Clock alarms and focus sessions: no converter yet'],
    read: (names) => names.flatMap((n) => [...variants(n).map((v) => ({ doc: `hub-profiles/${v}/data/water` })), { col: `profiles/${n.toLowerCase()}/dailyLogs` }]),
    writes: /^users\/[^/]+\/(water|waterPlan)\/[^/]+$/,
    convert: (old, ctx, s) => convertTraining(old, ctx, s),          // writes Training kinds too; only water and waterPlan pass `writes`
    checks: pick(['Water days (Hub days + Training-only days)']),
  },
  diet: {
    door: 'diet', ready: 'partial',
    gaps: ['Diet pantry, purchases, progress, UI keys: archive only, by design (DATA-MODEL 4.2)', 'Diet AI key (apps/nourish-diet-v2/data/aiKey) -> private/aiKey: not copied (re-enter it in the new app; K-4)',
      'Meal links to Schedule blocks (scheduleBlocks -> blockIds): copied as they are, not re-linked'],
    read: (names) => [{ doc: 'apps/nourish-diet-v2/data/state' }, ...names.map((n) => ({ doc: `profiles/${n.toLowerCase()}/meta/dietTargetsOverride` }))],
    writes: /^(users\/[^/]+\/(recipes|meals|diary|goals)|households\/[^/]+\/(foods|recipes))\/[^/]+$/,
    convert: (old, ctx, s) => convertDiet(old, ctx, s),
    checks: pick(['Diary entries', 'Calories, all diary entries (sum)', 'Foods', 'Recipes', 'Meals']),
  },
  chores: {
    door: 'chores', ready: 'partial',
    gaps: ['Chores linked from Schedule (schedule-profiles/{P}/data/choreLog and Schedule chores): not merged yet (DATA-MODEL 4.2)'],
    read: (names) => [{ doc: 'apps/chores/data/chores' }, { doc: 'apps/chores/data/history' }, { doc: 'apps/chores/data/people' }],
    writes: /^households\/[^/]+\/(chores|choreLog)\/[^/]+$/,
    convert: (old, ctx, s) => convertChores(old, ctx, s),
    checks: pick(['Chores', 'Chore completions']),
  },
  todo: {
    door: 'todo', ready: 'partial',
    gaps: ['To-Do lists, templates and sticky notes (todo-profiles/{P}/data/lists, templates, stickyNotes) -> taskLists, taskTemplates, notes: no converter yet',
      'Task links to Schedule blocks (scheduleBlock(s) -> blockIds): copied as they are, not re-linked'],
    read: (names) => [...names.flatMap((n) => variants(n).map((v) => ({ doc: `todo-profiles/${v}/data/tasks` }))), { doc: 'todo-shared/tasks' }],
    writes: /^(users\/[^/]+|households\/[^/]+)\/tasks\/[^/]+$/,
    convert: (old, ctx, s) => convertTasks(old, ctx, s),
    checks: pick(['Tasks (personal + shared)', 'Tasks done / open (done count)', 'Shared tasks are household records with owner null']),
  },
  schedule: {
    door: 'schedule', ready: 'partial', needsBlocks: true,
    gaps: ['Schedule categories (schedule-profiles/{P}/data/categories) -> scheduleCategories/main: no converter yet (the new app starts with its own categories)',
      'Alternating-week Saturday (the old app swapped it in code): not copied; set it again in the routine editor (variants)',
      'Ticks whose block position is past the end of the current template: reported, not copied (DATA-MODEL 4.4)'],
    read: (names) => names.flatMap((n) => variants(n).flatMap((v) => ['dayTemplates', 'templateLog', 'events', 'autoConfig'].map((k) => ({ doc: `schedule-profiles/${v}/data/${k}` })))),
    writes: /^(users\/[^/]+\/(routines|blockDone|events|settings)|households\/[^/]+\/events)\/[^/]+$/,
    settingsIds: ['schedule'],
    convert: (old, ctx, s, B) => convertSchedule(old, ctx, s, B),
    checks: (old, out, cfg, reported, ctx, B) => {
      const o = scheduleOldCounts(old, ctx, B), sumBlocks = kindsIn(out, /\/routines\//).reduce((n, p) => n + ((out[p].blocks || []).length), 0);
      return [
        { name: 'Routine blocks (all weekdays)', old: o.blocks, new: sumBlocks },
        { name: 'Block ticks (ticked keys = copied + reported past the day)', old: o.trueTicks, new: kindsIn(out, /\/blockDone\//).length + o.unmapped },
        { name: 'Events (unique ids, To-Do items excluded)', old: o.events, new: kindsIn(out, /\/events\//).length },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
  budget: {
    door: 'budget', ready: 'partial',
    gaps: ['Budget receipts: the old app had none (nothing to copy)', 'Shared expenses split between two people stay two-person records (owedAmount); the new app reads them as such'],
    read: (names) => [...names.flatMap((n) => variants(n).flatMap((v) => [...Object.keys(BUDGET_LISTS), 'prefs'].map((k) => ({ doc: `budget-profiles/${v}/data/${k}` })))),
      ...Object.keys(BUDGET_LISTS).map((k) => ({ doc: `budget-shared/${k}` }))],
    writes: /^(users\/[^/]+\/(transactions|budgetCategories|bills|recurring|debts|accounts|investments|incomeSources|taxReturns|settings)|households\/[^/]+\/(transactions|budgetCategories|bills|recurring|debts|accounts|investments|incomeSources|taxReturns))\/[^/]+$/,
    settingsIds: ['budget'],
    convert: (old, ctx, s) => convertBudget(old, ctx, s),
    // counts per list (printed, summed over people and spaces) + the same per person and space, and money totals (cents) per person,
    // space and month for transactions and per list for the rest: compared, NEVER printed (DATA-MODEL 4.3, P-9)
    checks: (old, out, cfg, reported, ctx) => {
      const o = budgetOld(old, ctx), n = budgetNew(out), kinds = [...new Set([...Object.keys(o.counts), ...Object.keys(n.counts)].map((k) => k.split('|')[0]))].sort();
      const sum = (m, kind) => Object.keys(m).filter((k) => k.split('|')[0] === kind).reduce((a, k) => a + m[k], 0);
      const same = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); return [...ks].every((k) => (a[k] || 0) === (b[k] || 0)); };
      return [
        ...kinds.map((k) => ({ name: 'Budget ' + k + ' records', old: sum(o.counts, k), new: sum(n.counts, k) })),
        { name: 'Budget records per person and space (every list)', old: 'match', new: same(o.counts, n.counts) ? 'match' : 'differ', pass: same(o.counts, n.counts) },
        { name: 'Money totals per person, space and month (cents, not printed)', old: 'hidden', new: same(o.money, n.money) ? 'match' : 'differ', pass: same(o.money, n.money) },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
  grocery: {
    door: 'grocery', ready: 'partial', load: G.loadGrocery,
    gaps: ['Grocery v1 documents (apps/grocery-v4/data/products, purchases, extras, tripHistory, priceLog): archive only, by design (DATA-MODEL 4.2); the app had already folded them into modernState',
      'Diet\'s own pantry counters (purchases, pantryUsage): Diet\'s to drop (DATA-MODEL 4.2)'],
    read: () => [{ doc: G.MODERN }, { doc: G.INVENTORY }],
    writes: /^households\/[^/]+\/(products|pantry|shopWeeks|shopLines|pantryMoves|settings)\/[^/]+$/,
    settingsIds: ['grocery'],
    convert: (old, ctx, s, E) => G.convertGrocery(old, ctx, s, E),
    checks: (old, out, cfg, reported) => {
      const o = G.groceryOld(old), n = G.groceryNew(out), same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);
      return [
        ...Object.keys(o.counts).map((k) => ({ name: 'Grocery ' + k + ' records', old: o.counts[k], new: n.counts[k] })),
        ...Object.keys(o.qty).map((k) => ({ name: 'Grocery quantity total: ' + k, old: o.qty[k], new: n.qty[k] })),
        { name: 'Grocery money totals (prices, line prices, weekly budget; cents, not printed)', old: 'hidden', new: same(o.money, n.money) ? 'match' : 'differ', pass: same(o.money, n.money) },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
};
const NOT_READY = {
  skin: 'Skin: no converter yet (stepLog by position -> skinDone needs the date-based plan)',
  pledge: 'Pledge: no converter yet (pledges + images to Storage)',
  calendar: 'Calendar is a route of the Today door; its events are copied by `schedule`; occasions have no converter yet',
  clock: 'Clock is a route of the Today door; alarms and focus sessions have no converter yet',
};
// paths that are never written, whatever an app entry says (functions-only, share settings, the old tree)
const NEVER = /^(users\/[^/]+)$|^users\/[^/]+\/(shares|changes|inbox|grants|circleRefs|account|busySlots|bankFeed|healthInbox|pushSubscriptions|private|apps|profiles|[a-z]+-profiles|todo-shared|budget-shared)\/|^households\/[^/]+$|^households\/[^/]+\/(members|people)\//;
module.exports = { APPS, NOT_READY, NEVER, variants };
