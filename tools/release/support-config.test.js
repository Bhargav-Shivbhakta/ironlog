'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict'); const fs = require('fs'), os = require('os'), path = require('path');
const { apply, read } = require('./support-config.js'); const help = require('./help-pages.js');

test('support addresses replace the placeholders; a bad or missing one is left; the service worker version changes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'support-')); fs.mkdirSync(path.join(d, 'app/help'), { recursive: true });
  const page = path.join(d, 'app/help/contact.html');
  fs.writeFileSync(page, `<a href="mailto:${help.SUPPORT}">${help.SUPPORT}</a> ${help.PRIVACY} ${help.SECURITY}`);
  fs.writeFileSync(path.join(d, 'app/sw.js'), "const VERSION = 'r1234';");
  const r = apply(d, { supportEmail: 'help@example.test', privacyEmail: '"><script>@x.test' });
  assert.deepEqual(r, { pages: 1, set: ['supportEmail'] });
  const out = fs.readFileSync(page, 'utf8');
  assert.ok(out.includes('mailto:help@example.test') && out.includes(help.PRIVACY) && out.includes(help.SECURITY) && !out.includes('script'));
  assert.match(fs.readFileSync(path.join(d, 'app/sw.js'), 'utf8'), /^const VERSION = 'r1234-[0-9a-f]{6}';$/);
});
test('no support document means nothing to set', async () => {
  assert.deepEqual(await read('demo-project', async () => ({ status: 404, ok: false })), {});
  await assert.rejects(read('demo-project', async () => ({ status: 500, ok: false })), /500/);
});
