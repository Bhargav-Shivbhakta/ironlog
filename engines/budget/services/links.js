// Advisor link and assistant connector, client side. The server hosts the read-only copy and answers by token hash; we send only what the person picked.
// Calls: advisor.config {} -> {enabled}; advisor.publish {linkId, tokenHash, expiresAt, snapshot} -> {url}; advisor.revoke {linkId} -> {};
//        assistant.config {} -> {enabled}; assistant.publish {grantId, tokenHash, scopes, expiresAt} -> {endpoint}; assistant.sync {grantId, payload} -> {};
//        assistant.revoke {grantId} -> {}. Plain messages for every failure come from errors.js; nothing is shown as shared until the server said ok.
import { safeCall } from './errors.js';
export function createLinksClient({ call }) {
  const cfg = async (name) => { const r = await safeCall(call, name + '.config', {}); return r.ok ? { enabled: !!r.enabled } : { enabled: false, error: r.error }; };
  return {
    advisorConfig: () => cfg('advisor'), assistantConfig: () => cfg('assistant'),
    async publishAdvisor({ link, snapshot, token }) { const r = await safeCall(call, 'advisor.publish', { linkId: link.id, tokenHash: link.tokenHash, expiresAt: link.expiresAt, snapshot }); return r.ok && r.url ? { ok: true, url: r.url.split('#')[0] + '#' + token } : r.ok ? { ok: false, error: { code: 'unknown', message: 'The link could not be made.' } } : r; },
    revokeAdvisor: (link) => safeCall(call, 'advisor.revoke', { linkId: link.id }),
    async publishAssistant({ grant }) { const r = await safeCall(call, 'assistant.publish', { grantId: grant.id, tokenHash: grant.tokenHash, scopes: grant.scopes, expiresAt: grant.expiresAt }); return r.ok && r.endpoint ? { ok: true, endpoint: r.endpoint } : r.ok ? { ok: false, error: { code: 'unknown', message: 'The connection could not be made.' } } : r; },
    syncAssistant: (grant, payload) => safeCall(call, 'assistant.sync', { grantId: grant.id, payload }),
    revokeAssistant: (grant) => safeCall(call, 'assistant.revoke', { grantId: grant.id }),
  };
}
