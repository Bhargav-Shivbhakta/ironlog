// Alarms ring from every screen (old HUB-077/078): Clock's own widget code holds the ringing sheet, so it is loaded as soon as
// there is something that could ring (an alarm that is on, a timer, a running focus session). Nothing to ring = nothing loaded.
export const mayRing = (alarms = [], doc = null) => alarms.some((a) => a && !a.deleted && a.on !== false) || !!(doc && !doc.deleted && ((doc.timers || []).some((t) => t && t.run) || doc.focusLive));
export async function watchAlarms({ hub, registry }) {
  const [alarms, doc] = await Promise.all([hub.store.query('alarms', []), hub.store.get({ kind: 'settings', id: 'clock' })]);
  if (!mayRing(alarms, doc)) return false;
  await registry.ensure('clock'); return true;
}
