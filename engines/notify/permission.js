// The one place that asks the person for notification permission (review: Water lost "allow notifications").
// The phone's own plugin first (Capacitor HHReminders.requestPermissions), else the browser's prompt. Answers 'granted' | 'denied' | 'none' (no way to notify here).
export async function requestPermission({ plugin = null, win = globalThis } = {}) {
  const plug = plugin || (win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.HHReminders) || null;
  if (plug && typeof plug.requestPermissions === 'function') {
    try { const r = await plug.requestPermissions(); const v = r && (r.display || r.receive || r.state || r); return v === 'granted' || v === true ? 'granted' : 'denied'; } catch { return 'denied'; }
  }
  const N = win && win.Notification;
  if (!N || typeof N.requestPermission !== 'function') return 'none';
  if (N.permission === 'granted' || N.permission === 'denied') return N.permission;
  try { const r = await N.requestPermission(); return r === 'granted' ? 'granted' : 'denied'; } catch { return 'denied'; }
}
export function permissionState({ win = globalThis } = {}) { const N = win && win.Notification; return !N ? 'none' : N.permission === 'default' ? 'ask' : N.permission; }
