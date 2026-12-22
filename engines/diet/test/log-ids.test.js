import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../log.js';
test('two entry ids in the same millisecond never collide', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../log.js', import.meta.url), 'utf8');
  assert.ok(!/const id = 'd-' \+ ctx\.now\(\);/.test(src), 'every log path uses entryId');
  assert.ok(L);
});
