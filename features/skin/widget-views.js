// The Skin widget bodies, S / M / L / Wide / Tall (widget-views-core.js, widget-views-wide.js), drawn from the model exactly as the approved mockup (design/widgets/skin.html) does.
// The full widget and the sheets import from here; the peek imports the core, and the wide file only for Wide and Tall.
import { widgetBody as body } from './widget-views-core.js';
import * as X from './widget-views-wide.js';
import * as R from './widget-views-rows.js';
export * from './widget-views-core.js';
export * from './widget-views-rows.js';
export { reactChips, map28, prodLine } from './widget-views-wide.js';
export const widgetBody = (m, size, look, kind) => body(m, size, look, kind, X, R);
