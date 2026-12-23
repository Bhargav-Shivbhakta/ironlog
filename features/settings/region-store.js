// Language and region's account copy (SPEC build notes): the person's choices in settings/region, the household's currency in the household's
// settings/region (one currency for both people, as Budget had it). The device copy (core/region/region.js) is what screens read; this keeps the
// two in step and tells the rest of the app (core/ui/time-text.js for the time format, the bus `locale.changed`, a `hub:region` event for the door's clock).
// copyOld() copies the old per-app values ONCE (A13, copy-only: nothing old is deleted or changed).
import * as R from '../../core/region/region.js';
import { hours, setHours } from '../../core/ui/time-text.js';

const MINE = { kind: 'settings', id: 'region' };
const HOUSE = { kind: 'settings', id: 'region', owner: null };
// the household currency's one record is Budget's (engines/budget/engine.js reads and writes it): Language and region writes it there too
const BUDGET = { kind: 'settings', id: 'budget', owner: null };
async function putCurrency(store, c) { await store.create('settings', { currency: c }, { id: HOUSE.id, owner: null }).catch(() => null); await store.create('settings', { currency: c }, { id: BUDGET.id, owner: null }).catch(() => null); }
const PERSONAL = ['region', 'tzAuto', 'tz', 'dateFormat', 'weekStart', 'system', 'perUnit', 'units', 'number'];
const live = (r) => r && !r.deleted;
const only = (o, keys) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => keys.includes(k) && v != null));          // the account keeps a cleared choice as null

// the account's copy wins over the device's (another device may have changed it); a device without a store keeps its own
export async function loadRegion(store) {
  if (!store) return R.read();
  const [mine, house, budget] = await Promise.all([store.get(MINE).catch(() => null), store.get(HOUSE).catch(() => null), store.get(BUDGET).catch(() => null)]);
  const cur = (live(budget) && budget.currency) || (live(house) && house.currency) || null;
  const next = { ...R.saved(), ...(live(mine) ? only(mine, PERSONAL) : {}), ...(cur ? { currency: cur } : {}) };
  if (live(mine) && mine.hours && mine.hours !== hours()) setHours(mine.hours);
  return R.keep(next);
}

// one change: saved on the device at once, then on the account. Returns the choices as they were (for Undo).
export async function saveRegion(store, patch, { bus = null } = {}) {
  const was = R.saved(), wasHours = hours(), next = { ...was };
  for (const [k, v] of Object.entries(patch)) { if (k === 'hours') continue; if (v === null) delete next[k]; else next[k] = v; }
  if (patch.system && !patch.units) delete next.units;                         // a new measurement system: every unit follows it again
  if ('hours' in patch) setHours(patch.hours);
  const r = R.keep(next);
  tell(bus, r);
  if (store) {
    const mine = only(next, PERSONAL); mine.hours = hours();
    const writes = [store.create('settings', { ...Object.fromEntries(PERSONAL.map((k) => [k, null])), ...mine }, { id: MINE.id })];
    if ('currency' in patch) writes.push(putCurrency(store, patch.currency));     // no household yet: the person's own choice stands
    // Water keeps its unit in its own record (engines/water: waterPlan/settings unit ml|oz); Language and region is its one home, so the record follows it
    if ('units' in patch || 'system' in patch || 'perUnit' in patch) { const u = R.unit('drink', r) === 'fl oz' ? 'oz' : 'ml'; writes.push(store.get({ kind: 'waterPlan', id: 'settings' }).then((w) => (w && !w.deleted && w.unit !== u ? store.create('waterPlan', { unit: u }, { id: 'settings' }) : null)).catch(() => null)); }
    await Promise.all(writes);
  }
  return { was, wasHours };
}
export async function undoRegion(store, { was, wasHours }, o = {}) {
  setHours(wasHours); const r = R.keep(was); tell(o.bus, r);
  if (store) { const mine = only(was, PERSONAL); mine.hours = wasHours; await store.create('settings', { ...Object.fromEntries(PERSONAL.map((k) => [k, null])), ...mine }, { id: MINE.id }); if (was.currency) await putCurrency(store, was.currency); const u = R.unit('drink', r) === 'fl oz' ? 'oz' : 'ml', w = await store.get({ kind: 'waterPlan', id: 'settings' }).catch(() => null); if (w && !w.deleted && w.unit !== u) await store.create('waterPlan', { unit: u }, { id: 'settings' }).catch(() => null); }
}
// everything back to the region's recommended choices (the region itself and the currency stay: they are where you live and what you pay in)
export const recommended = (r = R.read()) => ({ region: r.region, currency: R.saved().currency });

function tell(bus, r) {
  try { bus && bus.emit('locale.changed', { language: r.locale, units: r.system, currency: r.currency, weekStart: r.weekStart }, { owner: null }); } catch { /* a strict bus in a test */ }
}

// ----- A13: the old values, copied once -----
// old homes: Today's Weather (settings/weather unit C|F), Water (waterPlan/settings unit ml|oz), Budget's household currency (settings/budget, household),
// Grocery's currency symbol (settings/grocery, household). Clock's 24-hour switch already wrote hub.hours, which Language and region reads as it is.
// Training's kg / lb is chosen per exercise, so it stays with each exercise (Training settings link here for new exercises).
const SYMBOL = { '$': 'USD', '€': 'EUR', '£': 'GBP', '₹': 'INR', '¥': 'JPY' };
export async function copyOld(store) {
  if (!store) return null;
  const mine = await store.get(MINE).catch(() => null);
  if (live(mine) && mine.copied) return null;                                  // done before, on this or another device
  const get = (ref) => store.get(ref).catch(() => null);
  const [weather, water, budget, grocery, house] = await Promise.all([get({ kind: 'settings', id: 'weather' }), get({ kind: 'waterPlan', id: 'settings' }), get({ kind: 'settings', id: 'budget', owner: null }), get({ kind: 'settings', id: 'grocery', owner: null }), get(HOUSE)]);
  const next = { ...R.saved(), ...(live(mine) ? only(mine, PERSONAL) : {}) }, units = { ...(next.units || {}) }, from = [];
  if (live(weather) && (weather.unit === 'F' || weather.unit === 'C')) { units.temp = weather.unit === 'F' ? '°F' : '°C'; units.wind = weather.unit === 'F' ? 'mph' : 'km/h'; from.push('weather'); }
  if (live(water) && (water.unit === 'oz' || water.unit === 'ml')) { units.drink = water.unit === 'oz' ? 'fl oz' : 'ml'; from.push('water'); }
  if (Object.keys(units).length) { next.units = units; next.perUnit = true; }
  const code = (live(budget) && /^[A-Z]{3}$/.test(budget.currency || '') && budget.currency) || (live(grocery) && SYMBOL[grocery.currency]) || null;
  if (code && !(live(house) && house.currency)) { next.currency = code; from.push(live(budget) && budget.currency ? 'budget' : 'grocery'); }
  R.keep(next);
  await store.create('settings', { ...Object.fromEntries(PERSONAL.map((k) => [k, null])), ...only(next, PERSONAL), hours: hours(), copied: from.length ? from : ['none'] }, { id: MINE.id });
  if (code && !(live(house) && house.currency)) await store.create('settings', { currency: code }, { id: HOUSE.id, owner: null }).catch(() => null);
  return from;
}
