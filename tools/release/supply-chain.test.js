'use strict';
// Supply chain (release hardening 2026-12-26): what CI runs and what npm installs must be exactly what was reviewed.
//   1. every GitHub Action is pinned to a full commit SHA (a tag like @v4 can be moved by whoever controls the action's repo)
//   2. every global tool a workflow installs (`npm i -g`) names an exact version, with --ignore-scripts
//   3. every lockfile resolves only from registry.npmjs.org, with an integrity hash, and every direct dependency is a known, real package
//      (an AI-written package.json can name a package that does not exist, or a look-alike: a new name has to be added here on purpose)
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const WF = path.join(ROOT, '.github/workflows');
const workflows = fs.readdirSync(WF).filter((f) => /\.ya?ml$/.test(f)).map((f) => ({ f, text: fs.readFileSync(path.join(WF, f), 'utf8') }));

// The direct dependencies we chose, by package.json. Adding one = a review of the name, the publisher and the licence (docs: HARDENING.md item 3/4).
const KNOWN = new Set(['firebase-admin', 'firebase-functions', 'firebase', 'firebase-tools', '@firebase/rules-unit-testing', 'esbuild',
  '@capacitor/core', '@capacitor/ios', '@capacitor/cli']);
const GLOBAL_TOOLS = new Set(['playwright', 'pngjs', 'esbuild', 'axe-core', 'firebase-tools']);

test('every GitHub Action is pinned to a full commit SHA', () => {
  const bad = [];
  for (const { f, text } of workflows) for (const m of text.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)/gm)) {
    const ref = m[1]; if (ref.startsWith('./')) continue;                     // a local action in this repo
    if (!/@[0-9a-f]{40}$/.test(ref)) bad.push(`${f}: ${ref}`);
  }
  assert.deepEqual(bad, [], 'pin these to a commit SHA (keep the tag as a comment)');
});

test('every global npm tool in a workflow has an exact version and --ignore-scripts', () => {
  const bad = []; let seen = 0;
  for (const { f, text } of workflows) for (const m of text.matchAll(/npm (?:i|install) -g ([^\n&|;)]*)/g)) {
    const args = m[1].trim().split(/\s+/);
    if (!args.includes('--ignore-scripts')) bad.push(`${f}: no --ignore-scripts in "npm i -g ${m[1].trim()}"`);
    for (const a of args) {
      if (a.startsWith('-')) continue;
      if (/^"?\$/.test(a)) { const v = /\$\{?(\w+)/.exec(a)[1]; const def = new RegExp(`^\\s*${v}:\\s*([^\\s#]+)`, 'm').exec(text); if (!def || !/@\d+\.\d+\.\d+$/.test(def[1])) bad.push(`${f}: ${a} is not set to an exact version`); seen++; continue; }
      const at = a.lastIndexOf('@'); const name = at > 0 ? a.slice(0, at) : a; const ver = at > 0 ? a.slice(at + 1) : '';
      if (!/^\d+\.\d+\.\d+$/.test(ver)) bad.push(`${f}: ${a} has no exact version`);
      if (!GLOBAL_TOOLS.has(name)) bad.push(`${f}: ${name} is not a known tool`);
      seen++;
    }
  }
  assert.ok(seen > 5, 'found the workflow installs'); assert.deepEqual(bad, []);
});

test('lockfiles: npm registry only, every package has an integrity hash', () => {
  const locks = ['functions', 'tools/release', 'test/rules'].map((d) => path.join(ROOT, d, 'package-lock.json'));
  for (const l of locks) {
    const j = JSON.parse(fs.readFileSync(l, 'utf8')); const bad = [];
    for (const [k, v] of Object.entries(j.packages || {})) {
      if (!k || v.link) continue;
      if (!v.integrity || !/^sha(512|384|256)-/.test(v.integrity)) bad.push(k + ': no integrity');
      if (v.resolved && !v.resolved.startsWith('https://registry.npmjs.org/')) bad.push(k + ': ' + v.resolved);
    }
    assert.deepEqual(bad, [], path.relative(ROOT, l));
  }
});

test('every direct dependency is a reviewed package name; deployed and shipped ones are exact or locked', () => {
  const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git', 'dist'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === 'package.json') files.push(p); } };
  walk(ROOT);
  const unknown = []; const unlocked = [];
  for (const f of files) {
    const p = JSON.parse(fs.readFileSync(f, 'utf8')); const dir = path.dirname(f); const locked = fs.existsSync(path.join(dir, 'package-lock.json'));
    for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) for (const [name, range] of Object.entries(p[kind] || {})) {
      if (!KNOWN.has(name)) unknown.push(`${path.relative(ROOT, f)}: ${name}`);
      if (kind === 'dependencies' && !locked && !/^\d+\.\d+\.\d+$/.test(range)) unlocked.push(`${path.relative(ROOT, f)}: ${name}@${range}`);
    }
  }
  assert.deepEqual(unknown, [], 'a new dependency: check it is the real package (publisher, downloads, repo), then add it to KNOWN');
  assert.deepEqual(unlocked, [], 'a runtime dependency with neither a lockfile nor an exact version');
});
