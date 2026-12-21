// The Training widget bodies S / M / L / Wide / Tall (widget-views-core.js, widget-views-wide.js), ported from design/widgets/training.html onto the model (model.js).
// The full widget and the sheets import from here; the peek imports the core, and the wide file only for Wide and Tall.
import { widgetBody as body } from './widget-views-core.js';
import * as X from './widget-views-wide.js';
export * from './widget-views-core.js';
export { exList, goalsRow, bodyW, bodyT } from './widget-views-wide.js';
export const widgetBody = (m, size, look) => body(m, size, look, X);
