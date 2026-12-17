// Pull the live functions out of apps/grocery.html and apps/diet.html (read only) and run them in a sandbox, so golden tests compare against the real code.
// The live Grocery keeps everything in one `state` object; the sandbox holds it, and `setState` / `getState` move plain data in and out.
import fs from 'node:fs';
import vm from 'node:vm';

export const GROCERY_FILE = new URL('../../../apps/grocery.html', import.meta.url);
export const DIET_FILE = new URL('../../../apps/diet.html', import.meta.url);
export const haveLive = fs.existsSync(GROCERY_FILE) && fs.existsSync(DIET_FILE);

// the end of a statement or block starting at `from`: balanced ([{ }]), strings, comments and regex skipped
function endOf(src, from, stopAtSemi) {
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === "'" || c === '"' || c === '`') { const q = c; for (i++; i < src.length && src[i] !== q; i++) { if (src[i] === '\\') i++; else if (q === '`' && src[i] === '$' && src[i + 1] === '{') { i = endOf(src, i + 1, false) - 1; } } continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0 && !stopAtSemi && c === '}') return i + 1; }
    else if (c === ';' && depth === 0 && stopAtSemi) return i + 1;
  }
  throw new Error('unbalanced');
}
export function extract(src, name) {
  const re = new RegExp(`(?:^|[\\n;}])[ \\t]*((?:async )?function ${name}\\s*\\(|const ${name}\\s*=|let ${name}\\s*=)`);
  const m = re.exec(src); if (!m) throw new Error('live source not found: ' + name);
  const start = m.index + m[0].length - m[1].length;
  if (/^(const|let)/.test(m[1])) return src.slice(start, endOf(src, start, true));
  const open = src.indexOf('{', src.indexOf(')', start));
  return src.slice(start, endOf(src, open, false));
}
// names: functions/consts to load, in order. env: globals (stubs). Returns the context; ctx.run(code) evaluates more code in it.
export function loadLive(names, env = {}, file = GROCERY_FILE) {
  const src = fs.readFileSync(file, 'utf8');
  const ctx = vm.createContext({ console, Math, JSON, Set, Map, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, RegExp, Intl, ...env });
  const code = names.map((n) => extract(src, n)).join('\n');
  vm.runInContext(code + '\n;' + names.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  ctx.run = (c) => vm.runInContext(c, ctx);
  return ctx;
}
// A Date that says it is `iso` right now (an instant, e.g. '2026-12-17T10:00:00Z'); the device zone comes from process.env.TZ.
export function fakeDate(iso) {
  const NOW = new Date(iso).getTime();
  return class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
}
// the Grocery sandbox: `state`, the helpers the logic calls, and no screen. extra = more names to load.
export function groceryBox(extra = [], { now = '2026-12-17T10:00:00Z', ids = [] } = {}) {
  const logs = { toasts: [], saves: 0, confirms: [] };
  const env = { Date: fakeDate(now), localStorage: { getItem: () => null, setItem() {} }, document: { querySelectorAll: () => [], querySelector: () => ({ id: 'overview' }), getElementById: () => null }, window: { addEventListener() {} },
    confirm: () => true, toast: (t) => logs.toasts.push(t), save: () => { logs.saves++; }, renderPage() {}, renderPlan() {}, renderPantry() {}, renderCatalog() {}, renderHistory() {}, renderBudget() {}, go() {}, closeModal() {}, setTimeout() {}, clearTimeout() {} };
  const names = ['clone', 'money', 'num', 'round', 'esc', 'MACRO_KEYS', 'emptyMacros', 'UNIT_TO_BASE', 'UNIT_BASE_KIND', 'baseKindOf', 'PRODUCT_MACROS', 'PRODUCT_DEFAULTS', 'PRODUCTS', 'SKIN_PRODUCTS', 'ensureProductDetail', 'SCHEDULE', 'TJ',
    'isoOf', 'todayISO', 'nextSaturday', 'cycleWeek', 'cycle', 'weekLabel', 'addDays', 'dayNum', 'weekRange', 'currentWeek', 'shoppingWeek', 'product', 'pantryStatus', 'pantryFull', 'logStockUse', 'predictUsage', 'cycleBoundaryDate',
    'predictedNeeds', 'addPredictedToWeek', 'addAllPredicted', 'ensureWeek', 'openQty', 'remaining', 'lineStatus', 'plannedCost', 'actualCost', 'itemName', 'itemStore', 'categoryOf', 'itemCategory', 'line', 'updateLine', 'stepLine',
    'unbuyLine', 'removeLine', 'logPurchase', 'shopToggle', 'addToWeek', 'applyRollover', 'finishTrip', 'weekLabel', 'resetWeekLines', 'addLowStockToWeek', 'pantryAssumeFull', 'pantryChange', 'migrateCatalog', 'deleteProduct', 'saveProduct', 'productInCategory', 'inCategory', ...extra];
  const uniq = [...new Set(names)];
  // `const` and `let` in the live file are not on globalThis: load them through a wrapper that exports them
  const ctx = loadLive(uniq.filter((n) => !['clone', 'money', 'num', 'round', 'esc'].includes(n)), env);
  ctx.run(`var clone=x=>JSON.parse(JSON.stringify(x)),money=n=>(Number(n||0)<0?'-$':'$')+Math.abs(Number(n||0)).toFixed(2),num=v=>Math.max(0,Number(v)||0),round=(n,d=1)=>Number(Number(n||0).toFixed(d));`);
  ctx.run('var state=null,activeCategory="all";var $=function(id){return globalThis.__els&&globalThis.__els[id]||{value:"",innerHTML:"",textContent:"",style:{},classList:{add(){},remove(){}}}};');
  ctx.logs = logs; ctx.document = env.document;
  ctx.setState = (s) => { ctx.run('state=' + JSON.stringify(s)); };
  ctx.getState = () => JSON.parse(ctx.run('JSON.stringify(state)'));
  return ctx;
}
// the live catalogue and cycle as plain data (for tests only; read from the live file, never copied into this repo)
export function liveCatalogue(ctx) { return { products: JSON.parse(ctx.run('JSON.stringify(PRODUCTS)')), schedule: JSON.parse(ctx.run('JSON.stringify(SCHEDULE)')), tj: JSON.parse(ctx.run('JSON.stringify(TJ)')), defaults: JSON.parse(ctx.run('JSON.stringify(PRODUCT_DEFAULTS)')), macros: JSON.parse(ctx.run('JSON.stringify(PRODUCT_MACROS)')) }; }
