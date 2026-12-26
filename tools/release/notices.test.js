'use strict';
// Third-party notices ship with the third-party files (release hardening 2026-12-26). Apache 2.0 (Firebase, ZXing) asks for a copy of the
// licence, ISC and MIT (Lucide, Feather, Tabler) for the copyright and permission notice in every copy, and the OFL (Inter, Newsreader) for
// the licence with the fonts. The built icon sprite drops its comments, so vendor/NOTICES.txt carries them, and the build ships it.
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const NOTICES = read('vendor/NOTICES.txt');

test('every vendored library, icon set and font is named in vendor/NOTICES.txt with its version and licence', () => {
  const sdk = /export const SDK_VERSION = '([\d.]+)'/.exec(read('doors/sdk-pins.js'))[1];
  assert.ok(fs.existsSync(path.join(ROOT, 'vendor/firebase', sdk, 'NOTICE.txt')));
  assert.match(NOTICES, new RegExp(`Firebase JavaScript SDK ${sdk.replace(/\./g, '\\.')}[\\s\\S]*Apache License 2\\.0`));
  for (const f of fs.readdirSync(path.join(ROOT, 'vendor/zxing')).filter((x) => x.endsWith('.js'))) {
    const v = /zxing-library-([\d.]+)\.min\.js/.exec(f)[1]; assert.match(NOTICES, new RegExp(`@zxing/library\\) ${v.replace(/\./g, '\\.')}`), f);
  }
  const vendors = fs.readdirSync(path.join(ROOT, 'vendor'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  assert.deepEqual(vendors, ['firebase', 'zxing'], 'a new vendored library needs its own section in vendor/NOTICES.txt');
  const sprite = read('design/kit/icons.svg');
  for (const [name, re] of [['Lucide', /Lucide ([\d.]+)/], ['Tabler Icons', /Tabler Icons ([\d.]+)/]]) { const v = re.exec(sprite)[1]; assert.ok(NOTICES.includes(`${name} ${v}`), `${name} ${v}`); }
  assert.match(NOTICES, /Permission to use, copy, modify, and\/or distribute this software/, 'the ISC text');
  assert.match(NOTICES, /The above copyright notice and this permission notice shall be included/, 'the MIT text');
  const fonts = fs.readdirSync(path.join(ROOT, 'design/kit/fonts')).filter((x) => x.endsWith('.woff2'));
  for (const fam of [...new Set(fonts.map((f) => f.split('-')[0]))]) {
    const lic = `LICENSE-${fam[0].toUpperCase()}${fam.slice(1)}.txt`;
    assert.ok(fs.existsSync(path.join(ROOT, 'design/kit/fonts', lic)), lic); assert.match(read('design/kit/fonts/' + lic), /SIL Open Font License/);
    assert.ok(NOTICES.includes(`/design/kit/fonts/${lic}`), lic);
  }
});

test('the release build ships the notices and licence texts', () => {
  const src = read('tools/release/build.js'); const list = /const NOTICE_FILES = (\[[^\]]*\])/.exec(src);
  assert.ok(list, 'build.js has NOTICE_FILES'); const files = JSON.parse(list[1].replace(/'/g, '"'));
  assert.match(src, /for \(const f of NOTICE_FILES\) put\(f,/);
  for (const f of ['vendor/NOTICES.txt', 'vendor/zxing/LICENSE.txt', 'design/kit/fonts/LICENSE-Inter.txt', 'design/kit/fonts/LICENSE-Newsreader.txt']) {
    assert.ok(files.includes(f), f); assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  }
  // the Firebase NOTICE goes with its folder (build.js copies the whole vendor/firebase/<v>/)
  assert.match(src, /vendor\/firebase\/' \+ ver; for \(const f of fs\.readdirSync/);
  const dist = path.join(ROOT, 'dist');
  if (fs.existsSync(path.join(dist, 'manifest.json'))) for (const f of files) assert.ok(fs.existsSync(path.join(dist, f)), 'dist/' + f + ' (rebuild: node tools/release/build.js)');
  // the admin site bundles its own copies of the fonts (hashed names in dist/admin/): the OFL texts sit next to them
  const admin = read('tools/release/build-admin.js'); for (const lic of ['LICENSE-Inter.txt', 'LICENSE-Newsreader.txt']) assert.ok(admin.includes(`'design/kit/fonts/${lic}', 'admin/${lic}'`), lic);
  if (fs.existsSync(path.join(dist, 'admin'))) { const woff = fs.readdirSync(path.join(dist, 'admin')).filter((f) => f.endsWith('.woff2'));
    for (const fam of [...new Set(woff.map((f) => f.split('-')[0]))]) assert.ok(fs.existsSync(path.join(dist, 'admin', `LICENSE-${fam[0].toUpperCase()}${fam.slice(1)}.txt`)), 'dist/admin licence for ' + fam); }
});
