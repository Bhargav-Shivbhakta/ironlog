// The events of a subscribed calendar (already read and cached) in a window, as items. Kept apart from subs.js: drawing them needs no file reader.
import { items as expandItems } from './expand.js';

export function feedItems(cal, rec, from, to, o = {}) { if (!rec || !rec.events) return []; return rec.events.flatMap((e, i) => expandItems({ ...e, id: cal.id + '#' + i }, from, to, o)).map((i) => ({ ...i, id: i.id, src: 'sub', cal: cal.id, sub: cal.name, readOnly: true, color: cal.color || null, who: 'both' })); }
