// Calendar -> To-Do: AUT-013 a gift task a week ahead for a close person and a wish task on the day. Time rule (checkNow each minute / on the day change) and `occasion.upcoming`.
const rule = (o) => ({ kind: 'do', default: 'do', ...o });
const days = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function calendarRules(h) {
  return [
    rule({ id: 'AUT-013', app: 'calendar', title: 'Birthdays and occasions: a gift task a week ahead, a wish on the day', when: ['occasion.upcoming'], time: true, needs: ['calendar', 'todo'],
      input: () => ({ date: h.today() }),
      async plan({ date }, ctx) {
        const c = await ctx.a('calendar'), t = await ctx.a('todo'), made = [];
        for (const o of await c.upcoming(8)) {
          const d = days(date, o.date); if (d < 0) continue;
          if (o.circle === 'close' && d <= 7 && !(await t.find('calendar', 'gift:' + o.id + ':' + o.date))) made.push({ title: 'Gift for ' + o.name, due: addDays(o.date, -1) < date ? date : addDays(o.date, -1), ref: 'gift:' + o.id + ':' + o.date });
          if (d <= 1 && !(await t.find('calendar', 'wish:' + o.id + ':' + o.date))) made.push({ title: 'Wish ' + o.name + ' a happy ' + (o.kind || 'day'), due: o.date, dueTime: '09:00', ref: 'wish:' + o.id + ':' + o.date });
        }
        return made.length ? { ref: made.map((x) => x.ref).join(','), text: made.length === 1 ? made[0].title : made.length + ' tasks for occasions', data: { made } } : null;
      },
      async apply({ made }, ctx) { const t = await ctx.a('todo'), ids = []; for (const x of made) ids.push((await t.add({ title: x.title, due: x.due, dueTime: x.dueTime || null, tag: 'from Calendar', from: { app: 'calendar', ref: x.ref } })).id); return ids; },
      async undo(ids, ctx) { const t = await ctx.a('todo'); for (const id of ids) await t.remove(id); } }),
  ];
}
