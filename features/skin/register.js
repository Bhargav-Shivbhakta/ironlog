// The one entry point the Today door calls: registers the real Skin widget (and the small streak widget) in the widget registry.
//   const w = await registerSkin({ registry, bus, today, hhmm, kv, engine?, services?, training?, external?, ref })
// With no `engine` (the dev build) it makes an in-memory one with made-up data (dev.js). With a real one the door passes its own createSkin(...).
// Insight cards for Skin (improving, new product, routine, the trigger finder) come from the Insights engine and are shown in the app's Insights tab: w.app.A.cards.
// Nothing else is registered anywhere: features/today/catalog.js is not touched.
import { installSkin } from './widget.js';
import { createDevSkin } from './dev.js';
import { createModel } from './model.js';
import { createApp } from './model-app.js';

export async function registerSkin({ registry, bus, today, hhmm = () => '21:40', kv = null, engine = null, services = null, training = null, external, ref, look, dev: devOpts = {} }) {
  const dev = engine ? null : await createDevSkin({ bus, today, hhmm, kv: kv || undefined, ref, ...devOpts });
  const model = dev ? dev.model : createModel({ engine, today, hhmm, kv, training: training && training.weight ? training : null });
  const svc = dev ? dev.services : services;
  if (!dev) await model.load();
  const app = dev ? dev.app : createApp({ model, services: svc, training, external });
  if (!dev) await app.load();
  const widget = installSkin({ model, app, registry, look, services: svc });
  if (typeof window !== 'undefined') window.__skin = { widget, model, app, engine: model.E };
  return { widget, model, app, engine: model.E, dev };
}
