// Pledge insight cards (P1 to P3 in engines/insights): plain advice first, the numbers behind "Why?". The engine's Pledge input reads old log shapes, so the data
// for P1 to P3 is computed here from the Pledge engine (stats.insightInput) and put in after buildData, like Water does.
import { createStandard } from '../../engines/insights/index.js';
import { loadRecords, buildData } from '../../engines/insights/adapters/index.js';
import { cardHtml } from './cards.js';
export { cardHtml };

const eng = createStandard(), IDS = /^P[123]$/;
export async function insightData(store, today, engine) {
  const rec = await loadRecords(store, today, { kinds: [] }).catch(() => ({})); const data = buildData(rec, { today, me: 'me', partner: null, dateOf: (x) => x });
  data.pledge = engine.insightInput(); return data;
}
export function buildCards(data, today) { try { return eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' }).filter((c) => IDS.test(c.id) && !c.needs); } catch { return []; } }
