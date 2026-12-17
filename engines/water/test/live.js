// Pull the live Water functions out of assets/app.js (read only) and run them in a sandbox, so golden tests compare against the real code.
import fs from 'node:fs';
import vm from 'node:vm';
import { extract } from '../../diet/test/live.js';

export const LIVE_FILE = new URL('../../../assets/app.js', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE);
const src = () => fs.readFileSync(LIVE_FILE, 'utf8');
const NAMES = ['minutes', 'addDays', 'OZ_ML', 'waterSips', 'waterTotal', 'waterGoalFor', 'waterFmt', 'waterToUnit', 'waterFromUnit', 'waterStreak', 'waterPlan', 'waterPlanList', 'wFill', 'wStatus',
  'waterNearest', 'waterCommit', 'waterAddSip', 'waterRemoveSips', 'waterRestoreSips', 'waterSetTotal', 'waterDue', 'waterPlanChanged'];

// the live code works on globals: `state.water`, `today()`, `wNow()`. G holds them; every call sets G first.
export function loadWater() {
  const G = { state: { water: null }, todayKey: '2026-12-14', nowMin: 600, n: 0, snooze: {} };
  const env = { state: G.state, today: () => G.todayKey, wNow: () => G.nowMin, wId: () => 's' + ++G.n, saveWater() {}, pantryWater() {}, pushWaterToGym() {}, waterSnooze: G.snooze,
    Date, toast() {}, waterRepaintAll() {}, waterPlanChanged: null };
  const ctx = vm.createContext({ console, Math, JSON, Set, Object, Array, String, Number, isFinite, parseFloat, parseInt, ...env });
  const text = src(), grab = (n) => { const m = new RegExp('\\nconst ' + n + '\\s*=').exec(text); if (!m) return extract(text, n); const a = m.index + 1; return text.slice(a, text.indexOf('\n', a)); };
  const code = NAMES.map(grab).join('\n');
  vm.runInContext(code + ';' + NAMES.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  return { G, L: ctx };
}
// the pace pill chain inside waterPaint, and the Auto-plan handler, wrapped as functions
export function livePace() {
  const s = src(), a = s.indexOf('const s0=minutes(w.start),e0=minutes(w.end),frac='), b = s.indexOf('\n', a), c = s.indexOf("if(t>=G){pcls=' hit'"), d = s.indexOf("behind pace'}", c) + "behind pace'}".length;
  if (a < 0 || c < 0) throw new Error('live pace code not found');
  const body = s.slice(a, b) + "\nlet pace='',pcls='';\n" + s.slice(c, d) + '\nreturn {pace,pcls};';
  return new Function('minutes', 'waterFmt', 'time12', 'w', 'S', 'nowM', 'k', 'isT', 'past', 'G', 't', body);
}
export function liveAuto(L, G) {
  const s = src(), a = s.indexOf("const d=today(),pl=waterPlanList(d),before=JSON.stringify(pl)"), b = s.indexOf("state.water.plans[d]=kept.concat(", a), e = s.indexOf('\n', b);
  if (a < 0 || b < 0) throw new Error('live auto-plan code not found');
  const body = s.slice(a, e);
  return new Function('state', 'today', 'waterPlanList', 'minutes', 'wNow', 'waterGoalFor', 'waterTotal', 'wFill', 'toast', 'wId', 'w', body.replace(/,s0=minutes\(w\.start\)/, ',s0=minutes(w.start)'));
}
