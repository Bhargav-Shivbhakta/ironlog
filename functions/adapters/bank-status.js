'use strict';
// What the client may know about its bank links: which providers are switched on and the person's own connections. Never a token or a cursor.
const base = require('./base');
const NEEDS = { plaid: { secrets: ['PLAID_CLIENT_ID', 'PLAID_SECRET', 'ENC_KEY_1'], regions: ['US', 'CA'] }, truelayer: { secrets: ['TL_CLIENT_ID', 'TL_CLIENT_SECRET', 'TL_REDIRECT_URI', 'ENC_KEY_1'], regions: ['GB'] } };

async function status(ctx, uid) {
  const providers = []; const regions = [];
  for (const [name, n] of Object.entries(NEEDS)) { try { await base.requireOn(ctx, name, 'bank', n.secrets); providers.push(name); regions.push(...n.regions); } catch (e) { if (e.code !== 'bank.off') throw e; } }
  const snap = await ctx.db.collection('bankItems').where('uid', '==', uid).get();
  const connections = snap.docs.map((d) => { const x = d.data(); return { id: d.id, provider: x.provider, institution: x.institution || null, syncedAt: x.lastSyncAt || null, ...(x.status === 'reauth' ? { error: 'login-required' } : {}) }; });
  return { enabled: providers.length > 0, providers, regions, connections };
}
module.exports = { status };
