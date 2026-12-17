// Store -> engine inputs. `loadRecords` reads the kinds with the store (window of days for dated kinds); `buildData` is pure and makes
// every input the definitions use, so the app layer calls: loadRecords -> buildData -> engine.run -> rank. The engine itself never reads the store.
import { kindInfo } from '../../../data/kinds.js';
import { liftsOf, e1rmInput, muscleInput, legsInput, planInput, sleepInput, weighInsInput, sessionsInput, proteinInput, waterInput, energyInput, goalInput, dietDays, seriesDaily } from './body.js';
import { budgetInput, billsInput, monthInput, savingInput, eatingOutInput, eatingOutSeries, choresInput, slippingInput, choreWeekInput, choreEffortSeries, groceryInput, snackSeries, pledgeInput, pledgeSeries } from './home.js';
import { skinInput, skinFlareSeries, doneTasks, tomorrowInput, clockInput, focusItems, focusSeries, calWeekInput, notesInput } from './day.js';
import { addDays, by, sum, zeroFill } from './util.js';

export const READS = ['workouts', 'checkins', 'trainingPlan', 'diary', 'goals', 'water', 'transactions', 'budgetCategories', 'bills', 'incomeSources', 'accounts', 'chores', 'choreLog',
  'shopLines', 'products', 'pledges', 'skinCheckins', 'skinProducts', 'skinDone', 'tasks', 'routines', 'events', 'focusSessions', 'notes'];
const DATED = new Set(['workouts', 'checkins', 'diary', 'water', 'choreLog', 'skinCheckins', 'skinDone']);
// Kinds that grow for ever but have no `date` field are windowed on the field the adapters read (a 5-year user would otherwise read 30,000+ records on every run).
// Each entry returns a list of queries (merged by id): [[where...], ...]. Parity with the unbounded read is tested in test/windows.test.js.
const WINDOWED = {
  transactions: (from) => [[['date', '>=', addDays(from, -31)]]],                                  // monthInput reads the three whole months before this one
  shopLines: (from) => [[['boughtAt', '>=', from]]],                                               // only bought lines are read, by boughtAt
  focusSessions: (from) => [[['startedAt', '>=', from]]],
  tasks: (from) => [[['doneAt', '>=', from]], [['doneAt', '>=', Date.parse(from)]], [['done', '==', false]]],   // done in the window (ISO or ms), plus every open task
  events: (_from, today) => [[['start.date', '>=', today]]],                                        // tomorrow and the next 7 days
};

// owner: another person's uid reads their personal kinds (the store's permit decides); household kinds are always the household's
export async function loadRecords(store, today, { owner, days = 120, kinds = READS } = {}) {
  const from = addDays(today, -days), out = {};
  await Promise.all(kinds.map(async (kind) => {
    const info = kindInfo(kind), wheres = DATED.has(kind) ? [[['date', '>=', from]]] : WINDOWED[kind] ? WINDOWED[kind](from, today) : [[]], rows = [], tries = [];
    for (const where of wheres) {
      if (info.scope === 'U' || info.scope === 'UH') tries.push(() => store.query(kind, where, owner ? { owner } : {}));
      if (info.scope === 'H' || (info.scope === 'UH' && !owner)) tries.push(() => store.query(kind, where, { owner: null }));
    }
    for (const t of tries) { try { rows.push(...(await t())); } catch (e) { if (!['failed-precondition', 'permission-denied'].includes(e.code)) throw e; } }   // no household yet / no grant: that kind is simply empty
    out[kind] = wheres.length > 1 ? [...new Map(rows.map((r) => [r.owner + '|' + r.id, r])).values()] : rows;
  }));
  return out;
}

// ctx: {today, me, partner, energyCard (Diet engine result for today), nextMeal, band, dateOf}
export function buildData(rec, ctx) {
  const today = ctx.today, R = (k) => rec[k] || [], lifts = liftsOf(R('workouts')), weighIns = weighInsInput(R('checkins')), sleep = sleepInput(R('checkins'));
  const tg = R('goals').find((g) => g.id === 'targets'), days = dietDays(R('diary'), addDays(today, -120), today);
  const kcalDays = days.filter((d) => d.meals > 0), perWeek = {};
  for (const d of kcalDays) { const k = d.date.slice(0, 7) + ':' + Math.floor(+d.date.slice(8) / 7); perWeek[k] = (perWeek[k] || 0) + 1; }
  const legDates = new Set(lifts.filter((w) => w.exercises.some((e) => /squat|leg|lunge|deadlift/i.test(e.name || ''))).map((w) => w.date));
  const e1 = e1rmInput(lifts, today);
  return {
    e1rm: e1, sleep, legs: legsInput(lifts, today), muscles: muscleInput(lifts, today), plan: planInput(R('trainingPlan')[0], R('workouts'), today),
    sessions: sessionsInput(lifts), energy: energyInput(ctx.energyCard, R('diary'), today, { nextMeal: ctx.nextMeal, band: ctx.band }),
    weighIns, weightGoal: goalInput(R('goals'), weighIns), protein: proteinInput(R('diary'), R('goals'), today), water: waterInput(R('water'), today),
    budget: budgetInput(R('transactions'), R('budgetCategories'), today), bills: billsInput(R('bills'), R('incomeSources'), R('accounts'), today), month: monthInput(R('transactions'), today), saving: savingInput(R('accounts'), today),
    chores: ctx.partner ? choresInput(R('chores'), R('choreLog'), ctx.me, ctx.partner, today) : null, slipping: slippingInput(R('chores'), R('choreLog'), today), week: choreWeekInput(R('chores'), R('choreLog'), today),
    groceryCats: groceryInput(R('shopLines'), R('products'), today), pledge: pledgeInput(R('pledges'), today), skin: skinInput(rec, today),
    eatingOut: eatingOutInput(R('transactions'), R('budgetCategories')), doneTasks: doneTasks(R('tasks'), ctx.dateOf), focus: focusItems(R('focusSessions')).map((x) => ({ date: x.date, time: x.time, value: x.value })),
    tomorrow: tomorrowInput(R('routines'), R('events'), today), clock: clockInput(R('focusSessions'), today), calWeek: calWeekInput(R('events'), today), notes: notesInput(R('notes')),
    series: {
      protein: seriesDaily(R('diary').length ? kcalDays : [], (d) => (d.g > 0 ? d.g : null)), calories: kcalDays.filter((d) => perWeek[d.date.slice(0, 7) + ':' + Math.floor(+d.date.slice(8) / 7)] >= 4).map((d) => ({ key: d.date, value: d.kcal })),
      daysOver: tg ? kcalDays.map((d) => ({ key: d.date, value: d.kcal > tg.kcal ? 1 : 0 })) : [], water: by(R('water')).map((w) => ({ key: w.date, value: sum((w.sips || []).map((s) => s.ml)) })).filter((p) => p.value > 0),
      energyRating: by(R('checkins')).filter((c) => c.energy != null && c.energy !== '').map((c) => ({ key: c.date, value: +c.energy })), skinFlare: skinFlareSeries(R('skinCheckins')),
      snacksBought: zeroFill(snackSeries(R('shopLines'), R('products')), today), legDay: zeroFill([...legDates].map((d) => ({ key: d, value: 1 })), today), choreEffort: zeroFill(choreEffortSeries(R('chores'), R('choreLog')), today),
      pledgeKept: pledgeSeries(R('pledges')), eatingOut: eatingOutSeries(R('transactions'), R('budgetCategories')), volume: sessionsInput(lifts).map((s) => ({ key: s.date, value: s.volume })),
      sessions: sessionsInput(lifts).map((s) => ({ key: s.date, value: 1 })), focus: focusSeries(R('focusSessions')), skinRoutine: by(R('skinDone')).map((d) => ({ key: d.date, value: Object.values(d.steps || {}).filter((s) => s && s.done).length })),
    },
  };
}
