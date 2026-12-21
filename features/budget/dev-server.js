// A pretend server for the dev page and the tests: answers the adapter calls in the Server contract (README) with made-up data.
// keys:false = no keys yet, every call says "off" (the toggles stay off and say why). keys:true = everything answers.
export function fakeCall({ keys = false, today = () => '2026-12-17' } = {}) {
  const conns = [];
  return async (name, b) => {
    if (!keys) return name.endsWith('.config') ? { ok: true, enabled: false, recap: false, ask: false, providers: [], regions: [], connections: [] } : { ok: false, error: { code: 'off' } };
    switch (name) {
      case 'bank.config': return { ok: true, enabled: true, providers: ['plaid', 'truelayer'], regions: ['US', 'GB'], connections: conns };
      case 'bank.linkToken': return { ok: true, linkToken: 'link-sandbox', state: 's1' };
      case 'bank.exchange': return { ok: true, connectionId: 'c' + (conns.length + 1), institution: 'Sample Bank', accounts: [{ id: 'a1', name: 'Everyday', mask: '0001', type: 'checking' }, { id: 'a2', name: 'Savings', mask: '0002', type: 'savings' }], consentExpiresAt: '2027-03-01T00:00:00.000Z' };
      case 'bank.setAccounts': conns.push({ id: 'c' + (conns.length + 1), provider: b.provider || 'plaid', institution: 'Sample Bank', consentExpiresAt: '2027-03-01T00:00:00.000Z' }); return { ok: true };
      case 'bank.sync': return { ok: true, added: [{ id: 'bk1', accountId: 'a1', date: today(), amount: -12.5, name: 'CORNER CAFE 123', pending: false }, { id: 'bk2', accountId: 'a1', date: today(), amount: -48, name: 'CITY POWER', pending: true }], modified: [], removed: [], cursor: 'k1', balances: [] };
      case 'bank.reauthToken': return { ok: true, linkToken: 'link-update' };
      case 'bank.reauthDone': case 'bank.disconnect': if (name === 'bank.disconnect') conns.length = 0; return { ok: true };
      case 'receipts.config': return { ok: true, enabled: true, capLeft: 20 };
      case 'receipts.read': return { ok: true, receipt: { store: 'Corner Market', date: today(), total: 23.4, currency: 'USD', lines: [{ name: 'Bread', amount: 3.9, qty: 1 }, { name: 'Cheese', amount: 19.5, qty: 1 }], confidence: 0.9 } };
      case 'ai.config': return { ok: true, recap: true, ask: true };
      case 'ai.recap': return { ok: true, text: `You spent ${b.facts.spent} so far.` };
      case 'ai.ask': return { ok: true, text: `In 30 days you will have about ${b.facts.in30}.` };
      case 'advisor.config': case 'assistant.config': return { ok: true, enabled: true };
      case 'advisor.publish': return { ok: true, url: 'https://budget.example/a/' + b.linkId }; case 'advisor.revoke': return { ok: true };
      case 'assistant.publish': return { ok: true, endpoint: 'https://budget.example/assistant/' + b.grantId }; case 'assistant.sync': case 'assistant.revoke': return { ok: true };
      default: return { ok: false, error: { code: 'unknown' } };
    }
  };
}
export const fakeOpenLink = async ({ mode }) => ({ publicToken: 'public-sandbox', institution: 'Sample Bank', code: 'c1', mode });
// the app's file store, in memory (the dev page with keys=1 and the tests): the same {put, get, remove} as the real storage port
export function fakeStorage() { const files = new Map(); return { put: async (p, b) => { files.set(p, b); return true; }, get: async (p) => { if (!files.has(p)) throw Object.assign(new Error('not found'), { code: 'not_found' }); return files.get(p); }, remove: async (p) => { files.delete(p); return true; }, list: async () => [...files.keys()], files }; }
