// tools/release/sa-preflight.js --signing (launch audit B6): the functions' runtime service account must hold
// roles/iam.serviceAccountTokenCreator on itself, or every signed link (data export, storageGet) is refused in production.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const S = require('./sa-preflight');
const ROOT = path.resolve(__dirname, '../..');

const fake = ({ saPolicy = {}, projPolicy = {}, number = '123456', saStatus = 200 } = {}) => {
  const asked = [];
  const f = async (url, init = {}) => { asked.push([init.method || 'GET', url]);
    const json = (status, body) => ({ status, ok: status < 300, json: async () => body });
    if (/cloudresourcemanager.*projects\/demo$/.test(url)) return json(200, { projectNumber: number });
    if (/serviceAccounts\/.*:getIamPolicy$/.test(url)) return json(saStatus, saPolicy);
    if (/projects\/demo:getIamPolicy$/.test(url)) return json(200, projPolicy);
    return json(404, {}); };
  return { f, asked };
};
const bind = (sa) => ({ bindings: [{ role: 'roles/iam.serviceAccountTokenCreator', members: ['serviceAccount:' + sa] }] });

test('signing check: the default runtime account (<number>-compute@developer) is found from the project number; granted on itself = ok', async () => {
  const sa = '123456-compute@developer.gserviceaccount.com';
  const { f, asked } = fake({ saPolicy: bind(sa) });
  const r = await S.signingCheck('demo', 'tok', null, f);
  assert.deepEqual([r.ok, r.sa], [true, sa]); assert.ok(asked.some(([m, u]) => m === 'POST' && u.includes(encodeURIComponent(sa) + ':getIamPolicy')));
});
test('signing check: granted on the project counts too; missing gives the exact grant command; an unreadable policy is "not checked", never ok', async () => {
  const sa = 'fn@demo.iam.gserviceaccount.com';
  assert.equal((await S.signingCheck('demo', 'tok', sa, fake({ projPolicy: bind(sa) }).f)).ok, true);
  const miss = await S.signingCheck('demo', 'tok', sa, fake({ saPolicy: bind('someone-else@x.iam.gserviceaccount.com') }).f);
  assert.equal(miss.ok, false); assert.match(miss.fix, /bash tools\/release\/grant-signing\.sh demo fn@demo\.iam\.gserviceaccount\.com/);
  const blind = await S.signingCheck('demo', 'tok', sa, fake({ saStatus: 403 }).f);
  assert.equal(blind.ok, null); assert.match(blind.note, /could not read/);
});
test('signing check runs with the functions step, and the grant is scripted and written down (RELEASE-BROWSER.md §4, RELEASE.md H)', () => {
  assert.equal(S.needsSigning(['rules', 'functions']), true); assert.equal(S.needsSigning(['rules']), false); assert.equal(S.needsSigning(['rules'], ['--signing']), true);
  const sh = fs.readFileSync(path.join(__dirname, 'grant-signing.sh'), 'utf8');
  assert.match(sh, /gcloud iam service-accounts add-iam-policy-binding "\$SA"/); assert.match(sh, /--member="serviceAccount:\$SA"/); assert.match(sh, /--role=roles\/iam\.serviceAccountTokenCreator/);
  for (const f of ['docs/RELEASE-BROWSER.md', 'docs/RELEASE.md']) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.match(t, /roles\/iam\.serviceAccountTokenCreator/, f); assert.match(t, /grant-signing\.sh/, f); }
});
