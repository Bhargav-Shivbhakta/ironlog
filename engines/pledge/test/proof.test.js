// Photo proof (rating gap 6), out of the pledge record (security review M3, M4): each photo is its own owner-only record (pledgeProofs), only the
// last 7 days are kept, an old `proofs` map moves out on load, and the referee's copy is its own record (pledgeProofShares) that names them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareRecord, proofFor } from '../share.js';
import { proofId, KEEP_DAYS } from '../proofs.js';
import { device, mk } from './helpers.js';

const IMG = 'data:image/jpeg;base64,AAAA';
const recs = (server, uid, kind) => [...server.docs.keys()].filter((p) => p.startsWith(`users/${uid}/${kind}/`)).map((p) => [p.split('/').pop(), server.read(p)]);
const pair = () => { const server = device().server, state = { date: '2026-12-14', min: 600 }; return { server, state, ann: device({ server, uid: 'ann', state, permit: () => true }), bo: device({ server, uid: 'bo', state, permit: () => true }) }; };

test('the engine keeps one photo a day in its own record, never in the pledge; refuses big or other kinds, removes it, and Undo brings it back', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk());
  const r = await e.proof(a.id, '2026-12-14', IMG); assert.equal(e.raw(a.id).proofs['2026-12-14'], IMG);
  assert.equal(d.server.read(`users/ann/pledgeProofs/${proofId(a.id, '2026-12-14')}`).img, IMG, 'its own record');
  assert.equal(d.server.read(`users/ann/pledges/${a.id}`).proofs, undefined, 'the pledge holds no photo');
  assert.equal((await e.proof(a.id, '2026-12-14', 'data:image/png;base64,AA')).error, 'too-big'); assert.equal((await e.proof(a.id, '2026-12-14', 'data:image/jpeg;base64,' + 'A'.repeat(70000))).error, 'too-big');
  const rm = await e.proof(a.id, '2026-12-14', null); assert.equal((e.raw(a.id).proofs || {})['2026-12-14'], undefined); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 0, 'removed means deleted');
  await rm.undo(); assert.equal(e.raw(a.id).proofs['2026-12-14'], IMG); await r.undo(); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 0);
  await e.load(); assert.deepEqual(e.raw(a.id).proofs, {}, 'after a reload the pledge still shows what the records say');
});
test('only the newest 7 days are kept: a daily photo for 30 days leaves 7 records, and the pledge document stays small', async () => {
  const d = device({ state: { date: '2026-12-01', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk({ start: '2026-12-01', length: 60 })), big = 'data:image/jpeg;base64,' + 'A'.repeat(59900);
  for (let i = 1; i <= 30; i++) { const day = '2026-12-' + String(i).padStart(2, '0'); d.state.date = day; await e.tick(a.id, day); await e.proof(a.id, day, big); }
  const kept = recs(d.server, 'ann', 'pledgeProofs').map(([, x]) => x.date).sort();
  assert.equal(KEEP_DAYS, 7); assert.deepEqual(kept, ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']);
  assert.ok(JSON.stringify(d.server.read(`users/ann/pledges/${a.id}`)).length < 20000, 'the pledge never carries the photos (it once passed 1 MiB after about 17 days)');
  d.state.date = '2027-01-06'; await e.load(); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 0, 'a load deletes the ones that aged out');
});
test('migration (D-5: nothing dropped): every photo of an old pledge moves to its own record, kept for good; only what moved leaves the pledge', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), old = {};
  for (let i = 1; i <= 14; i++) old['2026-12-' + String(i).padStart(2, '0')] = IMG + i;
  old['2026-12-10'] = 'data:image/png;base64,AA';                                                   // a value the rules would refuse as a record
  await d.store.create('pledges', { ...mk(), log: {}, proofs: old }, { id: 'p-old' });
  await d.engine.load();
  const ids = recs(d.server, 'ann', 'pledgeProofs').map(([id]) => id).sort();
  assert.equal(ids.length, 13, 'all 13 photos moved, the oldest included'); assert.ok(ids.includes('p-old_2026-12-01'));
  assert.ok(recs(d.server, 'ann', 'pledgeProofs').every(([, x]) => x.kept === true), 'marked kept: never trimmed');
  assert.deepEqual(d.server.read('users/ann/pledges/p-old').proofs, { '2026-12-10': 'data:image/png;base64,AA' }, 'only the one that could not move stays, as it was');
  assert.equal(d.engine.raw('p-old').proofs['2026-12-14'], IMG + 14, 'the screens still see today');
  assert.ok((await d.engine.tick('p-old', '2026-12-14')).on); await d.engine.load(); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 13, 'a second load changes nothing');
  d.state.date = '2027-02-01'; await d.engine.load(); await d.engine.proof('p-old', '2027-02-01', IMG);
  assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 14, 'months later the moved photos are all still there; the new one is added');
  d.state.date = '2027-02-09'; await d.engine.load(); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 13, 'only the new photo is trimmed after 7 days');
});
test('migration race: a day whose record already holds a newer photo is never overwritten; the old photo stays in the pledge as it was', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } });
  await d.store.create('pledges', { ...mk(), log: {}, proofs: { '2026-12-13': IMG + 'OLD', '2026-12-12': IMG + 'SAME' } }, { id: 'p-r' });
  await d.store.create('pledgeProofs', { pledge: 'p-r', date: '2026-12-13', img: IMG + 'NEW', kept: false }, { id: 'p-r_2026-12-13' });   // taken on another device
  await d.store.create('pledgeProofs', { pledge: 'p-r', date: '2026-12-12', img: IMG + 'SAME', kept: false }, { id: 'p-r_2026-12-12' });
  // the other device writes its photo after this one loaded the records: the migration must ask the server, not its own list
  const get = d.store.get; let n = 0; d.store.get = async (r, o) => { if (r.kind === 'pledgeProofs' && r.id === 'p-r_2026-12-13' && !n++) await d.store.create('pledgeProofs', { pledge: 'p-r', date: '2026-12-13', img: IMG + 'NEWER', kept: false }, { id: r.id }); return get(r, o); };
  await d.engine.load();
  assert.equal(d.server.read('users/ann/pledgeProofs/p-r_2026-12-13').img, IMG + 'NEWER', 'the newer photo is kept');
  assert.equal(d.engine.raw('p-r').proofs['2026-12-13'], IMG + 'NEWER', 'and shown');
  assert.deepEqual(d.server.read('users/ann/pledges/p-r').proofs, { '2026-12-13': IMG + 'OLD' }, 'the old one stays in the pledge, not dropped');
  assert.equal(d.server.read('users/ann/pledgeProofs/p-r_2026-12-12').kept, true, 'the same photo is just marked kept');
});
test('a same-day photo replace keeps one record, and its Undo brings the first photo back (kept flag too)', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk()), rid = `users/ann/pledgeProofs/${proofId(a.id, '2026-12-14')}`;
  await e.proof(a.id, '2026-12-14', IMG + 'A'); const r = await e.proof(a.id, '2026-12-14', IMG + 'B');
  assert.equal(d.server.read(rid).img, IMG + 'B'); assert.equal(recs(d.server, 'ann', 'pledgeProofs').length, 1);
  await r.undo(); assert.equal(d.server.read(rid).img, IMG + 'A'); assert.equal(e.raw(a.id).proofs['2026-12-14'], IMG + 'A');
  // replacing a kept (moved) photo: the new one is not kept, Undo puts the kept one back as kept
  await d.store.create('pledgeProofs', { pledge: a.id, date: '2026-12-14', img: IMG + 'K', kept: true }, { id: proofId(a.id, '2026-12-14') }); await e.load();
  const r2 = await e.proof(a.id, '2026-12-14', IMG + 'N'); assert.equal(d.server.read(rid).kept, false); await r2.undo(); assert.equal(d.server.read(rid).kept, true); assert.equal(d.server.read(rid).img, IMG + 'K');
});
test('C-3 and the old shared record (verifier M3): a record an older version wrote with a photo loses it at the next publish; a refused write is said, never silent', async () => {
  const d = device({ state: { date: '2026-12-14', min: 600 } }), e = d.engine; await e.load(); const a = await e.add(mk({ title: 'Walk' }));
  await e.invite(a.id, 'bo', 'referee'); const path = `users/ann/pledgeShares/${a.id}`;
  await d.store.create('pledgeShares', { proof: { date: '2026-12-14', img: IMG } }, { id: a.id }); assert.ok(d.server.read(path).proof, 'seeded as an older version left it (merged)');
  await e.tick(a.id, '2026-12-14'); assert.equal('proof' in d.server.read(path), false, 'the photo is gone from the shared record');
  const said = []; e.onProblem((m) => said.push(m));
  d.server.deny = (o) => (o.path === path ? 'permission-denied' : null);
  await e.tick(a.id, '2026-12-14'); await new Promise((r) => setTimeout(r, 20));
  assert.equal(said.length, 1, 'the refusal reached the screen'); assert.match(said[0], /partner can’t see the change yet/);
  d.server.deny = (o) => (o.path.includes('/pledges/') ? 'permission-denied' : null); await e.edit(a.id, { title: 'Walk every day' }); await new Promise((r) => setTimeout(r, 20));
  assert.match(said[1] || '', /not saved/, 'a refused pledge save is said too');
});
test('the shared record never carries a photo; proofFor picks the newest of the last 7 days only for an agreed referee with proofShare on', () => {
  const base = { id: 'p', title: 'Run', kind: 'own', days: [0, 1, 2, 3, 4, 5, 6], start: '2026-12-01', length: 30, misses: 2, log: {}, proofs: { '2026-12-05': IMG, '2026-12-12': IMG + 'B', '2026-12-13': IMG + 'C' } };
  const ref = { uid: 'bo', role: 'referee', state: 'agreed' };
  assert.deepEqual(proofFor({ ...base, supporter: ref, proofShare: true }, '2026-12-14'), { date: '2026-12-13', img: IMG + 'C' });
  const rec = shareRecord({ ...base, supporter: ref, proofShare: true }, '2026-12-14'); assert.equal(rec.photo, true); assert.ok(!('proof' in rec) && !('proofs' in rec));
  assert.ok(!JSON.stringify(rec).includes('data:image'), 'no photo in what every Pledge reader sees');
  assert.equal(shareRecord({ ...base, supporter: ref }, '2026-12-14').photo, false);                                   // off by default
  assert.equal(proofFor({ ...base, supporter: { ...ref, role: 'supporter' }, proofShare: true }, '2026-12-14'), null);
  assert.equal(proofFor({ ...base, supporter: { ...ref, state: 'asked' }, proofShare: true }, '2026-12-14'), null);
  assert.equal(proofFor({ ...base, supporter: ref, proofShare: true, proofs: { '2026-12-01': IMG } }, '2026-12-14'), null);   // older than 7 days
});
test('the referee copy: written only for an agreed referee with photos on, naming them; the referee sees it, a plain supporter does not; switching off deletes it', async () => {
  const { server, ann, bo } = pair(); await ann.engine.load(); const a = await ann.engine.add(mk({ title: 'Walk' }));
  await ann.engine.invite(a.id, 'bo', 'referee'); await bo.engine.answer(a.id, 'ann', true); await ann.engine.load();
  await ann.engine.edit(a.id, { proofShare: true }); await ann.engine.proof(a.id, '2026-12-14', IMG);
  const copy = server.read(`users/ann/pledgeProofShares/${a.id}`); assert.equal(copy.referee, 'bo'); assert.equal(copy.img, IMG); assert.equal(copy.date, '2026-12-14');
  assert.ok(!JSON.stringify(server.read(`users/ann/pledgeShares/${a.id}`)).includes('data:image'), 'the shared record has no photo');
  const seen = (await bo.engine.supporting()).find((x) => x.view.id === a.id); assert.deepEqual(seen.view.proof, { date: '2026-12-14', img: IMG }, 'the referee sees it');
  await ann.engine.edit(a.id, { proofShare: false }); assert.equal(server.read(`users/ann/pledgeProofShares/${a.id}`), undefined, 'switched off: deleted');
  assert.equal((await bo.engine.supporting()).find((x) => x.view.id === a.id).view.proof, null);
  // a plain supporter (not a referee) never gets a copy
  const b = await ann.engine.add(mk({ title: 'Read' })); await ann.engine.invite(b.id, 'bo', 'supporter'); await bo.engine.answer(b.id, 'ann', true); await ann.engine.load();
  await ann.engine.edit(b.id, { proofShare: true }); await ann.engine.proof(b.id, '2026-12-14', IMG); assert.equal(server.read(`users/ann/pledgeProofShares/${b.id}`), undefined);
  // stopping the referee deletes the copy too
  await ann.engine.edit(a.id, { proofShare: true }); assert.ok(server.read(`users/ann/pledgeProofShares/${a.id}`)); await ann.engine.stopSupport(a.id); assert.equal(server.read(`users/ann/pledgeProofShares/${a.id}`), undefined);
});
