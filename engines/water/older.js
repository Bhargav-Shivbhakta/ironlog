// The streak has no cap: while it reaches the oldest loaded day (w.from), read the days before it. The peek imports this only when it is needed.
import { RULES } from './config.js';
import { addDays } from '../time/civil.js';
import { total, goalFor, streak } from './totals.js';
import { addRecords } from './read.js';

export async function loadOlder(store, w, t) {
  while (w.from && addDays(t, (total(w, t) >= goalFor(w, t, t) ? 0 : -1) - streak(w, t)) < w.from) {
    const from = addDays(w.from, -RULES.olderDays), days = await store.query('water', [['date', '>=', from], ['date', '<', w.from]]);
    if (!days.length) break; addRecords(w, days, t); w.from = from;
  }
  return w;
}
