#!/usr/bin/env node
'use strict';
// npm audit of the Firebase JS SDK version the BROWSER loads (doors/sdk-pins.js SDK_VERSION, vendored in vendor/firebase/<v>/; launch
// audit B7). No package.json installs it, so `npm audit` never saw it. This makes a lockfile for firebase@<pin> in a scratch folder and audits
// it (production dependencies). High or critical fails, except advisories in packages the browser builds cannot contain: the npm package
// also carries Node-only transports (@grpc/grpc-js for Firestore on Node, undici for fetch on Node), which the browser ES modules we vendor
// do not include. That is checked, not assumed: their code must not appear in any vendored file.
//   node tools/release/sdk-audit.js            (CI: .github/workflows/checks.yml, audit job)
const { execFileSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const NODE_ONLY = { '@grpc/grpc-js': /@grpc\/grpc-js|grpc-js|new Http2|require\("http2"\)/, undici: /\bundici\b/ };
const BAD = new Set(['high', 'critical']);

// audit JSON (npm 7+) + the vendored files' text -> {fails:[{name, severity}], waived:[{name, severity, via}], leaked:[names]}
function judge(audit, bundles) {
  const v = (audit && audit.vulnerabilities) || {}, leaked = Object.keys(NODE_ONLY).filter((n) => NODE_ONLY[n].test(bundles));
  // a package is waived when every advisory under it comes from a Node-only package whose code is not in the bundles
  const roots = (name, seen = new Set()) => { if (seen.has(name)) return []; seen.add(name); const x = v[name]; if (!x) return [name];
    return (x.via || []).flatMap((w) => (typeof w === 'string' ? roots(w, seen) : [name])); };
  const fails = [], waived = [];
  for (const [name, x] of Object.entries(v)) {
    if (!BAD.has(x.severity)) continue;
    const from = [...new Set(roots(name))], ok = from.every((r) => r in NODE_ONLY && !leaked.includes(r));
    (ok ? waived : fails).push({ name, severity: x.severity, via: from });
  }
  return { fails, waived, leaked };
}
const pin = () => /export const SDK_VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'doors/sdk-pins.js'), 'utf8'))[1];
function main() {
  const version = pin(), dir = path.join(ROOT, 'vendor/firebase', version);
  const bundles = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdk-audit-'));
  fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'sdk-audit', private: true, dependencies: { firebase: version } }));
  execFileSync('npm', ['i', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: tmp, stdio: 'ignore' });
  let out; try { out = execFileSync('npm', ['audit', '--omit=dev', '--json'], { cwd: tmp }).toString(); } catch (e) { out = String(e.stdout || ''); }   // npm audit exits 1 when it finds anything
  const r = judge(JSON.parse(out || '{}'), bundles);
  let latest10 = '?'; try { latest10 = JSON.parse(execFileSync('npm', ['view', 'firebase@10', 'version', '--json'], { cwd: tmp }).toString()); latest10 = Array.isArray(latest10) ? latest10[latest10.length - 1] : latest10; } catch { /* offline */ }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`browser Firebase SDK pin ${version} (latest 10.x: ${latest10})`);
  for (const w of r.waived) console.log(`  waived ${w.severity} ${w.name}: only through ${w.via.join(', ')}, Node-only, not in vendor/firebase/${version}`);
  for (const n of r.leaked) console.log(`  FAIL ${n} code found in vendor/firebase/${version}: it is not Node-only after all`);
  for (const f of r.fails) console.log(`  FAIL ${f.severity} ${f.name} (from ${f.via.join(', ')})`);
  const bad = r.fails.length + r.leaked.length;
  console.log(bad ? `sdk-audit: FAIL (${bad})` : 'sdk-audit: no high or critical advisory reaches the browser SDK'); return bad ? 1 : 0;
}
if (require.main === module) process.exit(main());
module.exports = { judge, NODE_ONLY };
