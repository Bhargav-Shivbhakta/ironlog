// Which cards show where (analytics-ten.md §2 rule 10 / §6): one per day on Today, a stack in each app, one in a widget.
import { RULES } from './config.js';
import { daysBetween } from '../time/civil.js';
import { isRecapDay } from './recap.js';

// screen sizes follow RULES L-1: compact < 600, medium 600-1023, expanded 1024-1439, large >= 1440
export const LAYOUT = { compact: { max: 6, columns: 1 }, medium: { max: 6, columns: 1 }, expanded: { max: 6, columns: 2 }, large: { max: 6, columns: 2 } };
const score = (c) => (c.confidence === 'ok' ? 1 : 0) + (c.strength || 0);
const cmp = (a, b) => score(b.c) - score(a.c) || a.i - b.i;                        // better first; ties keep definition order

// results: engine.run() output; opts: {screen: 'today'|'app'|'widget', app, size, today, shown: {cardId: dateKey}, off: [cardId], recaps: recap() output}
export function rank(results, opts) {
  const { screen, app, size = 'compact', today, shown = {}, off = [], recaps = [] } = opts, hide = new Set(off);
  const cards = results.filter((r) => !r.needs && !hide.has(r.id)), missing = results.filter((r) => r.needs && (!app || r.app === app) && !hide.has(r.id)).map((r) => ({ id: r.id, app: r.app, needs: r.needs }));
  const ordered = (list) => list.map((c, i) => ({ c, i })).sort(cmp).map((x) => x.c);
  if (screen === 'today') {
    if (isRecapDay(today)) { const r = recaps.filter((x) => !x.skipped); if (r.length) return { kind: 'recap', recaps: r, cards: [], why: 'Sunday: your week' }; }
    const todays = cards.filter((c) => shown[c.id] === today);
    if (todays.length) return { kind: 'insight', cards: [todays[0]], why: 'Shown today' };                       // never a second one in the same day
    const fresh = ordered(cards.filter((c) => c.cross && (shown[c.id] == null || daysBetween(shown[c.id], today) >= RULES.rank.repeatDays)));
    return { kind: 'insight', cards: fresh.slice(0, 1), why: fresh.length ? 'Strongest hint' : 'Nothing new today' };
  }
  const mine = cards.filter((c) => c.app === app || (c.cross && c.apps.includes(app)));
  if (screen === 'widget') return { kind: 'insight', cards: ordered(mine).slice(0, 1), missing };
  const L = LAYOUT[size] || LAYOUT.compact;
  return { kind: 'insight', cards: ordered(mine).slice(0, L.max), columns: L.columns, missing };
}
