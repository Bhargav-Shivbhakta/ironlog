// Outside services for Budget: bank link, receipts, AI, exchange rates (display only). All are complete on the client and off until the server has a key.
import { createBankClient } from './bank.js';
import { createReceiptClient } from './receipts.js';
import { createAiClient } from './ai.js';
import { safeCall } from './errors.js';
export * from './errors.js'; export * as bank from './bank.js'; export * as receipts from './receipts.js'; export * as ai from './ai.js';
export const SERVICE_LIST = [
  { id: 'bank', title: 'Bank connection', off: 'Not set up yet. Add spending by hand, or import a file.' },
  { id: 'receipts', title: 'Receipt photos', off: 'Not set up yet. Type the total instead.' },
  { id: 'aiRecap', title: 'Weekly recap in words', off: 'Not set up yet. The plain recap is shown.' },
  { id: 'aiAsk', title: '"Can we afford it?"', off: 'Not set up yet. See the 30-day balance.' },
];
// Exchange rates are for showing a price in another currency only; nothing is ever converted or saved in the other currency.
export const convertForDisplay = (amount, from, to, rates) => (from === to ? amount : rates && rates[from] && rates[to] ? Math.round(amount / rates[from] * rates[to] * 100) / 100 : null);
// deps: {call, openLink, today, now, ids}. The toggle for each service: {on, disabled, why}: disabled (and off) until the server reports a key.
export function createServices(deps) {
  const bank = createBankClient(deps), receipts = createReceiptClient(deps), ai = createAiClient(deps);
  async function toggles(userOn = {}) {
    const [b, r, a] = await Promise.all([bank.config(), receipts.config(), ai.config()]);
    const row = (id, ready) => { const s = SERVICE_LIST.find((x) => x.id === id); return { id, title: s.title, ready: !!ready, disabled: !ready, on: !!ready && !!userOn[id], why: ready ? null : s.off }; };
    return [row('bank', b.enabled), row('receipts', r.enabled), row('aiRecap', a.recap), row('aiAsk', a.ask)];
  }
  const rates = async () => { const r = await safeCall(deps.call, 'rates.get', {}); return r.ok ? r.rates : null; };
  return { bank, receipts, ai, toggles, rates };
}
