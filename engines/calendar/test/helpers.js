// seeded random so a failing case can be repeated; three device zones (the live code reads the device clock)
import { addDays } from '../../time/civil.js';
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
export const ZONES = ['UTC', 'Asia/Kolkata', 'America/Los_Angeles'];
export function inZones(fn, zones = ZONES) { const old = process.env.TZ; try { for (const z of zones) { process.env.TZ = z; fn(z); } } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } }
export const p2 = (n) => String(n).padStart(2, '0');
export const T = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
export const dates = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));
