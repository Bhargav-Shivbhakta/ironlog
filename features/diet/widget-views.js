// The widget bodies S, M, L, Wide, Tall: ported from design/widgets/diet.html (bodyS ... bodyT) onto the model's view (model.js).
// Two files so the phone's first paint loads only the first: widget-views-core.js (S, M, L and the helpers every size shares), widget-views-wide.js (Wide, Tall), widget-views-single.js ("Ring: single").
import { BODIES_CORE } from './widget-views-core.js';
import { BODIES_WIDE } from './widget-views-wide.js';
import './widget-views-single.js';
import './widget-views-ring.js';
import { needFor, needRow, banLine } from './widget-views-pan.js';
export * from './widget-views-core.js';
export * from './widget-views-wide.js';
export * from './widget-views-pan.js';
// the low-stock line, the faster-pace line and the training-day offer come from outside the day: added here, so the peek (which calls the bodies directly) leaves them out
export function widgetBody(v, size, look) { if (!v) return ''; if (v.pan === undefined) v = { ...v, pan: '', needRow: needRow(needFor(v)), ban: banLine(v) }; /* the low-stock need is said in its meal's row (needFor) */ return size === 'S' ? BODIES_CORE.S(v, look) : size === 'M' ? BODIES_CORE.M(v) : size === 'L' ? BODIES_CORE.L(v) : size === 'W' ? BODIES_WIDE.W(v) : BODIES_WIDE.T(v); }
