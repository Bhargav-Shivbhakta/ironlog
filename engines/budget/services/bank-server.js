// The client's bank contract (README "Server contract") on the server that exists: functions/adapters/plaid.js and truelayer.js (callables bankStatus,
// bankLinkToken, bankExchange, bankSyncNow, bankUnlink, bankAuthLink, bankAuthExchange). The server keeps the tokens and writes new rows to
// users/{uid}/bankFeed (also from Plaid's webhook, with the app closed); bank.sync reads the rows newer than the cursor. Every other call passes straight through.
export function bankGateway(call, store) {
  const provider = new Map();
  const ok = (x) => ({ ok: true, ...x });
  const ops = {
    'bank.config': async () => { const r = await call('bankStatus', {}); for (const c of r.connections || []) provider.set(c.id, c.provider); return ok({ enabled: !!r.enabled, providers: r.providers || [], regions: r.regions || [], connections: r.connections || [] }); },
    'bank.linkToken': async (b) => { if (b.provider !== 'truelayer') return ok(await call('bankLinkToken', {})); const r = await call('bankAuthLink', {}); return ok({ authUrl: r.url, state: new URL(r.url).searchParams.get('state') }); },
    'bank.exchange': async (b) => { const r = b.provider === 'truelayer' ? await call('bankAuthExchange', { code: b.code, state: b.state }) : await call('bankExchange', { publicToken: b.publicToken, institution: b.institution }); return ok({ connectionId: r.itemId, institution: r.institution || b.institution || null, accounts: r.accounts && r.accounts.length ? r.accounts : [{ id: 'all', name: 'All accounts at this bank' }] }); },
    'bank.setAccounts': async () => ok({}),                                     // the server reads every account the person allowed at the provider
    'bank.sync': async (b) => {
      await call('bankSyncNow', { itemKey: b.connectionId });
      const since = Number(b.cursor) || 0, rows = (await store.query('bankFeed', [])).filter((r) => (r.syncedAt || 0) > since && (!r.itemKey || r.itemKey === b.connectionId));
      return ok({ added: rows.filter((r) => !r.removed).map((r) => ({ id: r.id, accountId: r.accountId, date: r.date, amount: r.amountMinor / 100, name: r.name, pending: !!r.pending, pendingId: r.replaces || null })), modified: [], removed: rows.filter((r) => r.removed).map((r) => r.id), cursor: String(rows.reduce((m, r) => Math.max(m, r.syncedAt || 0), since)), balances: [] });
    },
    'bank.reauthToken': async (b) => ok(await call('bankLinkToken', { update: b.connectionId })),
    'bank.reauthDone': async () => ok({}),
    'bank.disconnect': async (b) => { await call('bankUnlink', { itemKey: b.connectionId }); return ok({}); },
  };
  return async (name, body) => (ops[name] ? ops[name](body || {}) : call(name, body));
}
