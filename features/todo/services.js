// The outside services as the widget uses them: one object with the clients (engines/todo/adapters.js), the settings switches and the server's key status.
// A switch is off until the server says its key exists (`adapters.status` -> {ai, voice, maps, storage, emailin, push}); with no `call` (the dev page) every key is missing.
import { createPushClient, createAiClient, createVoiceClient, createMapsClient, createStorageClient, createEmailInClient, createCircleClient, MESSAGES } from '../../engines/todo/adapters.js';

export const SERVICES = [
  ['push', 'Reminders with the app closed', 'pushOn', 'bell', 'Needs your phone to allow notifications and a push key on the server.'],
  ['ai', 'Suggestions: break a task into steps, split a pasted list', 'aiOn', 'sparkles', 'Task titles are sent to the server to answer. Names are not sent. You always confirm before anything is added.'],
  ['voice', 'Speak a list (when the phone cannot)', 'voiceServer', 'mic', 'Your phone’s own speech is used first. This sends the recording to the server only when that fails.'],
  ['maps', '“Leave at” times for tasks with a place', 'mapsOn', 'map-pin', 'Sends the rounded place and time to the server to get the travel time.'],
  ['storage', 'Photos and files on tasks', 'storageOn', 'link', 'Files up to 5 MB, up to 5 on a task. Stored privately.'],
  ['emailin', 'Email a task to your own address', 'emailIn', 'send', 'Gives you a private address. An email to it becomes a task.'],
];
export function createServices({ engine, call = null, device = {}, opts = {}, online }) {
  const s = () => engine.settings(), on = (k) => () => !!s()[k], o = { ...opts, ...(online ? { online } : {}) };
  const clients = { push: createPushClient({ call, enabled: on('pushOn'), opts: o }), ai: createAiClient({ call, enabled: on('aiOn'), opts: o }), voice: createVoiceClient({ call, device: device.listen || null, enabled: on('voiceServer'), opts: o }),
    maps: createMapsClient({ call, enabled: on('mapsOn'), opts: o }), storage: createStorageClient({ call, enabled: on('storageOn'), opts: o }), emailin: createEmailInClient({ call, enabled: on('emailIn'), opts: o }), circle: createCircleClient({ call, opts: o }) };
  let keys = null, at = 0;
  async function refreshKeys(force) {
    if (!force && keys && Date.now() - at < 300000) return keys; at = Date.now();
    if (!call) return (keys = { ai: false, voice: false, maps: false, storage: false, emailin: false, push: false, ok: false, message: MESSAGES.unavailable });
    try { const r = await call('adapters.status', {}); keys = { ai: !!r.ai, voice: !!r.voice, maps: !!r.maps, storage: !!r.storage, emailin: !!r.emailin, push: !!r.push, ok: true }; }
    catch { keys = { ai: false, voice: false, maps: false, storage: false, emailin: false, push: false, ok: false, message: MESSAGES.offline }; }
    return keys;
  }
  // what the views may offer right now: the person's switch AND the server's key
  const status = () => { const k = keys || {}, st = s(); return { ai: !!(st.aiOn && k.ai), voice: !!(device.listen || (st.voiceServer && k.voice)), maps: !!(st.mapsOn && k.maps), storage: !!(st.storageOn && k.storage), push: !!(st.pushOn && k.push), emailin: !!(st.emailIn && k.emailin), keys: k }; };
  return { clients, refreshKeys, status, keys: () => keys };
}
