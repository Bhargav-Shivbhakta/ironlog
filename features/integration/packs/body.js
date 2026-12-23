// Rules between Diet, Training, Grocery: the plan builds the list (AUT-033) and a workout day raises protein (AUT-040). Their modes have one owner, this engine
// (LAUNCH A16, `copyMode`): Diet's old device values (diet.auto.<id>) are copied here once, then kept as a mirror that Diet's own runner reads.
const rule = (o) => ({ kind: 'do', ...o });
const KEY = (id) => 'diet.auto.' + id;

export function bodyRules(h) {
  const dietMode = (id) => async () => { try { const v = await h.kv.get(KEY(id)); return ['do', 'ask', 'off'].includes(v) ? v : null; } catch { return null; } };
  const dietSet = (id) => async (m) => { try { await h.kv.set(KEY(id), m); } catch { /* memory */ } };
  const flag = (date) => 'diet.td.' + date;
  return [
    // AUT-033: the plan (diary entries planned for the coming days) builds the Grocery list: ingredients minus stock minus what is listed
    rule({ id: 'AUT-033', app: 'diet', title: 'Your meal plan builds the Grocery list', when: ['diary.changed'], needs: ['diet', 'grocery'], default: 'ask', loadMode: dietMode('AUT-033'), legacySet: dietSet('AUT-033'), copyMode: true,
      input: (e) => (e.data && e.data.source === 'local' ? {} : {}),
      async plan(_, ctx) {
        const d = await ctx.a('diet'), g = await ctx.a('grocery'), from = h.today(), to = new Date(Date.parse(from + 'T12:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
        const needs = (await d.planNeeds(from, to)).filter((n) => n.productId); if (!needs.length) return null;
        const rows = await g.fromPlan(needs); if (!rows.length) return null;
        return { ref: 'plan:' + rows.map((r) => r.productId + ':' + r.qty).sort().join(','), text: 'From your meal plan: ' + rows.length + (rows.length === 1 ? ' item' : ' items'), data: { rows } };
      },
      async apply({ rows }, ctx) { return (await (await ctx.a('grocery')).addPlan(rows)).undo; }, undo: async (u) => { if (u) await u(); } }),
    // AUT-040: a training day raises protein (and kcal only for Keep and Gain, never for losing weight: compliance C 2.6.5); asks by default
    rule({ id: 'AUT-040', app: 'diet', title: 'Workout days raise your protein', when: ['workout.finished', 'workout.saved', 'time.dayChanged'], needs: ['diet', 'training'], default: 'ask', loadMode: dietMode('AUT-040'), legacySet: dietSet('AUT-040'), copyMode: true,
      input: () => ({ date: h.today() }),
      async plan({ date }, ctx) {
        if ((await h.kv.get(flag(date))) === 'on') return null;
        const t = await (await ctx.a('diet')).targetsFor(date, { raise: true }); return t && t.raised ? { ref: date, text: t.note, data: { date } } : null;
      },
      // the Diet widget reads its own key (diet.trainday.<date>) for the raised target and its note: write it here, so the card shows what the rule did
      async apply({ date }, ctx) { const t = await (await ctx.a('diet')).targetsFor(date, { raise: true }); await h.kv.set(flag(date), 'on'); await h.kv.set('diet.trainday.' + date, { protein: t.protein, kcal: t.kcal, note: t.note }); return date; },
      undo: async (date) => { await h.kv.set(flag(date), 'off'); await h.kv.set('diet.trainday.' + date, null); } }),
    // AUT-034: the meal plan from the pantry and the budget; Diet runs it (engines/diet/automations.js), its mode lives here
    rule({ id: 'AUT-034', app: 'diet', title: 'A meal plan that uses your pantry and fits your budget', holdOnly: true, default: 'off', needs: ['diet'], loadMode: dietMode('AUT-034'), legacySet: dietSet('AUT-034'), copyMode: true }),
  ];
}
