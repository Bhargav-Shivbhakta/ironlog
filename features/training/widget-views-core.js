// The widget bodies S, M and L (and the shared pieces: the logger, the saved view, the rest-day view); Wide and Tall are in widget-views-wide.js. Ported from design/widgets/training.html (bodyS ... bodyT) onto the model (model.js).
// Each size is its own file (widget-views-s.js, -m.js, -l.js, on widget-views-base.js) so the peek loads only the size on screen; this file puts them together for the full widget and the tests.
import { bodyS } from './widget-views-s.js';
import { bodyM } from './widget-views-m.js';
import { bodyL } from './widget-views-l.js';
export { setNo, plan, headTools } from './widget-views-base.js';
export { tile, bodyS } from './widget-views-s.js';
export { bodyM } from './widget-views-m.js';
export { logger, doneView, restView, bodyL } from './widget-views-l.js';
// X: the Wide/Tall module (widget-views-wide.js), needed for those two sizes only
export function widgetBody(m, size, look = 'precision', X = null) { return size === 'S' ? bodyS(m, look) : size === 'M' ? bodyM(m) : size === 'L' ? bodyL(m) : X.bodyWT(m, size); }
