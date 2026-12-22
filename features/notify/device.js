// "Turn on for this phone": asks for permission only when the person asks for alerts, then saves this browser's push address for one door.
// call = the door's server call. Returns {ok} or {ok:false, message} in plain words.
export async function turnOnPhone(call, door, { nav = globalThis.navigator, permission = null } = {}) {
  const no = (message) => ({ ok: false, message });
  if (!call) return no('Not set up yet. Alerts show while the app is open.');
  if (!nav || !nav.serviceWorker) return no('This browser cannot send alerts. On an iPhone, add the app to your Home Screen first.');
  try {
    const s = await call('calendar.status', {}), vapid = s && s.vapidPublicKey;
    if (!vapid) return no('Not set up yet. Alerts show while the app is open.');
    const ask = permission || (await import('../../engines/notify/permission.js')).requestPermission;
    if ((await ask()) !== 'granted') return no('This phone did not allow notifications.');
    const reg = await nav.serviceWorker.ready, raw = atob(vapid.replace(/-/g, '+').replace(/_/g, '/')), key = Uint8Array.from(raw, (x) => x.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    await call('registerPush', { door, platform: 'web', subscription: sub.toJSON() });
    return { ok: true };
  } catch { return no('That did not work. Try again when you are online.'); }
}
