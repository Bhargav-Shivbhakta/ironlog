// The Pledge automations for the shared Automations engine (engines/automations): each rule has a mode (Do it, Ask me, Off) and one Undo.
//   AUT-044    A pledge ticks itself when its linked app says so (and unticks if the app takes it back)           default Do
//   PLG-AUT-1  Quit pledges are kept at night unless you marked a slip                                           default Do
//   PLG-AUT-2  A rest day is offered after a missed day (a few a month, the streak keeps going)                  default Ask
//   PLG-AUT-3  A rest day is offered when Schedule shows travel or Training says recovery                        default Ask
//   PLG-AUT-4  A last-chance block is added to Schedule                                                          default Ask
//   PLG-AUT-5  A broken pledge adds the small task you chose (Chores, Schedule or To-Do)                         default Ask
//   PLG-AUT-6  The prize is reserved in Budget when the pledge starts                                            default Ask
//   PLG-AUT-7  Your supporter gets a nudge after the second miss                                                 default Ask (a sent message cannot be unsent, so it is never Do)
//   PLG-AUT-8  Reminders only when it is not done, at your usual time                                            default Do
//   PLG-AUT-9  A pledge is suggested from a goal you set elsewhere                                               default Ask
//   PLG-AUT-10 The weekly "what worked" line (show)                                                              default On
// rules(engine, {notify?}) -> the list for `automations.register(...)`. Rules never import another app: they use the engine's ports.
const EVENTS = ['tick.changed', 'block.ticked', 'workout.finished', 'cardio.saved', 'checkin.saved', 'water.logged', 'chore.done', 'task.done', 'skin.stepTicked', 'meal.logged', 'focus.ended', 'time.dayChanged'];
const TIME = { when: { time: true }, time: true };
const undoAll = (fns) => async () => { for (const f of fns.slice().reverse()) if (f) await f(); };
const keep = (r) => (r && !r.error ? r : null);

export function rules(e, { notify = null } = {}) {
  return [
    { id: 'AUT-044', app: 'pledge', kind: 'do', title: 'Pledge ticks itself', does: 'Ticks a pledge when the app behind it says it is done.', undoText: 'Unticks those days', when: EVENTS, modes: ['do', 'off'], default: 'do', input: () => ({}),
      async plan() { const r = await e.syncLinked({ dry: true }); if (!r.changed.length) return null; const n = r.changed.reduce((s, x) => s + x.added.length, 0), m = r.changed.length; return { ref: r.changed.map((x) => x.id).join(','), text: n ? 'Ticked ' + n + (n === 1 ? ' day' : ' days') + ' on ' + m + (m === 1 ? ' pledge' : ' pledges') : 'Updated ' + m + (m === 1 ? ' pledge' : ' pledges'), data: {} }; },
      async apply() { const r = await e.syncLinked(); return r.changed.map((x) => x.undo); }, undo: (tok) => undoAll(tok)() },
    { id: 'PLG-AUT-1', app: 'pledge', kind: 'do', title: 'Quit pledges are kept at night', does: 'A "no" pledge is kept every day without a slip.', undoText: 'Removes those ticks', ...TIME, modes: ['do', 'off'], default: 'do', input: () => ({}),
      async plan() { const n = e.list().filter((p) => p.quit && !p.claimed).length; if (!n) return null; const v = e.list().filter((p) => p.quit && !p.claimed).some((p) => Object.keys(e.view(p).log).some((d) => !(p.log || {})[d])); return v ? { ref: 'quit', text: 'Quit pledges kept for the days without a slip', data: {} } : null; },
      async apply() { const r = await e.nightTick(); return r.changed.map((x) => x.undo); }, undo: (tok) => undoAll(tok)() },
    { id: 'PLG-AUT-2', app: 'pledge', kind: 'ask', title: 'A rest day after a miss', does: 'Offers a rest day for a missed day. The streak keeps going.', undoText: 'Takes the rest day back', ...TIME, default: 'ask', input: () => ({}),
      plan() { const o = e.offers().rest[0]; return o ? { ref: o.id + ':' + o.date, text: o.title + ' was missed. Use a rest day? ' + o.left + ' left.', data: { id: o.id, date: o.date } } : null; },
      async apply(d) { const r = await e.rest(d.id, d.date); if (r.error) throw new Error(r.message); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-3', app: 'pledge', kind: 'ask', title: 'A rest day for travel or recovery', does: 'Offers a rest day when you travel or Training says to rest.', undoText: 'Takes the rest day back', ...TIME, default: 'ask', needs: [], input: () => ({}),
      async plan() { const o = (await e.smartRest())[0]; return o ? { ref: o.id + ':' + o.date, text: o.why + ' Rest ' + o.title + ' today?', data: { id: o.id, date: o.date } } : null; },
      async apply(d) { const r = await e.rest(d.id, d.date); if (r.error) throw new Error(r.message); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-4', app: 'pledge', kind: 'ask', title: 'A last-chance block in Schedule', does: 'Adds a short block so today can still count.', undoText: 'Removes the block', ...TIME, default: 'ask', input: () => ({}),
      plan() { const o = e.offers().last[0]; return o ? { ref: o.id + ':last', text: o.text + '. Add 40 minutes to Schedule?', data: { id: o.id } } : null; },
      async apply(d) { const r = await e.lastChanceBlock(d.id); if (r.error) throw new Error(r.message); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-5', app: 'pledge', kind: 'ask', title: 'A small task when a pledge is broken', does: 'Adds the task you chose, due tomorrow.', undoText: 'Removes the task', ...TIME, default: 'ask', input: () => ({}),
      plan() { const p = e.list().find((x) => x.forfeit && x.forfeit.title && !x.forfeit.ref && e.calc(x).status === 'failed'); return p ? { ref: p.id, text: p.title + ' did not work out. Add "' + p.forfeit.title + '"?', data: { id: p.id } } : null; },
      async apply(d) { const r = await e.runForfeit(d.id); if (r.error) throw new Error(r.message || 'No task added'); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-6', app: 'pledge', kind: 'ask', title: 'Reserve the prize in Budget', does: 'Sets the prize money aside when the pledge starts.', undoText: 'Gives it back to Budget', ...TIME, default: 'ask', needs: ['budget'], input: () => ({}),
      plan() { const p = e.list().find((x) => x.prize && x.prize.amount > 0 && !(x.budget && x.budget.ref) && !x.claimed); return p ? { ref: p.id, text: 'Set aside ' + p.prize.amount + ' for ' + (p.prize.name || 'the prize') + '?', data: { id: p.id } } : null; },
      async apply(d) { const r = await e.reserve(d.id); if (r.error) throw new Error(r.message || 'Not reserved'); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-7', app: 'pledge', kind: 'remind', title: 'Nudge my supporter after two misses', does: 'Sends one short message to your supporter.', undoText: 'Cannot be unsent, so it always asks first', ...TIME, modes: ['ask', 'off'], default: 'ask', input: () => ({}),
      plan() { const o = e.offers().nudge[0]; return o ? { ref: o.id + ':nudge', text: 'Tell your supporter about ' + o.title + '?', data: { id: o.id } } : null; },
      async apply(d) { await e.nudge(d.id); return null; }, undo: async () => {} },
    { id: 'PLG-AUT-8', app: 'pledge', kind: 'remind', title: 'Reminders only when it is not done', does: 'Reminds you at your usual time, never when it is ticked.', undoText: 'Cancels today\'s reminders', ...TIME, modes: ['do', 'off'], default: 'do', input: () => ({}),
      plan() { if (!notify) return null; const n = e.notices(); return n.length ? { ref: 'remind:' + e.today(), text: n.length + (n.length === 1 ? ' reminder' : ' reminders') + ' set for today', data: {} } : null; },
      async apply() { const sent = e.notices(); for (const x of sent) await notify.submit(x); return sent.map((x) => x.ref); }, async undo(refs) { for (const r of refs || []) if (notify && notify.resolve) await notify.resolve('pledge', r); } },
    { id: 'PLG-AUT-9', app: 'pledge', kind: 'ask', title: 'A pledge from a goal', does: 'Suggests a pledge for a goal you set in Training, Diet, Water or Skin.', undoText: 'Deletes the pledge', ...TIME, default: 'ask', input: () => ({}),
      async plan() { const g = (await e.goalProposals())[0]; return g ? { ref: 'goal:' + (g.src ? g.src.type : g.title), text: 'Make "' + g.title + '" a pledge?', data: { g } } : null; },
      async apply(d) { const r = await e.add({ ...d.g, start: e.today() }); if (r.error) throw new Error(r.message); return r.undo; }, undo: (u) => u() },
    { id: 'PLG-AUT-10', app: 'pledge', kind: 'show', title: 'The weekly "what worked" line', does: 'Shows one friendly line on Sunday.', undoText: 'Turn it off', default: 'on' },
  ];
}
