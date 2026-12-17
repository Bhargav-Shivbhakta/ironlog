import { addDays } from '../../time/civil.js';
// seeded random (mulberry32) so a failing case can be repeated
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
export const ZONES = ['UTC', 'Asia/Kolkata', 'America/Los_Angeles'];       // three device zones (the live code reads the device clock and local midnights)
export function inZones(fn, zones = ZONES) { const old = process.env.TZ; try { for (const z of zones) { process.env.TZ = z; fn(z); } } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } }
export const p2 = (n) => String(n).padStart(2, '0');
export const T = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
export const dates = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));
// a Date whose "now" is fixed (the live code calls new Date() with no arguments)
export function fakeDate(ms) { return class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(ms); } static now() { return ms; } }; }
let seq = 0;
export function randBlocks(r, n = null) {
  const k = n == null ? int(r, 0, 9) : n, out = []; let t = int(r, 240, 420);
  const names = ['Gym', 'Breakfast', 'Deep work', 'Lunch', 'Tidy up', 'Study', 'Free time', 'Walk', 'Dinner', 'Wind down', 'Skin care', 'Reset', 'Laundry', 'Sleep'];
  for (let i = 0; i < k && t < 1400; i++) { const len = int(r, 3, 24) * 5, s = t; t += len; out.push({ start: T(s % 1440), end: T((s + len) % 1440), activity: pick(r, names), id: 'b' + ++seq }); t += int(r, 0, 3) * 5; }
  return out;
}
