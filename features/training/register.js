// The one entry point the Today door uses: registers the Training widget (S/M/L, Wide, Tall) and its sheets in the widget registry.
// deps: {model, registry, who, look?, engine, today}. Returns {refresh, show, acts, dispose}.
import { installTraining } from './widget.js';
export const registerTraining = (deps) => installTraining(deps);
