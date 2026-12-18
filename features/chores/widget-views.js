// The widget bodies S, M, L, Wide, Tall: ported from design/widgets/chores.html (wS ... wT) onto the model (model.js).
// Two files so the phone's first paint loads only the first: widget-views-core.js (S, M, L and what every size shares), widget-views-wide.js (Wide, Tall, the chore list).
import { BODIES_CORE, emptyBody } from './widget-views-core.js';
import { BODIES_WIDE } from './widget-views-wide.js';
export * from './widget-views-core.js';
export * from './widget-views-wide.js';
export function widgetBody(m, size) {
  if (!m.b) return '';
  if (!m.b.all.length) return emptyBody(m, size);
  return { ...BODIES_CORE, ...BODIES_WIDE }[size](m);
}
