// The consumer shims: each engine asks for other apps in the shape ITS README says; here every one of those calls is answered by a provider adapter (contract.js).
// Nothing here has logic of its own: a shim only renames, and every call it makes is listed in contract.js NEEDS (needs.contract.test.js checks that).
export function shimsFor(h) {
  const A = (app) => h.adapter(app);
  const call = (app, m) => async (...a) => (await A(app))[m](...a);
  return {
    // Diet reads and writes Grocery's stock in the live `{products, inventory, ...}` shape
    dietInventory: () => ({ read: async () => (await (await A('grocery')).dietInventory()).read(), write: async (g) => (await (await A('grocery')).dietInventory()).write(g) }),
    // Chores: its grocery port, free slots and the heavy-day question. (Its own AUT-004 needs `routines`: left out, the Automations engine runs it through Schedule.)
    chores: () => ({ grocery: { add: call('grocery', 'addLines'), remove: call('grocery', 'removeLines'), onList: call('grocery', 'listed') }, freeSlots: call('schedule', 'freeSlots'), training: { isHeavyDay: call('training', 'isHeavyDay') } }),
    // To-Do: reads only. Paying a bill (AUT-011) and ticking a block (AUT-005) are rules of the Automations engine, so `pay`, `unpay` and `setBlock` are not handed over.
    todo: () => ({
      budget: { bill: call('budget', 'bill'), overdue: call('budget', 'overdue') },
      schedule: { blocks: call('schedule', 'blocks'), freeSlots: async (d) => (await (await A('schedule')).freeSlots(d)).map((s) => ({ date: d, ...s })), moveBlock: call('schedule', 'moveBlock') },
      grocery: { trip: async () => { const t = await (await A('grocery')).trip(); return { week: t.week, date: h.today(), lines: t.stores.flatMap((s) => s.items.map((name) => ({ name, store: s.name }))) }; } },
      pantry: { names: call('grocery', 'pantryNames') },
    }),
    // Schedule: the apps whose items sit under a block, and the training pattern
    schedule: () => ({ clock: clockPort(h), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, calendar: () => h.engine('calendar'), ...(h.notify ? { notify: scheduleNotify(h) } : {}), apps: {
      tasks: { forBlock: call('todo', 'forBlock'), tick: call('todo', 'tick'), timed: call('todo', 'timed'), unplaced: call('todo', 'unplaced'), get: call('todo', 'get'), edit: call('todo', 'edit'), remove: call('todo', 'remove'),
        // "Fit it in": the task gets that day and time, so it is drawn in the slot; the token takes it back
        fit: async (id, { date, start }) => { const r = await (await A('todo')).edit(id, { due: date, dueTime: String(Math.floor(start / 60)).padStart(2, '0') + ':' + String(start % 60).padStart(2, '0') }); if (!r.ok) throw new Error('Task not placed'); return r; },
        unfit: async (token) => { if (token && token.undo) await token.undo(); },
        add: async ({ title, date, blockId, minutes }) => { const b = blockId && (await (await A('schedule')).blocks(date)).find((x) => x.id === blockId); return (await (await A('todo')).add({ title, due: date, est: minutes || 0, blockRefs: blockId ? [{ label: b ? b.label : '', blockId }] : [] })).id; } },
      chores: { forBlock: call('chores', 'forBlock'), tick: call('chores', 'tick'), add: async (v) => (await (await A('chores')).add(v)).id, remove: call('chores', 'remove') },
      diet: { forBlock: call('diet', 'forBlock'), tick: call('diet', 'tick') },
    }, sources: [{ id: 'chores', app: 'chores', label: 'Chores', items: call('chores', 'sourceItems') }] }),
    // To-Do's Up next: other apps' items and how to act on one
    upNextSources: () => ({ notes: { items: async () => (await h.engine('notes')).upNext(), act: async (it) => { const r = await (await h.engine('notes')).tick(it.listId, it.ref); return { ok: !!r, undo: r ? r.undo : undefined }; } }, chores: { items: call('chores', 'upNext'), act: async (it) => { const r = await (await A('chores')).tick(it.ref, true); return { ok: r.ok, undo: r.undo }; } }, budget: { items: call('budget', 'upNext'), act: async (it) => { const r = await (await A('budget')).pay(it.ref); return { ok: r.ok, message: r.message, undo: r.undo }; } } }),
    // Clock: the blocks and tasks it offers to focus on, a block it ticks, a finished focus session told to Pledge and To-Do
    clock: () => ({ schedule: { blocks: async (d) => (await (await A('schedule')).blocks(d || h.today())).map((b) => ({ ...b, activity: b.label })), tick: call('schedule', 'tick') }, todo: { openTasks: async () => (await (await A('todo')).list()).filter((t) => !t.done), focusMinutes: call('todo', 'focusMinutes') }, pledge: { focus: call('pledge', 'focus') },
      // the morning brief's events (as Today's brief reads them): the day's own timed events, lite
      calendar: { events: async (d) => { const E = await h.engine('calendar'); await E.load(); await E.ready(); return (await E.range(d || h.today(), d || h.today(), { own: true, lite: true })).filter((i) => i.src === 'event' && !i.deleted).map((i) => ({ id: i.id, title: i.title, t: i.t, allDay: i.t == null })); } },
      // the brief's weather: what Today's weather line last read (features/today/weather.js keeps it on the device), never a new request; nothing while weather
      // is switched off or nothing was read. The reading now only if under 2 hours old; today's high and rain from the forecast kept with it.
      weather: { today: async () => {
        const set = await h.store.get({ kind: 'settings', id: 'weather' }).catch(() => null); if (set && set.on === false) return null;
        const k = h.kv ? await h.kv.get('weather.peek.v1.0').catch(() => null) : null; if (!k || !k.data) return null;
        const day = (k.data.days || []).find((x) => x && x.date === h.today()), fresh = k.data.current && h.now() - k.at < 2 * 3600000; if (!day && !fresh) return null;
        const [{ codeOf }, R] = await Promise.all([import('../today/weather-codes.js'), import('../../core/region/region.js')]), c = k.data.current;
        return { now: fresh && Number.isFinite(c.tempC) ? R.tempText(c.tempC) : '', words: fresh ? codeOf(c.code)[1] : day && day.code != null ? codeOf(day.code)[1] : '', high: day && Number.isFinite(day.maxC) ? R.tempText(day.maxC) : '', rain: day && Number.isFinite(day.rainPct) ? day.rainPct : null };
      } } }),
    // Training's Diet numbers: [eaten, target]
    trainingDiet: async () => { const d = await A('diet'), t = await d.totals(h.today()), g = await d.targetsFor(h.today()); return g ? { kcal: [Math.round(t.calories || 0), g.kcal], protein: [Math.round(t.protein || 0), g.protein] } : null; },
    // Grocery's Cook: Diet as Cook reads it
    cookDiet: () => ({ state: call('diet', 'state'), logMine: call('diet', 'logMine'), logPartner: call('diet', 'logPartner'), askPartner: call('diet', 'askPartner'), undoMine: call('diet', 'undoMine'), saveCookedWeight: call('diet', 'saveCookedWeight'), mealCreate: call('diet', 'mealCreate'), mealPeople: call('diet', 'mealPeople'), addRecipe: call('diet', 'addRecipe'), removeRecipe: call('diet', 'removeRecipe') }),
    // Grocery's automations: Budget, To-Do and Schedule as `io`
    groceryIo: () => ({ budget: { addExpense: async (x) => (await (await A('budget')).addExpense(x)).id, removeExpense: call('budget', 'removeExpense') }, tasks: { add: async (x) => (await (await A('todo')).add(x)).id, remove: call('todo', 'remove') }, schedule: { show: call('schedule', 'show'), remove: call('schedule', 'unshow') } }),
    // Calendar's ports: tasks, chores, routine blocks and deadlines, from the other apps' adapters
    calendar: () => ({ alerts: calendarAlerts(h), tasks: { list: call('todo', 'list') }, chores: { list: call('chores', 'list') },
      routine: { blocks: async (d) => (await (await A('schedule')).blocks(d)).map((b) => ({ activity: b.label, start: b.start, end: b.end })),
        range: async (from, to) => (await (await A('schedule')).blocksRange(from, to)).map((b) => ({ date: b.date, activity: b.label, start: b.start, end: b.end })) },
      deadlines: { list: async (from, to) => { const days = Math.max(1, Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5) + 1); return (await (await A('budget')).billsDue(days)).filter((b) => b.due >= from && b.due <= to).map((b) => ({ id: 'bill:' + b.id, app: 'budget', title: b.name, date: b.due, sub: String(b.amount) })); } } }),
    // Diet widget ports
    dietPorts: () => ({ grocery: { listed: call('grocery', 'listed'), addLines: call('grocery', 'addLines'), removeLines: call('grocery', 'removeLines') }, todo: { add: async (t) => (await A('todo')).add(typeof t === 'string' ? { title: t } : t), remove: call('todo', 'remove') },
      water: { add: call('water', 'add') },                                             // turns on the Water card's "Add 250 ml" button (D5)
      blocks: call('schedule', 'blocks'),                                               // a meal can be linked to Schedule blocks
      people: async () => h.people().map((id) => ({ id, name: h.nameOf(id) })) }),      // Diet's household allergies: who is who
  };
}

// Schedule's reminders and banner, through the one Notifications engine (fetched on first use; the banner's inbox is empty until then)
function scheduleNotify(h) {
  let n = null; const get = async () => (n = await h.notify());
  return { submit: async (x) => (await get()).submit(x), tick: async () => (await get()).tick(), act: async (...a) => (await get()).act(...a), inbox: () => (n ? n.inbox() : []) };
}

// Calendar's alerts go through the shell's one delivery (notify-host channels: the phone's plugin, else a `reminders` record the server sends).
// The id carries the moment, so a moved event makes a new record and the old one is cancelled.
function calendarAlerts(h) {
  let made = null;
  const channel = () => made || (made = Promise.all([import('../../engines/notify/index.js'), import('./notify-host.js'), import('../../engines/calendar/zones.js')]).then(([N, host, Z]) => ({ delivery: N.createDelivery(host.channelsFor(h, N)), Z })));
  const idOf = (x) => ('cal-' + String(x).replace(/[^\w-]+/g, '-')).slice(0, 64);
  return {
    async schedule(list) { if (!list.length) return { ok: true }; const { delivery, Z } = await channel(); for (const r of list) await delivery.schedule({ id: idOf(r.id), fireAt: Z.zonedToEpoch(r.date, r.time, r.tz || h.tz), title: r.title, body: r.body, urgent: false, bundle: false, items: [], actions: [], link: '#calendar', tag: idOf(r.id) }); return { ok: true }; },
    async cancel(ids) { if (!ids.length) return { ok: true }; const { delivery } = await channel(); for (const id of ids) await delivery.cancel(idOf(id)); return { ok: true }; },
  };
}

// Schedule's focus pill and Focus buttons: the Clock owns the session, and its engine is loaded the first time it is asked for
function clockPort(h) {
  let C = null, p = null; const load = () => p || (p = h.engine('clock').then((e) => (C = e), (err) => { p = null; throw err; }));
  const run = (name) => async (...a) => (await load())[name](...a);
  return { focus: () => { if (C) return C.focus(); load().catch(() => {}); return null; }, startFocus: run('startFocus'), pauseFocus: run('pauseFocus'), resumeFocus: run('resumeFocus'), endFocus: run('endFocus') };
}
