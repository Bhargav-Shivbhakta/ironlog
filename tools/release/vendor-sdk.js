#!/usr/bin/env node
'use strict';
// Vendors the Firebase JS SDK browser ES modules the app loads from its own origin (doors/sdk-pins.js; review M7), for one version:
//   node tools/release/vendor-sdk.js 10.14.1          writes vendor/firebase/10.14.1/ (5 files + NOTICE.txt) and doors/sdk-pins.js
//   node tools/release/vendor-sdk.js 10.14.1 --check  rebuilds into a scratch folder and says whether vendor/firebase/<v>/ is byte-identical
// The files are the npm package's own browser builds (firebase/firebase-<x>.js). Two changes only, as before: the other files import
// ./firebase-app.js instead of the gstatic URL, and the sourceMappingURL comment is removed. Then: open the doors on the emulator
// (tools/test/sdk-emulator.js: sign-in and Firestore) before the pin goes to main. launch audit B7.
const { execFileSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../..');
const FILES = ['firebase-app.js', 'firebase-app-check.js', 'firebase-auth.js', 'firebase-firestore.js', 'firebase-functions.js'];

function transform(name, text, version) {
  let t = text;
  if (name !== 'firebase-app.js') t = t.split(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`).join('./firebase-app.js');
  return t.replace(/\/\/# sourceMappingURL=\S+\r?\n?/g, '');
}
const sri = (buf) => 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
function pinsFile(version, hashes) {
  const now = fs.readFileSync(path.join(ROOT, 'doors/sdk-pins.js'), 'utf8');
  const h = '{ ' + FILES.map((f) => ` "${f}": "${hashes[f]}"`).join(',') + ' }';
  return now.replace(/export const SDK_VERSION = '[^']*';/, `export const SDK_VERSION = '${version}';`).replace(/export const SDK_HASHES = \{[^}]*\};/, `export const SDK_HASHES = ${h};`);
}
function build(version, out) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('give a version like 10.14.1');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fbsdk-'));
  const tgz = execFileSync('npm', ['pack', `firebase@${version}`, '--silent'], { cwd: tmp }).toString().trim().split('\n').pop();
  execFileSync('tar', ['xzf', tgz], { cwd: tmp });
  fs.mkdirSync(out, { recursive: true }); const hashes = {};
  for (const f of FILES) { const t = transform(f, fs.readFileSync(path.join(tmp, 'package', f), 'utf8'), version); fs.writeFileSync(path.join(out, f), t); hashes[f] = sri(Buffer.from(t)); }
  fs.writeFileSync(path.join(out, 'NOTICE.txt'), `Firebase JavaScript SDK ${version} (npm package \`firebase\`, the browser ES module builds), Copyright Google LLC, Apache License 2.0
(https://www.apache.org/licenses/LICENSE-2.0). Changes: the import of firebase-app.js is relative (./firebase-app.js) instead of the gstatic
URL, and the sourceMappingURL comments are removed. Made by tools/release/vendor-sdk.js. Hashes: doors/sdk-pins.js SDK_HASHES (checked before import and by app/csp.test.js).
`);
  fs.rmSync(tmp, { recursive: true, force: true });
  return hashes;
}
function main(argv) {
  const version = argv.find((a) => !a.startsWith('--')), check = argv.includes('--check');
  if (check) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fbsdk-out-')); build(version, out);
    const diff = FILES.filter((f) => !fs.readFileSync(path.join(out, f)).equals(fs.readFileSync(path.join(ROOT, 'vendor/firebase', version, f))));
    console.log(diff.length ? `vendor/firebase/${version}: differs from the npm package (${diff.join(', ')})` : `vendor/firebase/${version}: byte-identical to the npm package build`); return diff.length ? 1 : 0;
  }
  const hashes = build(version, path.join(ROOT, 'vendor/firebase', version));
  fs.writeFileSync(path.join(ROOT, 'doors/sdk-pins.js'), pinsFile(version, hashes));
  console.log(`vendor/firebase/${version} written; doors/sdk-pins.js pins ${version}`); return 0;
}
if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { transform, pinsFile, FILES };
