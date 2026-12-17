// One contract for every device store (memory, IndexedDB): a function that runs checks on a fresh store and returns failures.
// Used by node (kv.test.js, memory) and by the browser test (tools/test/kv-idb.js, IndexedDB).
export async function kvContract(make) {
  const bad = [];
  const eq = (name, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  const kv = await make();
  eq('missing key is undefined', await kv.get('nope'), undefined);
  await kv.set('a', { n: 1, list: [1, 2], s: 'x' });
  eq('round trip', await kv.get('a'), { n: 1, list: [1, 2], s: 'x' });
  await kv.set('a', 5); eq('overwrite', await kv.get('a'), 5);
  await kv.set('z', false); eq('false is kept', await kv.get('z'), false);
  await kv.set('today.layout.compact', []); await kv.set('today.layout.medium', []); await kv.set('other', 1);
  eq('keys by prefix', (await kv.keys('today.')).sort(), ['today.layout.compact', 'today.layout.medium']);
  eq('keys without prefix', (await kv.keys()).length, 5);
  await kv.del('a'); eq('delete', await kv.get('a'), undefined);
  await kv.del('a');                                   // deleting a missing key is fine
  const v = { deep: { x: 1 } }; await kv.set('obj', v); v.deep.x = 2; eq('stored value is a copy', await kv.get('obj'), { deep: { x: 1 } });
  await Promise.all([kv.set('p1', 1), kv.set('p2', 2), kv.set('p3', 3)]); eq('parallel writes', [await kv.get('p1'), await kv.get('p2'), await kv.get('p3')], [1, 2, 3]);
  return bad;
}
