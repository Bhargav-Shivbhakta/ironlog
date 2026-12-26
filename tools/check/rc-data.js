// DATA: the kind registry (data/kinds.js), docs/DATA-MODEL.md section "Kinds, rules and engines", firestore.rules and
// test/rules must agree. Fails when a kind is in one place and not the others, when the rules class differs from the registry,
// or when no rules test covers a kind. Pure `analyse()` is tested in rc-data.test.js. Structures only: never prints data.
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const L = require('./lib');

const SPECIAL = ['shares', 'changes', 'inbox', 'healthInbox', 'pushSubscriptions', 'pledgeProofShares'];        // own match blocks in firestore.rules (healthInbox: functions write, the person reads and clears; pushSubscriptions: registerPush writes, the person reads)
const FILE_LETTER = { personal: 'p', grants: 'g', household: 'h', circles: 'c', 'functions-only': 'f' };
const CLASS_FNS = [['S', 'shareableKind'], ['N', 'neverShareable'], ['X', 'specialKind'], ['D', 'dayKind'], ['F', 'ownerFixedKind'],
  ['Hh', 'householdKind'], ['HD', 'householdDayKind'], ['C', 'circleKind']];
const SENS = ['H', 'H+', 'M', 'M+', 'M-low', 'T', 'P', 'D', 'S', 'inherits', '—'];
const ALIAS = { households: /\bH\s*\+\s*['"`]\// };                                // kinds the tests reach through a constant

function parseRules(text) {
  const sets = {};
  for (const [letter, fn] of CLASS_FNS) {
    const m = text.match(new RegExp('function ' + fn + '\\(k\\) \\{([^}]*)\\}'));
    sets[letter] = new Set(m ? [...m[1].split('\n').filter(l => !l.trim().startsWith('//')).join('\n').matchAll(/'([A-Za-z]+)'/g)].map(x => x[1]) : []);
  }
  return sets;
}
function parseDoc(text) {
  const lines = text.split('\n'), start = lines.findIndex(l => /^## .*Kinds, rules and engines/.test(l));
  if (start < 0) return { found: false, rows: new Map(), codes: new Set() };
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l)); if (end < 0) end = lines.length;
  const rows = new Map(), codes = new Set();
  for (const l of lines.slice(start, end)) {
    const m = l.match(/^\| `([A-Za-z]+)` \|(.*)\|\s*$/);
    if (m) { const c = m[2].split('|').map(x => x.trim().replace(/^`|`$/g, '')); rows.set(m[1], { path: c[0], engine: c[1], sharing: c[2], rules: c[3], tests: c[4], retention: c[5], sens: c[6] }); }
    const r = l.match(/^\| (R\d+) \|/); if (r) codes.add(r[1]);
  }
  return { found: true, rows, codes };
}
const named = (kind, tests) => Object.entries(tests).filter(([f, s]) => FILE_LETTER[f] && (new RegExp('[\'"/ ]' + kind + '[\'"/ ]').test(s) || (ALIAS[kind] && ALIAS[kind].test(s)))).map(([f]) => FILE_LETTER[f]).sort();
const cls = i => i.share === 'ref' ? 'named reader' : i.scope === 'U' ? (i.share === 'S' ? 'S' : 'never') : i.scope === 'H' ? 'hh' : (i.share === 'S' ? 'S+hh' : 'never+hh');

// inp: {kinds, server, docText, rulesText, tests: {name: text}}. Returns {problems: [[kind, what]], info}
function analyse({ kinds, server, docText, rulesText, tests }) {
  const P = [], add = (k, w) => P.push([k, w]);
  const doc = parseDoc(docText), R = parseRules(rulesText);
  if (!doc.found) return { problems: [['—', 'docs/DATA-MODEL.md has no section "Kinds, rules and engines"']], info: {} };
  const reg = Object.keys(kinds), srv = Object.keys(server);
  const gen = tests['kinds'] || '';
  const generated = /data\/kinds|kinds\.registry/.test(gen) && /assertSucceeds/.test(gen) && /assertFails/.test(gen);
  if (!generated) add('(all kinds)', 'test/rules/kinds.test.js is missing or no longer reads the registry with an allow and a deny');
  const only = Object.fromEntries(Object.entries(tests).filter(([f]) => f !== 'kinds'));
  let genOnly = 0;
  const checkCells = (k, d) => {
    if (!d.engine || d.engine.includes('??')) add(k, 'doc row has no owner engine');
    if (!/^R\d+$/.test(d.retention) || !doc.codes.has(d.retention)) add(k, `retention "${d.retention}" is not a code in the legend`);
    if (!SENS.includes(d.sens)) add(k, `sensitivity "${d.sens}" is not in the legend`);
  };
  const checkTests = (k, d, mustName) => {
    const want = named(k, only), have = (d.tests || '').split(/\s+/).filter(x => x && x !== 'G').sort();
    if (want.join(' ') !== have.join(' ')) add(k, `doc Tests column says "${d.tests}", the test files that name it are "${['G', ...want].join(' ')}"`);
    if (mustName && !want.length) add(k, 'no rules test names this function-only collection');
    return want.length;
  };
  for (const k of reg) {
    const i = kinds[k], d = doc.rows.get(k);
    const special = SPECIAL.includes(k);
    // registry class -> the rules functions that must list it (and the ones that must not)
    const mustIn = [], mustNot = [];
    if (special) mustIn.push('X'); else {
      if (i.scope !== 'H') (i.share === 'S' ? mustIn : mustIn).push(i.share === 'S' ? 'S' : 'N');
      if (i.scope !== 'H') mustNot.push(i.share === 'S' ? 'N' : 'S');
      if (i.scope === 'H') mustNot.push('S', 'N');
      if (i.scope !== 'U') mustIn.push('Hh'); else mustNot.push('Hh');
      if (i.scope !== 'U' && i.id !== 'fixed') mustNot.push('HD');
      mustNot.push('X');
    }
    for (const l of mustIn) if (!R[l].has(k)) add(k, `registry says ${cls(i)} but firestore.rules ${CLASS_FNS.find(c => c[0] === l)[1]} does not list it`);
    for (const l of mustNot) if (R[l].has(k)) add(k, `registry says ${cls(i)} but firestore.rules ${CLASS_FNS.find(c => c[0] === l)[1]} lists it`);
    if (!d) { add(k, 'in data/kinds.js but not in the DATA-MODEL.md table'); continue; }
    const letters = CLASS_FNS.filter(([l]) => R[l].has(k)).map(([l]) => l).join(' ') || '—';
    if (d.rules !== letters) add(k, `doc Rules column says "${d.rules}", firestore.rules says "${letters}"`);
    if (d.sharing !== cls(i)) add(k, `doc Sharing says "${d.sharing}", registry says "${cls(i)}"`);
    const wantPath = i.scope === 'U' ? `users/{uid}/${k}/{id}` : i.scope === 'H' ? `households/{hid}/${k}/{id}` : `users/{uid}/${k}/{id} or households/{hid}/${k}/{id}`;
    if (d.path !== wantPath) add(k, `doc Path says "${d.path}", registry scope ${i.scope} gives "${wantPath}"`);
    checkCells(k, d);
    const n = checkTests(k, d, special);
    if (!n && !special) genOnly++;
  }
  for (const k of srv) {
    const d = doc.rows.get(k);
    if (!d) { add(k, 'function-only collection missing from the DATA-MODEL.md table'); continue; }
    checkCells(k, d); checkTests(k, d, true);
    const own = new RegExp('match /(users/\\{uid\\}/|households/\\{hid\\}/|circles/\\{cid\\}/)?' + k + '\\b').test(rulesText) || (k === 'households' && /match \/households\//.test(rulesText)) || (k === 'circles' && /match \/circles\//.test(rulesText));
    const top = new RegExp('match /' + k + '/').test(rulesText);
    if (d.rules === 'X' && !R.X.has(k)) add(k, 'doc says it is in specialKind; firestore.rules does not list it');
    if (d.rules === 'C' && !R.C.has(k)) add(k, 'doc says it is in circleKind; firestore.rules does not list it');
    if (d.rules === 'own match' && !own) add(k, 'doc says it has its own match block; firestore.rules has none');
    if (d.rules === 'none (denied)' && (top || R.S.has(k) || R.N.has(k) || R.X.has(k))) add(k, 'doc says no client rule; firestore.rules has one');
  }
  for (const [k] of doc.rows) if (!kinds[k] && !server[k]) add(k, 'in the DATA-MODEL.md table but in neither data/kinds.js nor SERVER_KINDS');
  for (const l of ['S', 'N', 'X', 'Hh', 'C']) for (const k of R[l]) if (!kinds[k] && !server[k]) add(k, `firestore.rules ${CLASS_FNS.find(c => c[0] === l)[1]} lists it; not in data/kinds.js or SERVER_KINDS`);
  return { problems: P, info: { kinds: reg.length, server: srv.length, rows: doc.rows.size, genOnly } };
}

async function run() {
  const ROOT = L.ROOT, rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const mod = await import(pathToFileURL(path.join(ROOT, 'data/kinds.js')).href);
  const dir = path.join(ROOT, 'test/rules'), tests = {};
  for (const f of fs.readdirSync(dir)) if (/\.test\.js$/.test(f)) tests[f.replace('.test.js', '')] = fs.readFileSync(path.join(dir, f), 'utf8');
  const { problems, info } = analyse({ kinds: mod.KINDS, server: mod.SERVER_KINDS, docText: rd('docs/DATA-MODEL.md'), rulesText: rd('firestore.rules'), tests });
  return { id: 'DATA', title: 'Kinds, rules, tests and docs agree', status: problems.length ? 'FAIL' : 'PASS',
    summary: problems.length ? `${problems.length} mismatch(es) between data/kinds.js, DATA-MODEL.md section 5, firestore.rules and test/rules`
      : `${info.kinds} kinds + ${info.server} function-only collections in all four places; ${info.genOnly} kinds covered by the per-kind rules test only (not named elsewhere)`,
    head: ['kind', 'problem'], rows: problems, count: problems.length };
}
module.exports = { run, analyse, parseDoc, parseRules, named };
