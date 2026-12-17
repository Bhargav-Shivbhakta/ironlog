// What Calendar provides (contract.js PROVIDES.calendar): the occasions (birthdays, anniversaries) and what is on a window of days.
export function createCalendarAdapter(h) {
  const E = () => h.engine('calendar');
  return {
    // one occasion as To-Do's AUT-013 reads it: {id, name, date, circle:'close'|'other', kind}
    async occasion(id) { const e = await E(), o = (await e.upcomingOccasions(366)).find((x) => x.id === id); return o ? { id: o.id, name: o.name, date: o.date, circle: o.circle, kind: o.kindName || '' } : null; },
    // occasions in the next `days` days, soonest first
    async upcoming(days = 8) { const e = await E(); return (await e.upcomingOccasions(days)).map((o) => ({ id: o.id, name: o.name, date: o.date, circle: o.circle, kind: o.kindName || '' })).sort((a, b) => (a.date < b.date ? -1 : 1)); },
    // every item of a window (events, tasks, chores, routine blocks, deadlines)
    async range(from, to) { return (await E()).range(from, to, { own: false }); },
  };
}
