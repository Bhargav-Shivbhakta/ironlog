// Guided programmes: a few pledges in order, each a little harder. The person starts step 1; when it is kept, the next step is offered. Words are plain, no health claims.
const step = (title, length, extra = {}) => ({ title, length, misses: Math.max(1, Math.round(length / 7)), ...extra });
const own = (title, length, extra) => step(title, length, { kind: 'own', ...extra }), linked = (title, length, src) => step(title, length, { kind: 'linked', src });
export const PROGRAMMES = [
  { id: 'move', title: 'Move more', steps: [linked('Walk 5,000 steps', 7, { type: 'steps', min: 5000 }), linked('Walk 7,500 steps', 14, { type: 'steps', min: 7500 }), linked('Walk 10,000 steps', 21, { type: 'steps', min: 10000 })] },
  { id: 'evening', title: 'Wind down', steps: [own('No phone in bed', 7), own('Lights out by 23:00', 14), linked('Sleep 7 hours', 21, { type: 'sleep', hours: 7 })] },
  { id: 'focus', title: 'Deep work', steps: [linked('Focus 25 minutes', 7, { type: 'focus', minutes: 25 }), linked('Focus 60 minutes', 14, { type: 'focus', minutes: 60 }), linked('Focus 120 minutes', 21, { type: 'focus', minutes: 120 })] },
  { id: 'home', title: 'Tidy home', steps: [own('Ten minutes of tidying', 7), own('Make the bed and clear the table', 14), linked('Every chore due, done', 21, { type: 'chores_all' })] },
  { id: 'read', title: 'Read every day', steps: [own('Read 5 pages', 7), own('Read 10 pages', 14), own('Read 20 pages', 30)] },
];
export const stepFields = (id, n) => { const p = PROGRAMMES.find((x) => x.id === id), s = p && p.steps[n]; return s ? { ...s, mode: 'days', programme: { id, step: n } } : null; };
// pledges: [{programme, status}] -> per programme: the step reached and what can be started now
export function state(pledges) {
  return PROGRAMMES.map((p) => {
    const mine = pledges.filter((x) => x.programme && x.programme.id === p.id), open = mine.find((x) => x.status === 'active'), done = Math.max(-1, ...mine.filter((x) => x.status === 'earned' || x.status === 'claimed').map((x) => x.programme.step));
    return { id: p.id, title: p.title, steps: p.steps.length, done: done + 1, running: open ? open.programme.step : null, next: open || done + 1 >= p.steps.length ? null : done + 1, nextTitle: p.steps[Math.min(done + 1, p.steps.length - 1)].title };
  });
}
