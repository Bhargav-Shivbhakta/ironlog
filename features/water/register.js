// The one entry point the Today door calls: registers the real Water widget in the registry, replacing the placeholder.
//   const w = await registerWater({ registry, bus, today, nowMin, kv, engine? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes its own engine
// (createWater({store, bus, today, nowMin, call, place, partnerUid})). `call` = the server adapters (README "Server contract").
import { installWater } from './widget.js';
import { createDevWater } from './dev.js';
import { createFriends } from '../../engines/water/friends.js';

// social: {me, meName, members: () => [{uid, name}], circles: () => circle port, client?} — absent = no Friends data beyond my own row
export async function registerWater({ registry, bus, today, nowMin, kv = null, engine = null, store = null, call = null, look, notify = null, social = null, seed = true }) {
  const dev = engine ? null : await createDevWater({ bus, today, nowMin, call, seed });
  const st = store || (dev && dev.store), s = social || (dev && dev.social), eng = engine || dev.engine;
  const client = s && (s.client || (s.call ? (await import('../../engines/notes/adapters.js')).createCircleClient({ call: s.call, app: 'water' }) : null));
  const friends = s && st ? createFriends({ store: st, today, me: () => s.me, meName: () => s.meName, members: s.members, goal: (d) => eng.goal(d), port: s.circles || (() => null), client, target: () => eng.state().challengeDays }) : null;
  const widget = installWater({ store: st, friends, bus, engine: eng, registry, today, kv, look, notify });
  return { widget, engine: eng, friends, dev };
}
