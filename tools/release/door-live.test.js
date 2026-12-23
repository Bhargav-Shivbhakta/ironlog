// door-probe --live (tools/release/door-live.js): what makes the post-deploy smoke test pass or fail. Run: node --test tools/release/door-live.test.js
const test = require('node:test'); const assert = require('node:assert/strict');
const L = require('./door-live.js'); const { DOORS } = require('./release-ops');
const good = () => { const p = {}; for (const d of DOORS) p[L.PATH(d)] = { status: 200, text: `<html data-door="${d}">` }; for (const f of ['app/help/index.html', 'app/legal/privacy.html', 'app/offline.html']) p[f] = { status: 200, text: '<html>' }; p[L.MISSING] = { status: 404, text: '<html lang="en" data-error="404">' }; return p; };
test('door-probe --live passes when every door, the help, a legal page and the offline page answer, and a missing address gets our 404', () => {
  const rows = L.compare(good()); assert.ok(rows.every((r) => r[0]), rows.filter((r) => !r[0]).map((r) => r[1]).join());
  assert.equal(rows.length, DOORS.length + 4);
});
test('door-probe --live fails on a door that is down or serves another page, a missing help page, or a soft 404', () => {
  const fail = (edit) => { const p = good(); edit(p); return L.compare(p).filter((r) => !r[0]).map((r) => r[1]); };
  assert.deepEqual(fail((p) => { p['app/diet/'] = { status: 503, text: '' }; }), ['app/diet/ answers with its door']);
  assert.deepEqual(fail((p) => { p['app/'] = { status: 200, text: '<html data-door="diet">' }; }), ['app/ answers with its door']);
  assert.deepEqual(fail((p) => { p['app/help/index.html'] = { status: 404, text: '' }; }), ['app/help/index.html answers']);
  assert.deepEqual(fail((p) => { p[L.MISSING] = { status: 200, text: '<html>' }; }), ['a missing address answers 404 with the 404 page'], 'a 200 for a missing page is a soft 404');
  assert.deepEqual(fail((p) => { p[L.MISSING] = { status: 404, text: 'GitHub' }; }), ['a missing address answers 404 with the 404 page'], 'our hosting must serve our 404 page');
  const p = good(); p[L.MISSING] = { status: 404, text: 'GitHub' }; assert.ok(L.compare(p, { pagesHost: true }).every((r) => r[0]), 'GitHub Pages: its own 404 page is fine');
});
test('the workflows run the probes after a deploy and a release, and open an issue when one fails', () => {
  const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '../..'), y = (f) => fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8');
  const deploy = y('deploy.yml'), release = y('release.yml');
  for (const [name, w] of [['deploy', deploy], ['release', release]]) {
    assert.match(w, /node tools\/release\/door-probe\.js --live "\$LIVE_URL"/, name + ': door-probe --live'); assert.match(w, /node tools\/release\/live-probe\.js --site "\$LIVE_URL"/, name + ': live-probe');
    assert.match(w, /if: \$\{\{ failure\(\) && steps\.smoke\.outcome == 'failure' \}\}|if: \$\{\{ always\(\) && steps\.smoke\.outcome == 'failure' \}\}/, name + ': an issue only when the smoke step failed');
    assert.match(w, /gh issue create/, name + ': opens an issue'); assert.match(w, /issues: write/, name + ': may open issues');
  }
  assert.match(deploy, /ref:/, 'deploy can redeploy an earlier commit (roll back)');
});
test('live-probe --hosting: the release switch, the landing, the security and noindex headers, robots, sitemap and the built worker', () => {
  const { compareHosting } = require('./live-probe.js');
  const exp = { released: ['clock', 'diet'] };
  const live = { config: "var RELEASED = ['diet', 'clock'];", landing: { status: 200, text: '<html data-lp-brand="Wrenna">' }, appHeaders: { 'content-security-policy': "default-src 'self'; frame-ancestors 'none'", 'strict-transport-security': 'max-age=63072000', 'x-robots-tag': 'noindex' },
    robots: { status: 200, text: 'User-agent: *\nSitemap: https://wrenna.app/sitemap.xml\n' }, sitemap: { status: 200, text: '<urlset>' }, sw: { status: 200, text: 'const PRECACHE = ["a"];' } };
  const rows = compareHosting(exp, live); assert.ok(rows.every((r) => r[0]), rows.filter((r) => !r[0]).map((r) => r[1]).join());
  const bad = (edit) => { const l = JSON.parse(JSON.stringify(live)); edit(l); return compareHosting(exp, l).filter((r) => !r[0]).length; };
  assert.equal(bad((l) => { l.config = "var RELEASED = ['diet'];"; }), 1); assert.equal(bad((l) => { delete l.appHeaders['x-robots-tag']; }), 1);
  assert.equal(bad((l) => { l.sw.text = 'const PRECACHE = null;'; }), 1, 'the dev worker deployed by mistake'); assert.equal(bad((l) => { l.landing.status = 404; }), 1);
});
