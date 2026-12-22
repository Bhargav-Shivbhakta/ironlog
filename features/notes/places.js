// Place reminders while the app is open (N-22): one position watch, only when some list has a place; an in-app toast on arriving or leaving (no system notice: only the Notifications engine rings).
import { placeHits } from '../../engines/notes/smart.js';
import { watchPosition } from './device.js';

export function watchPlaces(ctx) {
  const E = ctx.engine, state = new Map(); let off = null, pos = null;
  const check = () => { if (!pos) return; for (const h of placeHits(E.placeReminders(), pos, state)) {
    const left = h.type === 'list' ? E.itemsOf(h.id).filter((i) => !i.done).length : 0, text = (h.place.on === 'leave' ? 'You left ' : 'You are at ') + h.place.name + ': ' + (h.title || 'Untitled') + (left ? ', ' + left + ' left' : '');
    ctx.say(text, null, { action: { label: 'Open', run: () => ctx.show('note', { id: h.id }) } });
  } };
  const sync = () => { const any = E.placeReminders().length > 0; if (any && !off) off = watchPosition((p) => { pos = p; check(); }); else if (!any && off) { off(); off = null; pos = null; state.clear(); } };
  sync(); return { sync, check, stop: () => { if (off) off(); off = null; } };
}
