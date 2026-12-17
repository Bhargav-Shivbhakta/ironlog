'use strict';
// Shapes from https://platform.claude.com/docs/en/api/messages and /api/errors. Invented ids and numbers.
const ok = (input, o = {}) => ({ status: 200, headers: { 'request-id': 'req_011TEST' }, json: { id: 'msg_01Test', type: 'message', role: 'assistant', model: o.model || 'claude-haiku-5-5', content: [{ type: 'tool_use', id: o.id || 'toolu_01Test', name: 'answer', input }], stop_reason: 'tool_use', stop_sequence: null,
  usage: { input_tokens: o.in ?? 900, cache_creation_input_tokens: o.cw ?? 0, cache_read_input_tokens: o.cr ?? 0, output_tokens: o.out ?? 120 } } });
const err = (status, type, message, headers = {}) => ({ status, headers: { 'request-id': 'req_011ERR', ...headers }, json: { type: 'error', error: { type, message }, request_id: 'req_011ERR' } });
const E = {
  badKey: err(401, 'authentication_error', 'invalid x-api-key'), billing: err(402, 'billing_error', 'There’s an issue with your billing or payment information.'),
  forbidden: err(403, 'permission_error', 'Your API key does not have permission to use the specified resource.'), noModel: err(404, 'not_found_error', 'model: claude-haiku-5-5'),
  tooBig: err(413, 'request_too_large', 'Request exceeds the maximum allowed number of bytes.'), rate: err(429, 'rate_limit_error', 'Number of request tokens has exceeded your per-minute rate limit', { 'retry-after': '12' }),
  spendCap: err(429, 'rate_limit_error', 'You have reached your usage tier’s monthly spend cap'), credit400: err(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.'),
  badReq: err(400, 'invalid_request_error', 'messages: roles must alternate'), api500: err(500, 'api_error', 'Internal server error'), overloaded: err(529, 'overloaded_error', 'Overloaded'), timeout504: err(504, 'timeout_error', 'Request timed out'),
};
module.exports = { ok, err, E };
