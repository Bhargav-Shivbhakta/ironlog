// The Training peek's read path (features/training/peek.js): today's state built from the store with the read engine, when there is no state of today kept on the
// device (peek-snap.js). The same reads as before: the full model's state for the first screen (model-read.js on engines/training/read.js).
import { trainingReaders } from './model-read.js';
import { createRead } from '../../engines/training/read.js';
import { baseProfile } from './profile.js';

// h: the hub; wide: Wide or Tall (their views, extra reads and rules: peek-wide.js); style(c, file) brings a stylesheet in; returns {S, W}
export async function readPeek(h, wide, c, style) {
  const t = h.today(), R = createRead({ store: h.store, today: h.today, kv: h.kv }), deps = { store: h.store, profileId: h.me(), partnerStreak: async () => null }, units = {};
  const W = wide ? await (await Promise.all([import('./peek-wide.js'), style(c, 'training-wide')]))[0].widePeek(h, R, deps, baseProfile(t)) : null;
  const S = await trainingReaders({ engine: R, deps, kv: h.kv, today: h.today, now: h.now, profile: baseProfile(t), units, light: true }).readState({ withExtras: W && W.withExtras });
  return { S, X: W && W.X };
}
