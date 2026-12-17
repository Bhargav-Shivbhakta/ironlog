// Insights engine: declarative definitions + the runner. No UI, no store reads (the caller hands in plain series; see README).
import { createInsights } from './engine.js';
import { TRAINING } from './defs/training.js';
import { DIET } from './defs/diet.js';
import { CROSS } from './defs/cross.js';
import { CROSS2 } from './defs/cross2.js';
import { DIET2 } from './defs/diet2.js';
import { BUDGET } from './defs/budget.js';
import { HOME } from './defs/home.js';
import { SLOTS } from './defs/slots.js';
import { OTHER } from './defs/other.js';
import { pairDef, dataCheck } from './custom.js';
import { CATALOG } from './catalog.js';

// the apps whose data a cross card uses, so it also shows on those apps' Insights tabs
const APPS = { X1: ['training', 'clock'], X2: ['diet', 'training'], X3: ['diet', 'training'], X4: ['skin', 'clock'], X5: ['water', 'training'], X6: ['budget', 'diet'], X7: ['grocery', 'diet'], X8: ['chores', 'training'], X9: ['clock', 'todo'], X10: ['pledge', 'clock'] };
export const DEFS = [].concat(TRAINING, DIET, DIET2, CROSS, CROSS2, SLOTS, BUDGET, HOME, OTHER).map((d) => (APPS[d.id] ? Object.assign(d, { apps: APPS[d.id] }) : d));
export const createStandard = (opts) => createInsights(DEFS, opts);
// a saved custom insight is one more definition; it never leaves the person's own device or account
export const customDef = (spec, catalog = CATALOG) => { const d = pairDef(Object.assign({}, spec, { cross: false }), catalog); d.apps = [catalog[spec.first].app, catalog[spec.second].app]; return d; };
export { recap, isRecapDay } from './recap.js';
export { rank, LAYOUT } from './rank.js';
export { createInsights, pairDef, dataCheck, CATALOG };
export { lint } from './wording.js';
export { mayView } from './privacy.js';
