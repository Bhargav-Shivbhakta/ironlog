// Rating 2026-12-25: a barcode or search the database does not know offers a link to add it on Open Beauty Facts; on by default (CEO 2026-12-23).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan, addMore } from '../sheets-c.js';
import { HOST } from '../../../engines/skin/database.js';

const app = (x, settings = {}) => ({ A: { settings, x: { found: [], code: '', say: '', results: [], q: '', qsay: '', ...x }, draft: null } });
test('a barcode that is not found links to its page on Open Beauty Facts; found or other errors do not', () => {
  const b = scan({}, {}, app({ say: 'Not in the database. Type it instead.', miss: '3600523' })).b;
  assert.ok(b.includes(`href="${HOST}/product/3600523"`)); assert.match(b, /target="_blank" rel="noopener noreferrer"/);
  assert.ok(!scan({}, {}, app({ say: 'You are offline. Nothing was sent.', miss: '' })).b.includes('Add it to Open Beauty Facts'));
});
test('a search with nothing found links to Open Beauty Facts; the database is on unless turned off', () => {
  assert.match(addMore({}, {}, app({ qsay: 'Nothing found. Type it instead.', qmiss: true })), /Add it to Open Beauty Facts/);
  assert.match(addMore({}, {}, app({})), /Search the product database/);
  assert.ok(!/Search the product database/.test(addMore({}, {}, app({}, { productDb: false }))));
});
