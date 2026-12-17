// Cut the live To-Do rules out of assets/todo-core.js (read only) and run them in a sandbox, so golden tests compare against the real code.
import fs from 'node:fs';
import vm from 'node:vm';

export const LIVE_FILE = new URL('../../../assets/todo-core.js', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE);
let core = null;
export function live() {
  if (core) return core;
  const ctx = vm.createContext({ console, Set, Date, Math, JSON, Object, Array, String, Number, RegExp, isFinite, parseInt, parseFloat });
  vm.runInContext(fs.readFileSync(LIVE_FILE, 'utf8'), ctx);
  core = ctx.TodoCore; return core;
}
// the live app's two people (the live parser knows them by name); the golden tests give the new parser the same two, then made-up names
export const LIVE_PEOPLE = [{ id: 'Anusha', name: 'Anusha', aliases: ['anu', 'anushaa'] }, { id: 'Bhargav', name: 'Bhargav', aliases: ['bhargu', 'bharg', 'bhar'] }];
export const ZONES = ['UTC', 'Pacific/Auckland', 'America/Los_Angeles', 'Asia/Kolkata'];
export function inZone(zone, fn) { const old = process.env.TZ; process.env.TZ = zone; try { return fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } }
