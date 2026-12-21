'use strict';
// Runs a piece of the OLD Home Hub's own code (read only, in a sandbox) so verify can read old data exactly the old app's way
// (copiers review 2, fix 5). Today: the Hub's water load (assets/app.js ensureWater with WATER_BASE, wObj, wDefGoal).
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', '..', 'assets', 'app.js');

function endOf(src, from, stopAtSemi) {        // balanced brackets, strings and comments skipped
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === "'" || c === '"' || c === '`') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0 && !stopAtSemi && c === '}') return i + 1; }
    else if (c === ';' && depth === 0 && stopAtSemi) return i + 1;
  }
  throw new Error('old code: unbalanced');
}
function extract(src, name) {
  const m = new RegExp('(?:^|[\\n;}])[ \\t]*((?:async )?function ' + name + '\\s*\\(|const ' + name + '\\s*=)').exec(src); if (!m) throw new Error('old code: ' + name + ' not found');
  const start = m.index + m[0].length - m[1].length;
  if (/^const/.test(m[1])) return src.slice(start, endOf(src, start, true));
  return src.slice(start, endOf(src, src.indexOf('{', src.indexOf(')', start)), false));
}
// the old Hub's water state for one stored document (the {json} payload as parsed), as ensureWater builds it
async function oldWaterState(doc, profile = 'Profile') {
  const src = fs.readFileSync(APP, 'utf8');
  const code = ['WATER_BASE', 'wObj', 'wDefGoal', 'ensureWater'].map((n) => extract(src, n)).join('\n');
  const ctx = vm.createContext({ JSON, Object, Array, Number, String, Math, window: {}, state: { profile }, safeJson: (t, d) => { try { return JSON.parse(t); } catch (e) { return d; } },
    profileRef: () => ({ get: async () => ({ exists: doc != null, data: () => ({ json: JSON.stringify(doc) }) }) }) });
  vm.runInContext(code + '\n;globalThis.__run=ensureWater;', ctx, { timeout: 2000 });
  await ctx.__run();
  return JSON.parse(JSON.stringify(ctx.state.water));
}
module.exports = { oldWaterState, extract };
