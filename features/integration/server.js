// Server callable names (decision a: the names in functions/index.js win). The apps' clients were written before functions/ existed and use their own names;
// `serverCall(callable)` is the one wrapper the shell gives every app as its `call(name, payload)`: it renames, shapes the payload where the server wants a
// different one, and answers `{code:'unavailable'}` for a client name the server has no callable for (the app already turns that into a plain message).
// `callable(name, payload)` is the Firebase callable of the door (httpsCallable). Names are checked against functions/index.js by server.test.js.
export const SERVER_NAMES = ['aiRun', 'byokSave', 'byokRemove', 'byokTest', 'byokToggle', 'receiptRead', 'registerPush', 'unregisterPush', 'bankStatus', 'bankLinkToken', 'bankExchange', 'bankSyncNow', 'bankUnlink', 'bankAuthLink', 'bankAuthExchange',
  'healthWidget', 'healthTokenCreate', 'healthTokenRevoke', 'healthTokenList', 'foodSearch', 'foodBarcode', 'mapsRoute', 'weatherForecast', 'startTrial', 'billingId', 'billingPortal', 'requestExport', 'requestDeletion', 'cancelDeletion', 'reportItem', 'blockUser', 'unblockUser',
  'mapsGeocode', 'dietStatus', 'storagePut', 'storageGet', 'storageDrop', 'voiceTranscribe', 'choreProofPut', 'choreProofDrop', 'choreHelperCreate', 'choreHelperRevoke', 'skinStatus', 'skinShareCreate', 'skinShareRevoke', 'skinShareOpens', 'notifyMember', 'calendarSync', 'calendarShare', 'groceryRecipe', 'groceryStatus'];

const ai = (task, pick = (p) => p, after) => (p) => ['aiRun', { task, input: pick(p) }, ...(after ? [after(p)] : [])];

// schedule.parseRepeat answers {rules:[{freq, interval, byDay?, dayOfMonth?, until?}]}; To-Do and Calendar each want ONE flat rule in their own words.
// To-Do {freq: daily|days|weekly|weekdays|monthly, every, weekday?(0 Sunday..6)}; Calendar {freq: daily|weekdays|weekly|monthly|yearly, every, days?:[0..6]}.
const DAYNUM = { su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6 };
const WEEKDAYS = [1, 2, 3, 4, 5];
export function repeatFor(shape, r) {
  const rule = r && r.result && Array.isArray(r.result.rules) ? r.result.rules[0] : null;
  if (!r || r.ok === false || !rule) return r && r.ok === false ? r : { ok: true, source: r && r.source, none: true };      // not a repeat phrase (or the server said no): the client keeps its own parser's answer
  const every = rule.interval || 1, nums = (rule.byDay || []).map((d) => DAYNUM[d]).filter((n) => n !== undefined), out = { ok: true, source: r.source };
  const weekdaysOnly = rule.freq === 'weekly' && every === 1 && nums.length === 5 && WEEKDAYS.every((n) => nums.includes(n));
  if (shape === 'calendar') return { ...out, freq: weekdaysOnly ? 'weekdays' : rule.freq, every, ...(nums.length && !weekdaysOnly ? { days: nums } : {}) };
  if (weekdaysOnly) return { ...out, freq: 'weekdays', every: 1 };
  if (rule.freq === 'yearly') return { ...out, none: true, ok: true };                              // To-Do has no yearly repeat: leave it to the person
  return { ...out, freq: rule.freq === 'daily' && every > 1 ? 'days' : rule.freq, every, ...(rule.freq === 'weekly' && nums.length ? { weekday: nums[0] } : {}) };
}
// Calendar (features/calendar, engines/calendar/external.js + adapters.js): one `calendarSync` and one `calendarShare` callable with an `op`; pictures and pasted words go
// through the AI door; travel and weather look a place name up first. A rules answer from the AI door becomes {ok:false, code} so the app says why.
const calOp = (fn, op) => (p) => [fn, { ...p, op }];
const calEvents = (r) => (r && r.source === 'rules' ? { ok: false, code: r.reason === 'ai.capped' ? 'ai-cap' : 'unavailable' } : { events: (r && r.result && r.result.events) || [] });
const BOOK = (op) => calOp('calendarShare', op);
const WMO = (c) => (c === 0 || c === 1 ? 'sun' : c <= 3 ? 'cloud' : c <= 48 ? 'fog' : c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : 'rain');
const dayOf = (r, date) => { const d = ((r && r.days) || []).find((x) => x.date === date); return d && Number.isFinite(d.maxC) ? { icon: WMO(d.code), high: d.maxC, low: d.minC, rain: d.rainPct } : { ok: false, code: 'not-found' }; };
async function pointOf(callable, p) { if (p && Number.isFinite(p.lat)) return { lat: p.lat, lng: p.lon != null ? p.lon : p.lng }; const g = p && p.q ? await callable('mapsGeocode', { q: String(p.q).slice(0, 200) }) : null; return g && Number.isFinite(g.lat) && Number.isFinite(g.lng) ? { lat: g.lat, lng: g.lng } : null; }
const composed = (run) => Object.assign(run, { composed: true });                                              // two server calls for one client call
const calRoute = composed(async (callable, p) => { const from = await pointOf(callable, p.from), to = await pointOf(callable, p.to); if (!from || !to) return { ok: false, code: 'not-found' }; const r = await callable('mapsRoute', { from, to, mode: p.mode }); return { ...r, minutes: r && r.durationSec != null ? Math.ceil(r.durationSec / 60) : r && r.minutes }; });
const calWeather = composed(async (callable, p) => { const at = await pointOf(callable, Number.isFinite(p.lat) ? p : { q: p.place }); return at ? dayOf(await callable('weatherForecast', at), p.date) : { ok: false, code: 'not-found' }; });

// client name -> server callable [+ payload shaping]; null = no server callable yet (listed in features/integration/README.md)
export const MAP = {
  // Budget
  'bank.linkToken': 'bankLinkToken', 'bank.exchange': 'bankExchange', 'bank.sync': 'bankSyncNow', 'bank.unlink': 'bankUnlink', 'bank.authLink': 'bankAuthLink', 'bank.authExchange': 'bankAuthExchange', 'receipts.read': 'receiptRead',
  // Grocery, Diet, Water, Schedule (lookups and the AI door)
  'ai.run': 'aiRun', 'recipe.fetch': 'groceryRecipe', 'grocery.status': 'groceryStatus', 'offers.list': 'krogerOffers', 'food.search': 'foodSearch', 'food.barcode': 'foodBarcode', 'maps.route': 'mapsRoute', 'adapters.maps.route': 'mapsRoute', 'calendar.route': calRoute, 'adapters.weather.day': calWeather, 'adapters.weather.forecast': 'weatherForecast', 'weather.forecast': 'weatherForecast',
  // To-Do: its own `adapters.*` and `push.*` names
  'push.subscribe': (p) => ['registerPush', { door: 'todo', platform: p.platform || 'web', subscription: { endpoint: p.endpoint, keys: p.keys } }],
  'push.unsubscribe': 'unregisterPush',
  'adapters.ai.breakDown': ai('todo.breakDown'), 'adapters.ai.splitDump': ai('todo.splitDump'), 'adapters.ai.parseRepeat': ai('schedule.parseRepeat', (p) => ({ text: p.text, ...(p.today ? { today: p.today } : {}) }), (p) => (r) => repeatFor(p.shape === 'calendar' ? 'calendar' : 'todo', r)),   // Calendar passes shape:'calendar'
  // no server callable for these (the server has no status call; reminders are written as `reminders` records and sent by onReminderWrite)
  'adapters.status': null, 'adapters.emailin.address': null, 'push.status': null, 'push.schedule': null, 'push.cancel': null, 
  // Calendar
  'calendar.status': calOp('calendarSync', 'status'), 'calendar.holidays': calOp('calendarSync', 'holidays'), 'calendar.feed.fetch': calOp('calendarSync', 'feed'),
  ...Object.fromEntries(['accounts', 'connect', 'pull', 'busy', 'push', 'disconnect'].map((op) => ['calendar.sync.' + op, calOp('calendarSync', op)])),
  'calendar.booking.publish': BOOK('book.publish'), 'calendar.booking.unpublish': BOOK('book.unpublish'), 'calendar.booking.requests': BOOK('book.requests'), 'calendar.booking.decide': BOOK('book.decide'),
  'calendar.poll.create': BOOK('poll.create'), 'calendar.poll.results': BOOK('poll.results'), 'calendar.poll.close': BOOK('poll.close'),
  'calendar.feedlink': (p) => ['calendarShare', { op: 'feed.' + p.action, ...(p.ics ? { ics: p.ics } : {}) }],
  'adapters.ai.eventFromText': ai('calendar.fromText', (p) => ({ text: p.text, today: p.today }), () => calEvents), 'adapters.ai.eventFromImage': ai('calendar.fromImage', (p) => ({ image: { mediaType: p.mime, data: p.image }, today: p.today }), () => calEvents),
  // Files, voice, geocode, helper and clinician links (functions/adapters/files.js, voice.js, chores/helper.js, skin/share.js)
  'adapters.voice.transcribe': 'voiceTranscribe', 'adapters.storage.upload': 'storagePut', 'adapters.storage.get': 'storageGet', 'adapters.storage.remove': 'storageDrop', 'maps.geocode': 'mapsGeocode', 'adapters.maps.geocode': 'mapsGeocode',
  'helperLink.create': 'choreHelperCreate', 'helperLink.revoke': 'choreHelperRevoke', 'chore.proof.put': 'choreProofPut', 'chore.proof.drop': 'choreProofDrop', 'diet.status': 'dietStatus',
  'skin/share/create': 'skinShareCreate', 'skin/share/revoke': 'skinShareRevoke', 'skin/share/opens': 'skinShareOpens',
};
export const MISSING = Object.keys(MAP).filter((k) => MAP[k] === null);

export function serverCall(callable) {
  return async (name, payload = {}) => {
    if (SERVER_NAMES.includes(name) || name.startsWith('kroger')) return callable(name, payload);                        // already a server name
    if (!(name in MAP)) throw Object.assign(new Error('Unknown server call ' + name), { code: 'invalid-argument' });
    const m = MAP[name]; if (m === null) throw Object.assign(new Error('Not available yet'), { code: 'unavailable' });
    if (m.composed) return m(callable, payload);
    const [real, body, after] = typeof m === 'function' ? m(payload) : [m, payload];
    const r = await callable(real, body); return after ? after(r) : r;
  };
}
