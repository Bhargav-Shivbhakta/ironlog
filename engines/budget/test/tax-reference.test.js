// The tax tables in code and the entry in reference/tax-rules.json are the same; other countries are "not supported", never guessed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TAX_TABLES, TAX_RATES, tablesFor } from '../tax.js';
test('reference/tax-rules.json matches the code', () => {
  const e = JSON.parse(readFileSync(new URL('../../../reference/tax-rules.json', import.meta.url))).entries.find((x) => x.id === 'tax-us-2025');
  assert.deepEqual(e.value.filing, TAX_TABLES); assert.deepEqual(e.value.rates, TAX_RATES); assert.ok(e.source && ('lastVerified' in e));
});
test('tablesFor: US 2025 yes, anything else says so', () => { assert.ok(tablesFor('us', 2025).supported); assert.equal(tablesFor('GB', 2025).supported, false); assert.equal(tablesFor('US', 2031).supported, false); });
