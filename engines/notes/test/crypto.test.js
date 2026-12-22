import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../crypto.js';

const IT = 1000;                                              // small round count so the tests are quick; the real default is 600,000
test('create a vault: a passcode opens it, a wrong one does not, the recovery key opens it, and the key shown is well formed', async () => {
  const { vault, dek, recoveryKey } = await C.createVault({ passcode: 'correct horse battery', iter: IT });
  assert.match(recoveryKey, /^([A-Z2-9]{4}-){8}[A-Z2-9]{4}$/); assert.ok(await C.recoveryValid(recoveryKey)); assert.equal(await C.recoveryValid(recoveryKey.replace(/^./, (c) => (c === 'A' ? 'B' : 'A'))), false);
  const blob = await C.sealDoc(dek, 'n1', { title: 'Medicine plan', html: 'morning: 2 pills' });
  const k1 = await C.unlockWithPasscode(vault, 'correct horse battery'); assert.deepEqual(await C.openDoc(k1, 'n1', blob), { title: 'Medicine plan', html: 'morning: 2 pills' });
  await assert.rejects(C.unlockWithPasscode(vault, 'correct horse batterX'), { code: 'wrong' });
  const k2 = await C.unlockWithRecovery(vault, recoveryKey.toLowerCase().replace(/-/g, ' ')); assert.equal((await C.openDoc(k2, 'n1', blob)).title, 'Medicine plan');
  await assert.rejects(C.unlockWithRecovery(vault, 'AAAA-BBBB'), { code: 'typo' });
});
test('nothing readable is stored: the blob and the vault hold no word of the note, and the same text seals differently each time', async () => {
  const { vault, dek } = await C.createVault({ passcode: 'a long unusual passphrase', iter: IT }), a = await C.sealDoc(dek, 'n1', { title: 'Bank pin 4821' }), b = await C.sealDoc(dek, 'n1', { title: 'Bank pin 4821' });
  const dump = JSON.stringify({ vault, a }); assert.ok(!/Bank|4821| pin/i.test(dump));   // "pin" alone turns up by chance in random base64 assert.notEqual(a.ct, b.ct); assert.ok(!dump.includes('long unusual'));
});
test('a blob cannot be moved to another note, edited, or opened with another key', async () => {
  const { dek } = await C.createVault({ passcode: 'passphrase number one', iter: IT }), other = (await C.createVault({ passcode: 'passphrase number two', iter: IT })).dek, blob = await C.sealDoc(dek, 'n1', { t: 1 });
  await assert.rejects(C.openDoc(dek, 'n2', blob), { code: 'wrong' }); await assert.rejects(C.openDoc(other, 'n1', blob), { code: 'wrong' });
  const bytes = C.unb64(blob.ct); bytes[3] ^= 1; await assert.rejects(C.openDoc(dek, 'n1', { ...blob, ct: C.b64(bytes) }), { code: 'wrong' }); await assert.rejects(C.openDoc(dek, 'n1', { v: 9 }), { code: 'bad-blob' });
});
test('change the passcode: the old one stops working, the notes still open; a new recovery key replaces the old one', async () => {
  const { vault, dek } = await C.createVault({ passcode: 'first passphrase here', iter: IT }), blob = await C.sealDoc(dek, 'n1', { x: 'y' }), raw = await C.unlockRaw(vault, 'passcode', 'first passphrase here');
  const v2 = await C.rewrapPasscode(vault, raw, 'second passphrase here', IT); await assert.rejects(C.unlockWithPasscode(v2, 'first passphrase here'), { code: 'wrong' }); assert.deepEqual(await C.openDoc(await C.unlockWithPasscode(v2, 'second passphrase here'), 'n1', blob), { x: 'y' });
  const n = await C.newRecoveryFor(v2, raw); assert.equal(n.vault.recoveryConfirmed, false); assert.deepEqual(await C.openDoc(await C.unlockWithRecovery(n.vault, n.recoveryKey), 'n1', blob), { x: 'y' });
});
test('a passkey (PRF) can open it, and nothing else without the authenticator', async () => {
  const { vault, dek } = await C.createVault({ passcode: 'passphrase for passkey', iter: IT }), blob = await C.sealDoc(dek, 'n1', { z: 1 }), raw = await C.unlockRaw(vault, 'passcode', 'passphrase for passkey');
  const secret = (salt) => Uint8Array.from(salt, (b) => b ^ 0x5a), v2 = await C.addPasskey(vault, raw, { credId: 'cred1', prf: async (s) => secret(s) });
  assert.deepEqual(await C.openDoc(await C.keyOf(await C.unlockWithPasskey(v2, async (s) => secret(s))), 'n1', blob), { z: 1 }); await assert.rejects(C.unlockWithPasskey(v2, async (s) => Uint8Array.from(s, (b) => b ^ 1)), { code: 'wrong' }); await assert.rejects(C.unlockWithPasskey(vault, async (s) => s), { code: 'no-passkey' });
});
test('passcode strength in plain words; a weak one is refused', async () => {
  assert.equal(C.strength('abc').level, 'short'); assert.equal(C.strength('123456789').ok, false); assert.equal(C.strength('1234567890').ok, false); assert.equal(C.strength('aaaaaaaaaa').ok, false); assert.equal(C.strength('Tr1cky-Phrase!').level, 'strong');
  await assert.rejects(C.createVault({ passcode: '1234', iter: IT }), { code: 'weak-passcode' });
});
test('files on a locked note are sealed too, and bound to the file id', async () => {
  const { dek } = await C.createVault({ passcode: 'files passphrase ok', iter: IT }), data = Uint8Array.from({ length: 500 }, (_, i) => i % 251), sealed = await C.sealBytes(dek, 'f1', data);
  assert.notDeepEqual([...sealed.slice(12, 40)], [...data.slice(0, 28)]); assert.deepEqual([...(await C.openBytes(dek, 'f1', sealed))], [...data]); await assert.rejects(C.openBytes(dek, 'f2', sealed), { code: 'wrong' });
});
