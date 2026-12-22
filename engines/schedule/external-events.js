// Events from the Calendar app (also what it syncs in from Google and Outlook) shown in the day as fixed, busy time.
// Schedule's own events keep `date` and `time`; Calendar's keep `start:{date,time}`, so only the second shape is read here (nothing shows twice).
// Events copied from the old app carry both shapes and `legacy: true`: Schedule already shows those itself.
// All-day events are not blocks of time and are left to Calendar.
export function calendarEvents(S) {
  let at = 0, list = null;
  const all = () => { if (!list || S.now() - at > 1500) { at = S.now(); list = S.eventsAll().then((l) => l.filter((e) => !e.legacy && e.start && typeof e.start === 'object' && e.start.date)); list.catch(() => { list = null; }); } return list; };
  return { id: 'calendar', app: 'calendar', label: 'Calendar', forget: () => { list = null; },
    async items(date) {
      const events = await all(); if (!events.length) return [];
      const { items } = await import('../calendar/expand.js'), out = [], me = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      for (const e of events) for (const x of items(e, date, date, { tz: S.deps.tz || null })) if (x.t != null) out.push({ id: x.id, ref: x.ref, title: x.title, start: me(x.t), end: me(Math.min(1439, x.t + (x.dur || 45))), cat: 'event' });
      return out;
    } };
}
