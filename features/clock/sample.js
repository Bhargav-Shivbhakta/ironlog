// Made-up sample data for the dev page (no real names, places or people).
// opts: {long: 30% longer words and very long labels, big: big numbers, running: a timer already running}
export async function seedSample(E, { long = false, big = false, running = true } = {}) {
  const L = (s) => (long ? s + ' ' + s.toLowerCase() + ' and then some more words that run long' : s);
  await E.saveAlarm({ time: '06:30', label: L('Wake up'), days: [1, 2, 3, 4, 5], sound: 'bells' });
  await E.saveAlarm({ time: '07:15', label: L('Gym'), days: [3, 6], sound: 'chime' });
  await E.saveAlarm({ time: '08:00', label: L('Lie-in'), days: [0, 6], sound: 'rising', on: false });
  await E.saveAlarm({ time: '17:30', label: L('Pick up Sam'), days: [], sound: 'beep', on: false });
  if (running) await E.addTimer({ name: L('Laundry'), total: big ? 99 * 3600 + 59 * 60 + 59 : 2700 });
  if (big) { await E.setGoal(999); }
  for (const c of [['Europe/London', 'London'], ['America/New_York', 'New York'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', L('Sydney')]]) await E.addCity(c[0], c[1]);
  const today = E.C.today(); await E.C.store.create('focusSessions', { startedAt: today + 'T08:00:00', date: today, minutes: 50, task: 'Essay', at: E.C.now() - 3600000, source: 'manual', rounds: 2 });
  E.C.s.sessions.push({ startedAt: today + 'T08:00:00', date: today, minutes: 50, task: 'Essay', at: E.C.now() - 3600000 });
  await E.C.setPrefs({ push: { on: false }, focus: { work: 25, brk: 5, rounds: 4, label: L('Deep work') } });
}
