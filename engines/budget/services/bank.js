// Bank link, client side, complete (budget-ten #10). Plaid Link for the US and Canada; TrueLayer or GoCardless for the UK and Europe.
// The bank sign-in happens in the provider's own window: we never see or type a bank password. The server adapter (functions/adapters/bank) holds the keys.
// Injected: call(name, body) -> server adapter; openLink({provider, token|authUrl, mode}) -> opens the provider window and resolves its result.
import { safeCall, plain } from './errors.js';
import { rowKey } from '../csv.js';
import { daysBetween } from '../dates.js';

export const REGION_PROVIDER = { US: 'plaid', CA: 'plaid', GB: 'truelayer', UK: 'truelayer', EU: 'gocardless', IE: 'gocardless', DE: 'gocardless', FR: 'gocardless', ES: 'gocardless', IT: 'gocardless', NL: 'gocardless' };
export const CONSENT_TEXT = {
  plaid: 'Budget will read your account names, balances and transactions through Plaid. Budget cannot move money. Your bank password goes only to your bank. You can disconnect at any time.',
  truelayer: 'Budget will read your account names, balances and transactions through TrueLayer. Budget cannot move money. Your bank password goes only to your bank. Permission lasts up to 90 days, then you confirm again.',
  gocardless: 'Budget will read your account names, balances and transactions through GoCardless. Budget cannot move money. Your bank password goes only to your bank. Permission lasts up to 90 days, then you confirm again.',
};
export const providerFor = (region) => REGION_PROVIDER[String(region || '').toUpperCase()] || null;

export function createBankClient({ call, openLink, now = Date.now, today }) {
  const run = (n, b) => safeCall(call, n, b);
  return {
    // what is available: {enabled, providers, regions, connections:[...]}. Off until the server has a key (the Settings toggle stays off and says why).
    async config() {
      const r = await run('bank.config', {}); if (!r.ok) return { enabled: false, error: r.error };
      return { enabled: !!r.enabled, providers: r.providers || [], regions: r.regions || [], connections: (r.connections || []).map((c) => describe(c, today())) };
    },
    // 1 ask for a link token, 2 open the provider, 3 swap its result for the accounts. Returns {ok, connectionId, accounts, consent} or {ok:false, error}.
    async connect({ region, provider } = {}) {
      const p = provider || providerFor(region); if (!p) return { ok: false, error: plain('not-supported') };
      const t = await run('bank.linkToken', { region, provider: p }); if (!t.ok) return t;
      const w = await openLink({ provider: p, token: t.linkToken, authUrl: t.authUrl, mode: 'create' }).catch(() => ({ failed: true }));
      if (!w || w.cancelled) return { ok: false, error: plain('cancelled') };
      if (w.failed) return { ok: false, error: plain('invalid-link') };
      const x = await run('bank.exchange', { provider: p, publicToken: w.publicToken, code: w.code, requisitionId: w.requisitionId, institution: w.institution, state: t.state });
      if (!x.ok) return x;
      if (!(x.accounts || []).length) return { ok: false, error: plain('no-accounts') };
      return { ok: true, connectionId: x.connectionId, provider: p, institution: x.institution || w.institution || null, accounts: x.accounts, consent: CONSENT_TEXT[p], consentExpiresAt: x.consentExpiresAt || null };
    },
    // the account picker: which bank accounts to read, and which Budget account each one updates (balance) — accountIds only, never a number
    pickAccounts: (connectionId, accountIds, map = {}) => accountIds.length ? run('bank.setAccounts', { connectionId, accountIds, map }) : Promise.resolve({ ok: false, error: plain('no-accounts') }),
    // fetch what is new since the last cursor; returns plain records ready for the review queue
    async sync(conn, { existing = [], accountMap = {} } = {}) {
      const r = await run('bank.sync', { connectionId: conn.id, cursor: conn.cursor || null }); if (!r.ok) return r;
      const m = fromSync(r, existing, accountMap, { now: now() });
      return { ok: true, ...m, cursor: r.cursor || conn.cursor || null, balances: r.balances || [], syncedAt: now() };
    },
    async reauth(conn) {                                                       // login-required or consent-expired: the provider's update window
      const t = await run('bank.reauthToken', { connectionId: conn.id }); if (!t.ok) return t;
      const w = await openLink({ provider: conn.provider, token: t.linkToken, authUrl: t.authUrl, mode: 'update' }).catch(() => ({ failed: true }));
      if (!w || w.cancelled) return { ok: false, error: plain('cancelled') };
      if (w.failed) return { ok: false, error: plain('invalid-link') };
      return run('bank.reauthDone', { connectionId: conn.id, code: w.code, requisitionId: w.requisitionId });
    },
    disconnect: (conn, { deleteData = false } = {}) => run('bank.disconnect', { connectionId: conn.id, deleteData }),
  };
}
// "Connected · synced 2 hours ago", "Sign in again", "Permission ends in 5 days": one plain line and the one thing to do
export function describe(c, today) {
  const left = c.consentExpiresAt ? daysBetween(today, c.consentExpiresAt.slice(0, 10)) : null;
  let state = 'ok', text = 'Connected', action = null;
  if (c.error === 'login-required') { state = 'needs-reauth'; text = plain('login-required').message; action = 'reconnect'; }
  else if (c.error === 'consent-expired' || (left !== null && left < 0)) { state = 'needs-reauth'; text = plain('consent-expired').message; action = 'reconnect'; }
  else if (c.error) { state = 'error'; text = plain(c.error).message; action = 'retry'; }
  else if (left !== null && left <= 7) { state = 'expiring'; text = `Permission ends in ${left} day${left === 1 ? '' : 's'}`; action = 'reconnect'; }
  else if (c.syncing) { state = 'syncing'; text = 'Syncing…'; }
  return { ...c, state, text, action, daysLeft: left };
}
// Server rows -> Budget records. Bank amounts: negative = money out. Pending rows are kept but marked; a posted row replaces its pending twin.
export function fromSync(r, existing, accountMap, { now }) {
  const have = new Map(existing.filter((t) => t.bankId).map((t) => [t.bankId, t]));
  const add = [], update = [];
  (r.added || []).concat(r.modified || []).forEach((b) => {
    const rec = { amount: Math.abs(b.amount), type: b.amount < 0 ? 'expense' : 'income', date: b.date, note: b.merchant || b.name || '', categoryId: '', who: null, status: 'review', source: 'bank', bankId: b.id, accountId: accountMap[b.accountId] || null, pending: !!b.pending, importKey: rowKey(b.date, b.amount, b.merchant || b.name), createdAt: now };
    if (b.pendingId && have.has(b.pendingId)) { update.push({ id: have.get(b.pendingId).id, patch: { bankId: b.id, pending: false, date: b.date, amount: rec.amount } }); return; }
    const old = have.get(b.id);
    if (old) { update.push({ id: old.id, patch: { amount: rec.amount, date: b.date, pending: !!b.pending } }); return; }
    if (rec.amount > 0) add.push(rec);
  });
  const remove = (r.removed || []).map((id) => have.get(id)).filter(Boolean).map((t) => t.id);
  return { add, update, remove };
}
