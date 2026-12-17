// Insights engine: declarative definitions + the runner. No UI, no store reads (the caller hands in plain series; see README).
import { createInsights } from './engine.js';
import { TRAINING } from './defs/training.js';
import { DIET } from './defs/diet.js';
import { CROSS } from './defs/cross.js';
import { pairDef, dataCheck } from './custom.js';
import { CATALOG } from './catalog.js';

export const DEFS = [].concat(TRAINING, DIET, CROSS);
export const createStandard = (opts) => createInsights(DEFS, opts);
// a saved custom insight is one more definition; it never leaves the person's own device or account
export const customDef = (spec, catalog = CATALOG) => pairDef(Object.assign({}, spec, { cross: false }), catalog);
export { createInsights, pairDef, dataCheck, CATALOG };
export { lint } from './wording.js';
export { mayView } from './privacy.js';
