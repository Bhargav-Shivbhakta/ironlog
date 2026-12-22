import test from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../sums.js';
import { folders, addTag } from '../tags.js';

test('a sum before "=" is worked out; anything unclear is left alone', () => {
  const ok = { '2+3=': '5', 'Rent 1,200+300=': '1500', 'Lakh: 1,23,456-456=': '123000', '(450+300)*2=': '1500', '10/4=': '2.5', '7×6=': '42', '0.1+0.2=': '0.3', 'split: 900 ÷ 3 =': '300', 'Room 12 is 2+3=': '5', '-4+10=': '6' };
  for (const [q, a] of Object.entries(ok)) assert.equal(answer(q), a, q);
  for (const q of ['=', 'x =', '12=', 'a2+3=', '4 500+2=', '2,5+1=', '1/0=', '2+=', '(2+3=', '2+3', 'a==', '1+1==']) assert.equal(answer(q), null, q);
});
test('a slash in a tag is a folder inside a folder', () => {
  assert.deepEqual(addTag([], ' Home / Garden '), ['home/garden']);
  assert.deepEqual(addTag([], '#trips//'), ['trips']);
  assert.equal(addTag([], '/'), null);
  const f = folders([{ id: 1, tags: ['home/garden'] }, { id: 2, tags: ['home', 'home/car'] }, { id: 3, tags: ['homework'] }, { id: 4, tags: [] }]);
  assert.deepEqual(f.map((x) => [x.tag, x.name, x.depth, x.items.length, x.total]), [['home', 'home', 0, 1, 2], ['home/car', 'car', 1, 1, 1], ['home/garden', 'garden', 1, 1, 1], ['homework', 'homework', 0, 1, 1], ['', 'No tag', 0, 1, 1]]);
});
