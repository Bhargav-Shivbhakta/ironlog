// The laptop-only part of the Training peek (features/training/peek.js): what the Wide and Tall bodies add to the first screen (their views, the streak, the goals and the devices,
// read through the same read engine). The peek imports this file only when a Wide or Tall widget is drawn, so a phone's first paint never carries it.
import * as X from './widget-views-wide.js';
import { goalReads } from '../../engines/training/read-goals.js';
import { extrasOf } from './model-extras.js';
import { moreReads } from '../../engines/training/read-more.js';

// h: the hub; R: the read engine (createRead), which gets the extra reads; deps: the reader's deps, which get the ports and the diet shim; profile: the base profile
export async function widePeek(h, R, deps, profile) {
  Object.assign(R, moreReads({ store: h.store, today: h.today, lifts: R.lifts }));
  Object.assign(R, goalReads({ store: h.store, today: h.today }));
  if (h.loadPorts) await h.loadPorts();
  Object.assign(deps, h.ports && h.ports.training, { diet: h.shims && h.shims.trainingDiet });
  return { X, withExtras: extrasOf({ engine: R, deps, today: h.today, profile }).all };
}
