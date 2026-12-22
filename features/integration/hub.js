// The composition root with the Automations engine attached, as the tests and the dev pages use it. The doors use hub-core.js and attach hub-rules.js after the first screen.
import { createHubCore } from './hub-core.js';
import { attachAutomations } from './hub-rules.js';

export function createHub(opts) {
  const { bus, store, kv, today, now = Date.now, owns = () => true, levelOf = () => 'view' } = opts;
  return attachAutomations(createHubCore(opts), { bus, store, kv, today, now, owns, levelOf });
}
