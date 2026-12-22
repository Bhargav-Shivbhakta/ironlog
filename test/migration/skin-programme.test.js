// The old programme travels with the copied skin plan: phases, review milestones, ticked milestones, month reviews. Made-up data only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url');
const PLANS = require('../../src/migration/convert-plans');
const SK = require('../../src/migration/convert-skin');
const esm = (p) => import(pathToFileURL(path.join(__dirname, '..', '..', p)).href);

const ctx = { people: { alex: 'uidAlex' }, uidOf: (n) => (String(n).toLowerCase() === 'alex' ? 'uidAlex' : null), skinPlanFile: path.join(__dirname, 'skin-plan.sample.js'), skinAppFile: path.join(__dirname, 'skin-app.sample.html') };
const j = (x) => ({ json: JSON.stringify(x) });
const TAIL = ' review — compare progress & completion counts';
const docs = {
  'skin-profiles/Alex/data/programStart': { startDate: '2026-12-01' },
  'skin-profiles/Alex/data/milestoneLog': j({ ['2026-12-31:Month 1 — Sample Start' + TAIL]: true, ['2027-01-30:Month 2 — Sample Middle' + TAIL]: false, '2026-09-20:Something else': true }),
  'skin-profiles/Alex/data/monthReviews': j({ m1: { results: { 'Sample dryness': 'Better' }, score: 8, note: ' made up ' } }),
};
async function run(d = docs) {
  const out = {}, reports = {}, s = { out, put: (p, o, b, data) => { out[p] = data; }, report: (k, n = 1) => { reports[k] = (reports[k] || 0) + n; } };
  SK.convertSkin(d, ctx, s, await SK.loadSkin()); PLANS.convertSkinPlan(d, ctx, s, ctx.skinPlanFile);
  return { out, reports, plan: JSON.parse(out['users/uidAlex/skinPlan/plan'].json) };
}

test('phases carry the old months, shifted to the person\'s start; month reviews and ticks are copied', async () => {
  const { out, plan } = await run();
  assert.deepEqual(plan.programme.map((p) => [p.key, p.days]), [['m1', 31], ['m2', 30], ['m3', 31]]);
  assert.deepEqual(plan.phases[0], { key: 'm1', from: '2026-12-01', to: '2026-12-31' });
  assert.equal(plan.milestoneDone['review-m1'], '2026-12-31'); assert.equal(plan.milestoneDone['review-m2'], undefined);
  assert.deepEqual(plan.milestones, [{ id: 'ms-old-1', date: '2026-09-20', text: 'Something else' }]);
  assert.deepEqual(JSON.parse(out['users/uidAlex/skinReviews/monthly'].json), { m1: { results: { 'Sample dryness': 'Better' }, score: 8, note: 'made up' } });
});

test('the new engine reads the copied plan: review milestones on each month end, programme-month reviews with their own fields', async () => {
  const { plan } = await run(); const M = await esm('engines/skin/milestones.js');
  const ms = M.milestones(plan, '2027-02-05');
  assert.deepEqual(ms.map((m) => [m.id, m.date, m.done]), [['ms-old-1', '2026-09-20', true], ['review-m1', '2026-12-31', true], ['review-m2', '2027-01-30', false], ['review-m3', '2027-03-02', false]]);
  const ps = M.periods(plan, {}, '2027-02-05');
  assert.deepEqual(ps.map((p) => [p.key, p.name, p.status]), [['m1', 'Month 1 — Sample Start', 'Complete'], ['m2', 'Month 2 — Sample Middle', 'Complete'], ['m3', 'Month 3 — Sample End', 'In progress']]);
  assert.deepEqual(ps[0].fields, ['Sample dryness']);
});

test('the copy counts match, and a same-every-day routine gets no programme', async () => {
  const { out } = await run(); assert.equal(SK.skinOld(docs, ctx).uidAlex.months, SK.skinNew(out).uidAlex.months);
  const same = await run({ 'skin-profiles/Alex/data/programStart': { startDate: '2026-12-01' } });
  // the sample routine has steps on set days, so it is a programme; with no dated step and no history there would be none
  assert.equal(same.plan.programme.length, 3);
  const fs = require('fs'), os = require('os'), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skinplan-')), 'plan.js');
  fs.writeFileSync(f, "window.SkinPlan={sectionsFor:()=>[{key:'am',label:'Morning'}],details:()=>[{text:'Rinse',qty:'',product:''}],setStart(){}};");
  const put = {}; PLANS.convertSkinPlan({}, ctx, { put: (p, o, b, d) => { put[p] = d; }, report() {} }, f);
  const fixed = JSON.parse(put['users/uidAlex/skinPlan/plan'].json); assert.equal(fixed.programme, undefined); assert.deepEqual(fixed.phases, []);
});
