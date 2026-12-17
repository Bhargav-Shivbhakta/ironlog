import test from 'node:test';
import assert from 'node:assert/strict';
import { installPress } from './press.js';

// a tiny document: listeners by name, elements with classList and closest()
function fake() {
  const L = {}, doc = { addEventListener: (n, f) => { (L[n] = L[n] || []).push(f); }, removeEventListener: (n, f) => { L[n] = (L[n] || []).filter((x) => x !== f); }, fire: (n, e = {}) => (L[n] || []).forEach((f) => f(e)) };
  const el = (match = true, extra = {}) => { const cls = new Set(); const o = { disabled: false, getAttribute: () => null, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) }, closest: (sel) => (/edit \.wgrid/.test(sel) ? null : match ? o : null), ...extra }; return o; };
  return { doc, el };
}
test('pointer down puts .is-pressed on the control at once; pointer up removes it shortly after', async () => {
  const { doc, el } = fake(); installPress(doc); const b = el();
  doc.fire('pointerdown', { button: 0, target: b }); assert.ok(b.classList.has('is-pressed'));
  doc.fire('pointerup', { target: b }); assert.ok(b.classList.has('is-pressed'), 'kept long enough to be painted once');
  await new Promise((r) => setTimeout(r, 130)); assert.ok(!b.classList.has('is-pressed'));
});
test('a cancelled pointer (a scroll began) clears it; disabled controls and non-controls are ignored; a second control replaces the first', () => {
  const { doc, el } = fake(); installPress(doc); const a = el(), b = el(), none = el(false), off = el(true, { disabled: true });
  doc.fire('pointerdown', { button: 0, target: a }); doc.fire('pointercancel', {}); assert.ok(!a.classList.has('is-pressed'));
  doc.fire('pointerdown', { button: 0, target: none }); assert.ok(!none.classList.has('is-pressed'));
  doc.fire('pointerdown', { button: 0, target: off }); assert.ok(!off.classList.has('is-pressed'));
  doc.fire('pointerdown', { button: 0, target: a }); doc.fire('pointerdown', { button: 0, target: b }); assert.ok(!a.classList.has('is-pressed') && b.classList.has('is-pressed'));
});
test('installing twice adds one set of listeners; destroy removes them', () => {
  const { doc, el } = fake(); const p = installPress(doc); assert.equal(installPress(doc), p); const b = el(); p.destroy();
  doc.fire('pointerdown', { button: 0, target: b }); assert.ok(!b.classList.has('is-pressed'));
});
