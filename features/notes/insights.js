// Notes insight cards from engines/insights: K5 "Are my pinned notes piling up?" (the one standard Notes card in analytics-ten.md). Locked notes are never counted or read.
import { createInsights, DEFS } from '../../engines/insights/index.js';
import { notesInput } from '../../engines/insights/adapters/day.js';

export async function notesInsights(engine, { bus, today }) {
  const k5 = DEFS.find((d) => d.id === 'K5'); if (!k5) return [];
  const eng = createInsights([k5], bus ? { bus } : {}), heads = engine.heads().filter((h) => !h.locked).map((h) => ({ id: h.id, pin: !!h.pin, deleted: false }));
  const run = eng.run({ notes: notesInput(heads) }, { today: today(), viewer: 'me', owner: 'me', levelOf: () => 'view' });
  return run.filter((c) => !c.needs);
}
