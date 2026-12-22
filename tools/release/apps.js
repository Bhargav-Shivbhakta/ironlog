'use strict';
// Per-app migration registry (tools/release/migrate-app.js). For each app: the OLD documents it reads (relative to the old account's
// users/{uid}/), the NEW paths it may write (nothing else is ever written), the converter, the before/after checks and what is NOT
// copied yet (shown in every dry run; a run with gaps needs --accept-gaps). Converters: src/migration/ (DATA-MODEL 4.2).
const { convertSchedule, scheduleOldCounts } = require('../../src/migration/convert-schedule');
const RC = require('../../src/migration/release-convert');
const HUB = require('../../src/migration/convert-today');
const esm = (p) => import(require('url').pathToFileURL(require('path').join(__dirname, '..', '..', p)).href);
const PLANS = require('../../src/migration/convert-plans');
const V = require('./app-view');
const { runChecks } = require('../../src/migration/checks');
const { convertBudget, budgetOld, budgetNew, LISTS: BUDGET_LISTS } = require('../../src/migration/convert-budget');
const G = require('../../src/migration/convert-grocery');
const PL = require('../../src/migration/convert-pledge');
const SK = require('../../src/migration/convert-skin');
const CK = require('../../src/migration/convert-clock');
const NT = require('../../src/migration/convert-notes');
const { payload } = require('../../src/migration/util');

const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1);
// a profile folder name as the old app wrote it: Training lower case, the others with a capital (DATA-MODEL 1.1); both are tried
const variants = (n) => [...new Set([cap(n), n, n.toLowerCase()])];
const GENERIC = ['Records missing owner or stamps', 'Personal records whose owner is not the space owner', 'Household records whose owner is not null or a household person', 'Records without migratedFrom'];
const pick = (names) => (old, out, cfg, reported) => runChecks({ docs: old }, { docs: out }, { ...cfg, people: null }, reported).rows.filter((r) => names.includes(r.name) || GENERIC.includes(r.name));
const kindsIn = (out, re) => Object.keys(out).filter((p) => re.test(p));

const APPS = {
  training: {
    door: 'training', ready: 'partial', load: RC.loadTraining,
    gaps: ['History trash (profiles/{p}/trash): archive only, by design (DATA-MODEL 4.2)'],
    read: (names) => [{ doc: PLANS.PLAN_DOC }, ...names.flatMap((n) => [{ doc: `profiles/${n.toLowerCase()}` }, ...['workoutLogs', 'cardioLogs', 'dailyLogs', 'meta'].map((c) => ({ col: `profiles/${n.toLowerCase()}/${c}` }))])],
    writes: /^users\/[^/]+\/(workouts|cardio|checkins|body|trainingPlan)\/[^/]+$/,
    convert: (old, ctx, s, M) => { RC.convertTrainingApp(old, ctx, s, M); PLANS.convertTrainingPlan(old, ctx, s); }, view: V.training,
    checks: pick(['Workouts', 'Workout sets', 'Cardio sessions', 'Check-ins']),
  },
  water: {
    door: 'water', ready: 'partial',
    gaps: ['Water: days are read the old Hub\'s way (a day with only the plain `log`, or whose drinks disagree with it, is rebuilt from `log`, reported); the Hub<->Training copy marks (`sync`) are not needed'],
    read: (names) => names.flatMap((n) => [...variants(n).map((v) => ({ doc: `hub-profiles/${v}/data/water` })), { col: `profiles/${n.toLowerCase()}/dailyLogs` }]),
    writes: /^users\/[^/]+\/(water|waterPlan)\/[^/]+$/,
    load: async () => ({ water: await RC.loadWater() }),
    convert: (old, ctx, s, W) => RC.convertWater(old, ctx, s, W.water), view: V.water,
    checks: pick([]),
  },
  today: {
    door: 'today', ready: 'partial',
    gaps: ['Water: days are read the old Hub\'s way (a day with only the plain `log`, or whose drinks disagree with it, is rebuilt from `log`, reported); the Hub<->Training copy marks (`sync`) are not needed', 'Hub photo widget pictures, insight settings and link rules -> photos/automations: no converter yet',
      'Clock and Calendar have their own copiers (`clock`, `calendar`): run them too'],
    read: (names) => [...names.flatMap((n) => [...variants(n).map((v) => ({ doc: `hub-profiles/${v}/data/water` })), { col: `profiles/${n.toLowerCase()}/dailyLogs` }]), ...HUB.oldDocs(names)],
    writes: /^(users\/[^/]+\/(water|waterPlan|layouts)\/[^/]+|users\/[^/]+\/settings\/(look|look-photo|look-icons|look-apps|look-banner|insights|weather)|users\/[^/]+\/photos\/[^/]+|users\/[^/]+\/automations\/rules|households\/[^/]+\/settings\/colour-[^/]+)$/,
    load: async () => ({ water: await RC.loadWater(), look: await esm('features/today/settings-look.js'), kinds: Object.keys((await esm('features/today/catalog.js')).KINDS) }),
    convert: (old, ctx, s, W) => { RC.convertWater(old, ctx, s, W.water); HUB.convertToday(old, ctx, s, W); }, view: V.water,
    checks: pick([]),
  },
  diet: {
    door: 'diet', ready: 'partial',
    gaps: ['Diet pantry, purchases, progress, UI keys: archive only, by design (DATA-MODEL 4.2)', 'Diet AI key (apps/nourish-diet-v2/data/aiKey) -> private/aiKey: not copied (re-enter it in the new app; K-4)',
      'Meal links to Schedule blocks (scheduleBlocks -> blockIds): copied as they are, not re-linked',
      'Old per-phase recipe menus of the private plan (plan menus / recipeFor): not copied; the new Diet\'s programme phases carry daily numbers only (goals/menus)',
      'Private weight goal: start weight and band not copied (the new Diet takes them from its own setup); target and dates go on goals/targets'],
    read: (names) => [{ doc: 'apps/nourish-diet-v2/data/state' }, { doc: PLANS.PLAN_DOC }, { doc: PLANS.PERSONAL_DOC }, ...names.map((n) => ({ doc: `profiles/${n.toLowerCase()}/meta/dietTargetsOverride` }))],
    writes: /^(users\/[^/]+\/(recipes|meals|diary|goals)|households\/[^/]+\/(foods|recipes))\/[^/]+$/,
    convert: (old, ctx, s) => RC.convertDietApp(old, ctx, s), view: V.diet,
    checks: pick(['Diary entries', 'Calories, all diary entries (sum)', 'Foods', 'Recipes', 'Meals']),
  },
  chores: {
    door: 'chores', ready: 'partial',
    gaps: ['Chores linked from Schedule (schedule-profiles/{P}/data/choreLog and Schedule chores): not merged yet (DATA-MODEL 4.2); a chore\'s own `links`/`scheduleSync` are copied as they are', 'The old people list (apps/chores/data/people): not copied; people come from the household (members and people without a login, owner-setup --person), and names in chores and history are mapped to their ids (unknown names reported)'],
    read: (names) => [{ doc: 'apps/chores/data/chores' }, { doc: 'apps/chores/data/history' }, { doc: 'apps/chores/data/people' }],
    writes: /^households\/[^/]+\/(chores|choreLog)\/[^/]+$/,
    convert: (old, ctx, s) => RC.convertChoresApp(old, ctx, s), view: V.chores,
    checks: pick(['Chores', 'Chore completions']),
  },
  todo: {
    door: 'todo', ready: 'partial',
    gaps: ['To-Do templates (todo-profiles/{P}/data/templates) -> taskTemplates: no converter yet (lists ARE copied, before the tasks); sticky notes are copied by `notes`',
      'Task links to Schedule blocks (scheduleBlock(s) -> blockIds): copied as they are, not re-linked'],
    read: (names) => [...names.flatMap((n) => variants(n).flatMap((v) => [{ doc: `todo-profiles/${v}/data/lists` }, { doc: `todo-profiles/${v}/data/tasks` }])), { doc: 'todo-shared/tasks' }],
    writes: /^(users\/[^/]+|households\/[^/]+)\/(taskLists|tasks)\/[^/]+$/,
    convert: (old, ctx, s) => RC.convertTodoApp(old, ctx, s), view: V.todo, order: ['taskLists', 'tasks'],
    checks: pick(['Tasks (personal + shared)', 'Tasks done / open (done count)', 'Shared tasks are household records with owner null']),
  },
  schedule: {
    door: 'schedule', ready: 'partial', needsBlocks: true,
    gaps: ['Schedule categories (schedule-profiles/{P}/data/categories) -> scheduleCategories/main: no converter yet (the new app starts with its own categories)',
      'Alternating-week Saturday (the old app swapped it in code): not copied; set it again in the routine editor (variants)',
      'Ticks whose block position is past the end of the current template: reported, not copied (DATA-MODEL 4.4)'],
    read: (names) => names.flatMap((n) => variants(n).flatMap((v) => ['dayTemplates', 'templateLog', 'events', 'autoConfig'].map((k) => ({ doc: `schedule-profiles/${v}/data/${k}` })))).concat(HUB.linkDocs(names)),
    writes: /^(users\/[^/]+\/(routines|blockDone|events|settings)|households\/[^/]+\/events)\/[^/]+$/,
    settingsIds: ['schedule'],
    convert: (old, ctx, s, B) => { convertSchedule(old, ctx, s, B); HUB.linkSchedule(old, ctx, s); }, view: V.schedule,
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
    settingsIds: ['budget'], view: V.budget,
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
  pledge: {
    door: 'pledge', ready: 'partial', load: PL.loadPledge,
    gaps: ['Prize photos stay inside the pledge as the old app kept them (a data URL); the new app moves one to private storage when you next change it',
      'Pledges without a title or a start date, or whose owner name is not one of --people: reported, not copied (the engine\'s own rule); titles over 120 and reasons over 300 characters are cut (reported)',
      'Pledge `meta` (cached weigh-in figures, worked out again by the app) and the old change counter `u`: not copied'],
    read: () => [{ doc: PL.STATE }],
    writes: /^users\/[^/]+\/pledges\/[^/]+$/,
    convert: (old, ctx, s, P) => PL.convertPledge(old, ctx, s, P), view: V.pledge,
    checks: (old, out, cfg, reported, ctx) => {
      const o = PL.pledgeOld(old, ctx), n = PL.pledgeNew(out), who = [...new Set([...Object.keys(o), ...Object.keys(n)])], f = ['live', 'deleted', 'days', 'claimed', 'photos'];
      const tot = (m, k) => Object.values(m).reduce((a, x) => a + x[k], 0), each = who.every((u) => f.every((k) => ((o[u] || {})[k] || 0) === ((n[u] || {})[k] || 0)));
      return [
        { name: 'Pledges (live)', old: tot(o, 'live'), new: tot(n, 'live') }, { name: 'Pledges (deleted in the old app, copied as deleted)', old: tot(o, 'deleted'), new: tot(n, 'deleted') },
        { name: 'Ticked or missed days (log entries)', old: tot(o, 'days'), new: tot(n, 'days') }, { name: 'Prizes claimed', old: tot(o, 'claimed'), new: tot(n, 'claimed') },
        { name: 'Prize photos', old: tot(o, 'photos'), new: tot(n, 'photos') },
        { name: 'The same per person', old: 'match', new: each ? 'match' : 'differ', pass: each },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
  skin: {
    door: 'skin', ready: 'partial', load: SK.loadSkin,
    gaps: ['Skin ticks (stepLog) name steps by position in the old fixed plan: not carried over (the new engine\'s own rule, engines/skin/backup.js)',
      'Block links, usage ledger and shopping log: no place in the new app, kept in the old app (month reviews, milestones and the programme with its start ARE copied)',
      'Products with no capacity are skipped and stock above capacity is cut to capacity (the engine\'s own rules; both reported)',
      'Photos: the old app kept only the DATES of photo check-ins (no images, no vault): nothing to copy; skinPhotos and skinVault are never written'],
    read: (names) => names.flatMap((n) => variants(n).flatMap((v) => SK.KEYS.map((k) => ({ doc: `skin-profiles/${v}/data/${k}` })))).concat(HUB.linkDocs(names)),
    writes: /^users\/[^/]+\/(skinProducts|skinCheckins|skinTracking|skinReviews)\/[^/]+$|^users\/[^/]+\/skinPlan\/(plan|settings)$/,
    convert: (old, ctx, s, B) => { SK.convertSkin(old, ctx, s, B); PLANS.convertSkinPlan(old, ctx, s, ctx.skinPlanFile); HUB.linkSkin(old, ctx, s); }, view: V.skin,
    checks: (old, out, cfg, reported, ctx) => {
      const o = SK.skinOld(old, ctx), n = SK.skinNew(out), who = [...new Set([...Object.keys(o), ...Object.keys(n)])], f = ['products', 'remaining', 'refills', 'checkins', 'values', 'tracking', 'weeks', 'months'];
      const tot = (m, k) => Object.values(m).reduce((a, x) => a + x[k], 0), each = who.every((u) => f.every((k) => ((o[u] || {})[k] || 0) === ((n[u] || {})[k] || 0)));
      return [
        { name: 'Skin products (stock)', old: tot(o, 'products'), new: tot(n, 'products') }, { name: 'Skin product refills (total)', old: tot(o, 'refills'), new: tot(n, 'refills') },
        { name: 'Skin check-ins (one per day and kind)', old: tot(o, 'checkins'), new: tot(n, 'checkins') }, { name: 'Skin nightly tracking days', old: tot(o, 'tracking'), new: tot(n, 'tracking') },
        { name: 'Skin weekly reviews', old: tot(o, 'weeks'), new: tot(n, 'weeks') }, { name: 'Skin month reviews', old: tot(o, 'months'), new: tot(n, 'months') },
        { name: 'Stock left and check-in values per person (not printed)', old: 'hidden', new: f.every((k) => k !== 'remaining' && k !== 'values' || who.every((u) => ((o[u] || {})[k] || 0) === ((n[u] || {})[k] || 0))) ? 'match' : 'differ', pass: undefined },
        { name: 'The same per person', old: 'match', new: each ? 'match' : 'differ', pass: each },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new || (r.old === 'hidden' && r.new === 'match') }));
    },
  },
  notes: {
    door: 'today', ready: 'partial', load: NT.loadNotes,
    gaps: ['Notes: a list\'s change history ("who changed what") is not copied (the new app keeps 30 days of its own)',
      'A list or note of a person not in --people, and lists the old app had already purged: reported, not copied',
      'Old note colours keep their nearest of the new colours (yellow stays yellow)'],
    read: (names) => [{ doc: NT.LISTS }, ...HUB.linkDocs(names), ...names.flatMap((n) => variants(n).map((v) => ({ doc: `todo-profiles/${v}/data/stickyNotes` })))],
    writes: /^(users\/[^/]+|households\/[^/]+)\/(lists|listItems)\/[^/]+$/,
    convert: (old, ctx, s, E) => { NT.convertNotes(old, ctx, s, E); HUB.linkNotes(old, ctx, s); }, view: V.notes, order: ['lists', 'listItems'],
    checks: (old, out, cfg, reported, ctx) => {
      const o = NT.notesOld(old, ctx), n = NT.notesNew(out);
      return [
        ...[['Notes', 'notes'], ['Notes in the Bin', 'notesDeleted'], ['Lists', 'lists'], ['Lists in the Bin', 'listsDeleted'], ['List items', 'items'], ['Ticked items', 'ticked']].map(([name, k]) => ({ name, old: o[k], new: n[k] })),
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
  clock: {
    door: 'clock', ready: 'partial', load: CK.loadClock,
    gaps: ['Clock: a focus session running at copy time (kept on that device only) and the Hub\'s ring markers are not copied; a running timer keeps its end time and a running stopwatch its start (timers.js / stopwatch.js fromLive); a timer left running in the old Clock that has already ended rings once when the new Clock first opens (the old page marked it done without a sound)',
      'Alarms the new engine cannot read (no valid time) and world cities with an unknown time zone: reported, not copied',
      'Focus presets and alarm day presets are buttons in the old page, not data: the new Clock has its own'],
    read: (names) => names.flatMap((n) => variants(n).flatMap((v) => CK.CLOCK_KEYS.map((k) => ({ doc: `clock-profiles/${v}/data/${k}` })))),
    writes: /^users\/[^/]+\/(alarms|focusSessions|settings)\/[^/]+$/,
    settingsIds: ['clock'],
    convert: (old, ctx, s, M) => CK.convertClock(old, ctx, s, M), view: V.clock,
    checks: (old, out, cfg, reported, ctx) => {
      const L = (re) => Object.keys(old).filter((p) => re.test(p)).reduce((a, p) => { const v = payload(old[p]); return a + (Array.isArray(v) ? v.length : 0); }, 0);
      const N = (re) => kindsIn(out, re).length, S = (k) => kindsIn(out, /\/settings\/clock$/).reduce((a, p) => a + ((out[p][k] || []).length), 0), R = (k) => (reported[k] || 0);
      return [
        { name: 'Alarms (reminders)', old: L(/^clock-profiles\/[^/]+\/data\/alarms$/) - R('alarmUnusable'), new: N(/\/alarms\//) },
        { name: 'Focus sessions', old: L(/^clock-profiles\/[^/]+\/data\/focusSessions$/) - R('focusSessionUnusable'), new: N(/\/focusSessions\//) },
        { name: 'Timers', old: L(/^clock-profiles\/[^/]+\/data\/timers$/), new: S('timers') },
        { name: 'World cities', old: L(/^clock-profiles\/[^/]+\/data\/worldCities$/) - R('worldCityUnknownZone'), new: S('worldCities') },
        { name: 'History entries (at most 200 each)', old: Object.keys(old).filter((p) => /^clock-profiles\/[^/]+\/data\/history$/.test(p)).reduce((a, p) => a + Math.min(200, (payload(old[p]) || []).length), 0), new: S('history') },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
  calendar: {
    door: 'today', ready: 'partial', load: CK.loadCalendar,
    gaps: ['Calendar meetings are Schedule events: copied by `schedule` (run it too), not here',
      'Yearly days the new engine cannot read (no name, or an impossible date): reported, not copied',
      'Calendar\'s event categories are Schedule categories (schedule-profiles/{P}/data/categories): see the `schedule` gaps'],
    read: () => ['reminders', 'reminderCategories', 'birthdays'].map((k) => ({ doc: CK.CAL + k })),
    writes: /^households\/[^/]+\/(occasions|occasionCategories)\/[^/]+$/,
    convert: (old, ctx, s, M) => CK.convertCalendar(old, ctx, s, M), view: V.calendar,
    checks: (old, out, cfg, reported) => {
      const rem = old[CK.CAL + 'reminders'], src = rem || old[CK.CAL + 'reminderCategories'] ? payload(rem) : payload(old[CK.CAL + 'birthdays']);
      return [
        { name: 'Birthdays and yearly days', old: (Array.isArray(src) ? src.length : 0) - (reported.occasionUnusable || 0), new: kindsIn(out, /\/occasions\//).length },
        { name: 'Kinds of yearly day', old: kindsIn(out, /\/occasionCategories\//).length, new: kindsIn(out, /\/occasionCategories\//).filter((p) => out[p].name).length },
        ...pick([])(old, out, cfg, reported),
      ].map((r) => ({ ...r, pass: r.pass !== undefined ? r.pass : r.old === r.new }));
    },
  },
};
const NOT_READY = {
};
// paths that are never written, whatever an app entry says (functions-only, share settings, the old tree)
const NEVER = /^(users\/[^/]+)$|^users\/[^/]+\/(shares|changes|inbox|grants|circleRefs|account|busySlots|bankFeed|healthInbox|pushSubscriptions|private|apps|profiles|[a-z]+-profiles|todo-shared|budget-shared)\/|^households\/[^/]+$|^households\/[^/]+\/(members|people)\//;
module.exports = { APPS, NOT_READY, NEVER, variants };
