// The widget bodies S, M, L, Wide, Tall, ported from design/widgets/water.html (APP.W and its helper functions) onto the engine's numbers.
// Two files so the phone's first paint loads only the first: views-core.js (S, M, L and the helpers every size shares), views-wide.js (Wide, Tall, the 30-day chart).
import { BODIES_CORE } from './views-core.js';
import './notes-lines.js';
import { bodyM, bodyL } from './views-l.js';
import { BODIES_WIDE } from './views-wide.js';
export * from './views-core.js';
export * from './views-l.js';
export * from './views-wide.js';
export const widgetBody = (v, size, look) => ({ ...BODIES_CORE, M: bodyM, L: bodyL, ...BODIES_WIDE }[size] || bodyL)(v, look);
