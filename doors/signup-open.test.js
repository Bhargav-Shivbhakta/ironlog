// doors/signup-open.js: only the public landing config's signup "open" opens sign-up; everything else is closed. node --test doors/signup-open.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { signupOpen, waitlistUrl } from './signup-open.js';

const win = (mode = 'firebase') => ({ HUB_CONFIG: { mode, firebase: { projectId: 'demo-p', apiKey: 'k' } } });
const answer = (status, body) => async (url, init) => { answer.last = { url, init }; return { ok: status === 200, json: async () => body }; };
test('open only for signup "open" in site/landing', async () => {
  assert.equal(await signupOpen(win(), { fetchFn: answer(200, { fields: { signup: { stringValue: 'open' } } }) }), true);
  assert.match(answer.last.url, /^https:\/\/firestore\.googleapis\.com\/v1\/projects\/demo-p\/databases\/\(default\)\/documents\/site\/landing\?key=k&mask\.fieldPaths=signup$/);
  assert.equal(answer.last.init.credentials, 'omit');
  for (const body of [{ fields: { signup: { stringValue: 'waitlist' } } }, { fields: {} }, {}, null, { fields: { signup: { booleanValue: true } } }]) assert.equal(await signupOpen(win(), { fetchFn: answer(200, body) }), false, JSON.stringify(body));
});
test('closed on 404, an error, a timeout, the dev build or no config', async () => {
  assert.equal(await signupOpen(win(), { fetchFn: answer(404, {}) }), false);
  assert.equal(await signupOpen(win(), { fetchFn: async () => { throw new Error('offline'); } }), false);
  assert.equal(await signupOpen(win(), { ms: 20, fetchFn: (u, i) => new Promise((ok, no) => i.signal.addEventListener('abort', () => no(new Error('abort')))) }), false);
  let asked = 0; const f = async () => { asked++; return { ok: true, json: async () => ({ fields: { signup: { stringValue: 'open' } } }) }; };
  assert.equal(await signupOpen(win('dev'), { fetchFn: f }), false); assert.equal(await signupOpen({}, { fetchFn: f }), false); assert.equal(await signupOpen(null, { fetchFn: f }), false); assert.equal(asked, 0);
});
test('the waitlist link: site/ in the source tree, the root in the built site', () => {
  assert.equal(waitlistUrl('https://x.test/doors/signup-open.js'), 'https://x.test/site/#signup');
  assert.equal(waitlistUrl('https://x.test/assets/chunk-ab12.js'), 'https://x.test/#signup');
});
