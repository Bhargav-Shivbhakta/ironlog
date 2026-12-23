// The first time a person opens an app with nothing in it yet, its setup questions come first (SPEC §5c; once per person per app, on this device).
// An app with data already (or someone else's day showing) is never interrupted.
import { seen, markSeen } from './setup.js';
import { LOAD } from './registry.js';

export async function maybeSetup(app, ctx) {
  if (!LOAD[app] || seen(app) || ctx.people?.viewing) return false;
  const m = (await LOAD[app]()).SETTINGS; if (!m.setup || !m.fresh) return false;
  const hub = await ctx.hub().catch(() => null); if (!hub) return false;
  let fresh = false; try { fresh = await m.fresh(hub); } catch { fresh = false; }
  if (!fresh) { markSeen(app); return false; }           // someone who already uses the app keeps their own settings
  ctx.router.go('settings', { p: 'setup:' + app }); return true;
}
