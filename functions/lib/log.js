'use strict';
// Structured logs: ids, counts, timings, outcomes, reason codes. Never tokens, keys, prompts, answers, names, emails, push
// addresses, health or money values (docs/architecture/08-server.md F6; SECURITY-PLAN 4.9). Only allow-listed field names are
// written; everything else is dropped. A test pushes marker values through every function and fails if one reaches a log.
const ALLOW = new Set(['fn', 'uid', 'task', 'model', 'tokensIn', 'tokensCached', 'tokensOut', 'costMicro', 'latencyMs', 'outcome', 'cacheHit',
  'code', 'status', 'provider', 'eventType', 'eventId', 'count', 'bundle', 'adapter', 'attempt', 'reason', 'door', 'shard', 'step', 'kind', 'source',
  'size', 'retry', 'flag', 'ok', 'repaired', 'ms', 'n']);
const SAFE = /^[A-Za-z0-9_.:\-/]{0,80}$/;
function scrub(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (!ALLOW.has(k)) continue;
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string' && SAFE.test(v)) out[k] = v;   // free text, emails, urls and tokens do not match
    else out[k] = '[dropped]';
  }
  return out;
}
function makeLogger(sink = (line) => process.stdout.write(`${line}\n`)) {
  const w = (severity) => (msg, fields) => sink(JSON.stringify({ severity, message: String(msg).slice(0, 80), ...scrub(fields) }));
  return { info: w('INFO'), warn: w('WARNING'), error: w('ERROR') };
}
module.exports = { makeLogger, scrub };
