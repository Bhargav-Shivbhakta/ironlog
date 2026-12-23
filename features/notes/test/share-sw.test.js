import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load = (files, caches) => { const self = {}; const ctx = vm.createContext({ self, URL, URLSearchParams, Response, FormData, caches }); for (const f of files) vm.runInContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), ctx); return self; };
const post = (path, data) => { const f = new FormData(); for (const [k, v] of Object.entries(data)) f.set(k, v); return new Request('https://hub.test' + path, { method: 'POST', body: f }); };

test('the manifest target opens the Notes chooser, with the words after the #', async () => {
  const man = JSON.parse(fs.readFileSync(new URL('../../../app/home-hub.webmanifest', import.meta.url), 'utf8'));
  const self = load(['../share-sw.js', '../../grocery/family-share-sw.js']), path = new URL(man.share_target.action, 'https://hub.test/app/').pathname;
  const res = await self.ntShare(post(path, { title: 'Soup', text: '2 onions & salt', url: 'https://example.com/a?b=1' }));
  const to = new URL(res.headers.get('location'));
  assert.equal(res.status, 303); assert.equal(to.pathname, '/app/'); assert.equal(to.search, '');
  assert.ok(to.hash.startsWith('#notes?'));
  const q = new URLSearchParams(to.hash.slice(to.hash.indexOf('?') + 1));
  assert.deepEqual([q.get('noteshare'), q.get('title'), q.get('text'), q.get('url')], ['1', 'Soup', '2 onions & salt', 'https://example.com/a?b=1']);
});
test('an app installed earlier still shares to Grocery; other requests pass', async () => {
  const self = load(['../share-sw.js', '../../grocery/family-share-sw.js']), old = post('/app/grocery/share-target', { text: 'milk' });
  assert.equal(self.ntShare(old), null);
  assert.ok((await self.hhShare(old.clone())).headers.get('location').includes('#grocery?shared=1'));
  assert.equal(self.ntShare(new Request('https://hub.test/app/share-target')), null);
});
test('a shared picture waits in the cache the page takes it from; other files are ignored', async () => {
  const { SHARE_CACHE, SHARE_KEY } = await import('../../share-image.js'), kept = new Map();
  const self = load(['../share-sw.js'], { open: async (n) => ({ put: async (k, r) => kept.set(n + ' ' + k, r) }) });
  const man = JSON.parse(fs.readFileSync(new URL('../../../app/home-hub.webmanifest', import.meta.url), 'utf8'));
  assert.deepEqual(man.share_target.params.files, [{ name: 'image', accept: ['image/*'] }]);
  const res = await self.ntShare(post('/app/share-target', { image: new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' }) }));
  assert.ok(res.headers.get('location').endsWith('#notes?noteshare=1&img=1'));
  assert.equal(kept.get(SHARE_CACHE + ' ' + SHARE_KEY).headers.get('content-type'), 'image/png');
  kept.clear();
  const other = await self.ntShare(post('/app/share-target', { image: new File(['x'], 'a.txt', { type: 'text/plain' }) }));
  assert.ok(!other.headers.get('location').includes('img=1')); assert.equal(kept.size, 0);
});
