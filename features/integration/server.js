// Server callable names (decision a: the names in functions/index.js win). The apps' clients were written before functions/ existed and use their own names;
// `serverCall(callable)` is the one wrapper the shell gives every app as its `call(name, payload)`: it renames, shapes the payload where the server wants a
// different one, and answers `{code:'unavailable'}` for a client name the server has no callable for (the app already turns that into a plain message).
// `callable(name, payload)` is the Firebase callable of the door (httpsCallable). Names are checked against functions/index.js by server.test.js.
export const SERVER_NAMES = ['aiRun', 'byokSave', 'byokRemove', 'byokTest', 'byokToggle', 'receiptRead', 'registerPush', 'unregisterPush', 'bankLinkToken', 'bankExchange', 'bankSyncNow', 'bankUnlink', 'bankAuthLink', 'bankAuthExchange',
  'healthWidget', 'healthTokenCreate', 'healthTokenRevoke', 'healthTokenList', 'foodSearch', 'foodBarcode', 'mapsRoute', 'weatherForecast', 'startTrial', 'billingId', 'billingPortal', 'requestExport', 'requestDeletion', 'cancelDeletion', 'reportItem', 'blockUser', 'unblockUser',
  'mapsGeocode', 'dietStatus', 'storagePut', 'storageGet', 'storageDrop', 'voiceTranscribe', 'choreProofPut', 'choreProofDrop', 'choreHelperCreate', 'choreHelperRevoke', 'skinShareCreate', 'skinShareRevoke', 'skinShareOpens'];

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
// client name -> server callable [+ payload shaping]; null = no server callable yet (listed in features/integration/README.md)
export const MAP = {
  // Budget
  'bank.linkToken': 'bankLinkToken', 'bank.exchange': 'bankExchange', 'bank.sync': 'bankSyncNow', 'bank.unlink': 'bankUnlink', 'bank.authLink': 'bankAuthLink', 'bank.authExchange': 'bankAuthExchange', 'receipts.read': 'receiptRead',
  // Grocery, Diet, Water, Schedule (lookups and the AI door)
  'ai.run': 'aiRun', 'food.search': 'foodSearch', 'food.barcode': 'foodBarcode', 'maps.route': 'mapsRoute', 'adapters.maps.route': 'mapsRoute', 'adapters.weather.forecast': 'weatherForecast', 'weather.forecast': 'weatherForecast',
  // To-Do: its own `adapters.*` and `push.*` names
  'push.subscribe': (p) => ['registerPush', { door: 'todo', platform: p.platform || 'web', subscription: { endpoint: p.endpoint, keys: p.keys } }],
  'push.unsubscribe': 'unregisterPush',
  'adapters.ai.breakDown': ai('todo.breakDown'), 'adapters.ai.splitDump': ai('todo.splitDump'), 'adapters.ai.parseRepeat': ai('schedule.parseRepeat', (p) => ({ text: p.text, ...(p.today ? { today: p.today } : {}) }), (p) => (r) => repeatFor(p.shape === 'calendar' ? 'calendar' : 'todo', r)),   // Calendar passes shape:'calendar'
  // no server callable for these (the server has no status call; reminders are written as `reminders` records and sent by onReminderWrite)
  'adapters.status': null, 'adapters.emailin.address': null, 'push.status': null, 'push.schedule': null, 'push.cancel': null, 'grocery.status': null, 'offers.list': null,
  'notifyMember': null,         // Pledge: a message to a supporter who is not me (contract in functions/README.md, round 5); the server builder adds it to SERVER_NAMES and removes this line
  // Files, voice, geocode, helper and clinician links (functions/adapters/files.js, voice.js, chores/helper.js, skin/share.js)
  'adapters.voice.transcribe': 'voiceTranscribe', 'adapters.storage.upload': 'storagePut', 'adapters.storage.get': 'storageGet', 'adapters.storage.remove': 'storageDrop', 'maps.geocode': 'mapsGeocode', 'adapters.maps.geocode': 'mapsGeocode',
  'helperLink.create': 'choreHelperCreate', 'helperLink.revoke': 'choreHelperRevoke', 'chore.proof.put': 'choreProofPut', 'chore.proof.drop': 'choreProofDrop', 'diet.status': 'dietStatus',
  'skin/share/create': 'skinShareCreate', 'skin/share/revoke': 'skinShareRevoke', 'skin/share/opens': 'skinShareOpens',
};
export const MISSING = Object.keys(MAP).filter((k) => MAP[k] === null);

export function serverCall(callable) {
  return async (name, payload = {}) => {
    if (SERVER_NAMES.includes(name)) return callable(name, payload);                        // already a server name
    if (!(name in MAP)) throw Object.assign(new Error('Unknown server call ' + name), { code: 'invalid-argument' });
    const m = MAP[name]; if (m === null) throw Object.assign(new Error('Not available yet'), { code: 'unavailable' });
    const [real, body, after] = typeof m === 'function' ? m(payload) : [m, payload];
    const r = await callable(real, body); return after ? after(r) : r;
  };
}
