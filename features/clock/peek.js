// First-paint peek for Clock (docs/briefs/peek-brief.txt): the widget's first screen is the last real drawing, kept in the device store by widget.js (PEEK_KEY), so it is pixel-identical to
// the widget. Nothing of the engine, the views or the sheets is imported. Only the clock's own text is made fresh (data-live="clock": the time now, in the saved zone). A drawing that
// shows anything else that ticks (a timer, a focus session, the stopwatch, a city's time), another day, or a 12-hour clock is not used: the full widget draws instead (no peek registered).
// The full Clock loads on idle or on the first tap (lazy.js `peeks`, c.ensure; taps are held and replayed once on the same control, c.hold).
import { fit } from './fit.js';
export const PEEK_KEY = 'clk.peek.v1';
const wait = '<p class="widget-sub">Opening Clock\u2026</p>';
const time = (zone, ms) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(/^0/, '');
export async function peek(h, reg, c = {}) {
  let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
  if (!snap || snap.date !== h.today() || snap.use24 === false || !snap.sizes) return;       // the full widget draws it
  try { time(snap.zone, h.now()); } catch { return; }                                        // an unknown zone: the full widget draws it
  const style = c.styled ? c.styled('features/clock/clock.css') : Promise.resolve();
  reg.register({ type: 'clock', app: 'clock', title: 'Clock', icon: 'alarm-clock', async load(size) {
    const hit = snap.sizes[size]; await style; if (!hit || hit.live) return { body: wait };
    requestAnimationFrame(() => requestAnimationFrame(() => fit()));
    return { body: hit.body.replace(/(data-live="clock"[^>]*>)[^<]*/g, '$1' + time(snap.zone, h.now())) };
  } });
  if (c.hold) c.hold('clock', { widget: '.widget[data-type="clock"]', ctl: '[data-act^="ck."]' });      // taps before the full widget are held and replayed on the same control once it is in
}
