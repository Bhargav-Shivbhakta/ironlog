// The Automations engine and every app's rules, attached to a hub (hub-core.js). Kept out of the shell's first load: the door imports this after the first screen is drawn.
import { createAutomations } from '../../engines/automations/engine.js';
import { allRules } from './packs/index.js';

export function attachAutomations(h, { bus, store, kv, today, now, owns = () => true, levelOf = () => 'view' }) {
  const auto = createAutomations({ bus, store, kv, today, now, owns, levelOf, adapter: (a) => h.adapter(a) });
  auto.register(allRules(h));
  h.automations = auto;
  h.start = () => { auto.start(); return auto.stop; };
  return h;
}
