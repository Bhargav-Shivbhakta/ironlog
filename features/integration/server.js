// Server callable names (decision a: the names in functions/index.js win). The apps' clients were written before functions/ existed and use their own names;
// `serverCall(callable)` is the one wrapper the shell gives every app as its `call(name, payload)`: it renames, shapes the payload where the server wants a
// different one, and answers `{code:'unavailable'}` for a client name the server has no callable for (the app already turns that into a plain message).
// `callable(name, payload)` is the Firebase callable of the door (httpsCallable). Names are checked against functions/index.js by server.test.js.
export const SERVER_NAMES = ['aiRun', 'byokSave', 'byokRemove', 'byokTest', 'byokToggle', 'receiptRead', 'registerPush', 'unregisterPush', 'bankLinkToken', 'bankExchange', 'bankSyncNow', 'bankUnlink', 'bankAuthLink', 'bankAuthExchange',
  'healthWidget', 'healthTokenCreate', 'healthTokenRevoke', 'healthTokenList', 'foodSearch', 'foodBarcode', 'mapsRoute', 'weatherForecast', 'startTrial', 'billingId', 'billingPortal', 'requestExport', 'requestDeletion', 'cancelDeletion', 'reportItem', 'blockUser', 'unblockUser'];

const ai = (task, pick = (p) => p) => (p) => ['aiRun', { task, input: pick(p) }];
// client name -> server callable [+ payload shaping]; null = no server callable yet (listed in features/integration/README.md)
export const MAP = {
  // Budget
  'bank.linkToken': 'bankLinkToken', 'bank.exchange': 'bankExchange', 'bank.sync': 'bankSyncNow', 'bank.unlink': 'bankUnlink', 'bank.authLink': 'bankAuthLink', 'bank.authExchange': 'bankAuthExchange', 'receipts.read': 'receiptRead',
  // Grocery, Diet, Water, Schedule (lookups and the AI door)
  'ai.run': 'aiRun', 'food.search': 'foodSearch', 'food.barcode': 'foodBarcode', 'maps.route': 'mapsRoute', 'adapters.maps.route': 'mapsRoute', 'adapters.weather.forecast': 'weatherForecast', 'weather.forecast': 'weatherForecast',
  // To-Do: its own `adapters.*` and `push.*` names
  'push.subscribe': (p) => ['registerPush', { door: 'todo', platform: p.platform || 'web', subscription: { endpoint: p.endpoint, keys: p.keys } }],
  'push.unsubscribe': 'unregisterPush',
  'adapters.ai.breakDown': ai('todo.breakDown'), 'adapters.ai.splitDump': ai('todo.splitDump'), 'adapters.ai.parseRepeat': ai('schedule.parseRepeat', (p) => ({ text: p.text, ...(p.today ? { today: p.today } : {}) })),
  // no server callable for these (the server has no status call; reminders are written as `reminders` records and sent by onReminderWrite)
  'adapters.status': null, 'adapters.voice.transcribe': null, 'adapters.storage.upload': null, 'adapters.storage.get': null, 'adapters.storage.remove': null, 'adapters.emailin.address': null, 'push.status': null, 'push.schedule': null, 'push.cancel': null, 'grocery.status': null, 'offers.list': null, 'helperLink.create': null,
};
export const MISSING = Object.keys(MAP).filter((k) => MAP[k] === null);

export function serverCall(callable) {
  return async (name, payload = {}) => {
    if (SERVER_NAMES.includes(name)) return callable(name, payload);                        // already a server name
    if (!(name in MAP)) throw Object.assign(new Error('Unknown server call ' + name), { code: 'invalid-argument' });
    const m = MAP[name]; if (m === null) throw Object.assign(new Error('Not available yet'), { code: 'unavailable' });
    const [real, body] = typeof m === 'function' ? m(payload) : [m, payload];
    return callable(real, body);
  };
}
