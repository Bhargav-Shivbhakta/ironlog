'use strict';
// The tasks added for Diet, Schedule, To-Do, Notes and Skin: entitlement, flag, size, schema, safety, server-set fields. Provider answers are scripted (no live call).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx');
const door = require('../ai/door'); const tasks = require('../ai/tasks'); const { validate } = require('../lib/schema');
const { ok } = require('./fixtures/anthropic'); const { FAKE_KEY: KEY } = require('./support/fakes');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const IMG = { mediaType: 'image/png', data: PNG };
function mk({ responses = [], bundles = { b: YEAR, d: YEAR, h: YEAR }, flags = { skinAi: true }, age } = {}) {
  const ctx = testCtx({ secrets: { ANTHROPIC_API_KEY: KEY }, responses, flags });
  ctx._.db.seed('entitlements/u1', { effective: bundles, subs: { paddle_s1: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: Object.keys(bundles), eventTime: 1 } }, grants: {}, v: 1 });
  ctx._.db.seed('users/u1/account/consent', { ai: true }); if (age) ctx._.db.seed('users/u1', { ageBand: age }); return ctx;
}
const run = (ctx, task, input) => door.run(ctx, req('u1', { task, input }));
const sent = (ctx, i = 0) => JSON.parse(ctx._.calls[i].init.body);
const PLATE = { isFood: true, confidence: 0.7, items: [{ name: 'Pad thai', grams: 300, kcal: 520, proteinG: 20, carbG: 70, fatG: 18, allergens: ['peanuts', 'eggs'], mayContain: ['sesame'], confidence: 0.6 }] };

test('every new task has a schema pair, a bundle that exists, and a tool the model must call', () => {
  for (const n of ['diet.estimatePlate', 'schedule.readTimetable', 'todo.breakDown', 'todo.splitDump', 'notes.readImage', 'notes.structure', 'notes.sections', 'notes.splitItems', 'notes.tags', 'notes.summarise', 'skin.readLabel', 'skin.compare']) {
    const t = tasks.get(n); assert.ok(t, n); assert.ok(['b', 'd', 'h'].includes(t.bundle), n); assert.equal(t.tool.name, 'answer'); assert.deepEqual(t.tool.input_schema, t.output); assert.ok(t.units >= 1);
  }
  assert.equal(tasks.get('notes.readImage').vision, true); assert.equal(tasks.get('skin.compare').images, 2);
});

test('diet.estimatePlate: photo in, items out; the answer is stamped an estimate with allergens NOT verified, whatever the model says', async () => {
  const ctx = mk({ responses: [ok(PLATE)] }); const r = await run(ctx, 'diet.estimatePlate', { image: IMG, hint: 'dinner' });
  assert.equal(r.source, 'ai'); assert.equal(r.proposal.source, 'photo'); assert.equal(r.proposal.isEstimate, true); assert.equal(r.proposal.allergensVerified, false); assert.equal(r.proposal.items[0].allergensVerified, false);
  assert.deepEqual(r.proposal.items[0].allergens, ['peanuts', 'eggs']); assert.deepEqual(r.result, r.proposal, 'both names carry the answer');
  const b = sent(ctx); assert.equal(b.messages[0].content[0].type, 'image'); assert.equal(b.messages[0].content[0].source.media_type, 'image/png'); assert.equal(b.model, 'claude-haiku-5-5');
  assert.equal(r.usage.leftToday, 17, 'a photo costs 3 of 20');
});
test('diet.estimatePlate: an empty allergen list stays "not verified", and any "free of" / "safe" wording is thrown away', async () => {
  const none = { ...PLATE, items: [{ ...PLATE.items[0], allergens: [], mayContain: [] }] };
  const a = await run(mk({ responses: [ok(none)] }), 'diet.estimatePlate', { image: IMG }); assert.equal(a.proposal.items[0].allergensVerified, false);
  for (const claim of ['Gluten-free chicken salad', 'peanut free noodles', 'Dairy free dessert', 'No allergens here', 'Safe for nut allergy', 'without gluten']) {
    const bad = { ...PLATE, items: [{ ...PLATE.items[0], name: claim }] }; const ctx = mk({ responses: [ok(bad), ok(bad)] });
    const r = await run(ctx, 'diet.estimatePlate', { image: IMG }); assert.equal(r.source, 'rules', claim); assert.equal(r.reason, 'ai.badOutput', claim); assert.equal(ctx._.calls.length, 2, 'one repair try');
  }
  assert.equal(validate(tasks.get('diet.estimatePlate').output, { ...PLATE, items: [{ ...PLATE.items[0], allergens: ['gluten'] }] }).ok, false, 'only the 14 declared names');
});
test('diet.estimatePlate: needs the Body bundle and the Body caps; the under-18 block applies', async () => {
  assert.equal(await code(run(mk({ bundles: { b: 0, d: YEAR, h: YEAR } }), 'diet.estimatePlate', { image: IMG })), 'entitlement.required');
  assert.equal(await code(run(mk({ age: 'under18' }), 'diet.estimatePlate', { image: IMG })), 'blocked');
  assert.equal(await code(run(mk(), 'diet.estimatePlate', { image: { mediaType: 'image/gif', data: PNG } })), 'input.invalid');
});

test('schedule.readTimetable: blocks in the shape parseTimetable returns; a block that ends before it starts is rejected; needs Day', async () => {
  const good = { blocks: [{ day: 'Monday', start: '09:00', end: '10:30', activity: 'Maths' }], unread: ['??'], confidence: 0.8 };
  const r = await run(mk({ responses: [ok(good)] }), 'schedule.readTimetable', { image: IMG }); assert.deepEqual(r.proposal, good);
  const bad = { ...good, blocks: [{ day: 'Monday', start: '11:00', end: '10:30', activity: 'Maths' }] }; assert.equal((await run(mk({ responses: [ok(bad), ok(bad)] }), 'schedule.readTimetable', { image: IMG })).reason, 'ai.badOutput');
  assert.equal(await code(run(mk({ bundles: { b: YEAR, d: 0, h: YEAR } }), 'schedule.readTimetable', { image: IMG })), 'entitlement.required');
});
test('schedule.parseRepeat answers {rules:[{freq, interval, byDay?}]} and the model is told today\'s date unchanged (dates are not "phone numbers")', async () => {
  const ctx = mk({ responses: [ok({ rules: [{ freq: 'weekly', interval: 2, byDay: ['tu'] }] })] }); const r = await run(ctx, 'schedule.parseRepeat', { text: 'every other tuesday', today: '2026-12-17' });
  assert.deepEqual(r.proposal.rules[0], { freq: 'weekly', interval: 2, byDay: ['tu'] }); assert.match(sent(ctx).messages[0].content[0].text, /"today":"2026-12-17"/);
});

test('todo.breakDown and todo.splitDump: Day bundle, shapes the To-Do client reads', async () => {
  const a = await run(mk({ responses: [ok({ steps: ['Pick a date', 'Send invites'] })] }), 'todo.breakDown', { title: 'Plan dinner' }); assert.deepEqual(a.proposal.steps, ['Pick a date', 'Send invites']);
  const ctx = mk({ responses: [ok({ tasks: [{ title: 'Call plumber', due: '2026-12-18', time: '09:00', priority: 1 }, { title: 'Buy stamps' }] })] });
  const b = await run(ctx, 'todo.splitDump', { text: 'call plumber tomorrow 9, buy stamps', today: '2026-12-17' }); assert.equal(b.proposal.tasks.length, 2); assert.match(sent(ctx).messages[0].content[0].text, /2026-12-17/);
  assert.equal(await code(run(mk({ bundles: { b: YEAR, d: 0, h: YEAR } }), 'todo.breakDown', { title: 'x' })), 'entitlement.required');
  assert.equal(validate(tasks.get('todo.breakDown').output, { steps: Array(13).fill('a') }).ok, false);
});

test('notes.*: Home bundle; long text reaches the model whole (not cut at 200); words like "binge" do not trigger the eating-disorder path', async () => {
  const long = 'Meeting notes. '.repeat(500) + 'We will binge-watch the series on Friday.'; assert.ok(long.length > 7000);
  const ctx = mk({ responses: [ok({ summary: 'A meeting.', bullets: ['Watch the series'] })] }); const r = await run(ctx, 'notes.summarise', { text: long });
  assert.equal(r.source, 'ai'); const sentText = JSON.parse(/<data>\n([\s\S]*)\n<\/data>/.exec(sent(ctx).messages[0].content[0].text)[1]).text; assert.equal(sentText.length, long.length);
  assert.equal(await code(run(mk({ bundles: { b: YEAR, d: YEAR, h: 0 } }), 'notes.summarise', { text: 'hello there' })), 'entitlement.required');
  assert.equal(await code(run(mk(), 'notes.summarise', { text: 'x'.repeat(20001) })), 'input.invalid');
  const cjk = '学'.repeat(20000); assert.equal((await run(mk({ responses: [ok({ summary: 's', bullets: [] })] }), 'notes.summarise', { text: cjk })).source, 'ai', 'multi-byte text up to 20,000 characters is allowed');
});
test('notes.sections: every item and section must come from the input (or "Other")', async () => {
  const input = { items: ['milk', 'soap'], sections: ['Dairy', 'Cleaning'] };
  const good = { assign: [{ t: 'milk', section: 'Dairy' }, { t: 'soap', section: 'Other' }] }; assert.deepEqual((await run(mk({ responses: [ok(good)] }), 'notes.sections', input)).proposal, good);
  for (const bad of [{ assign: [{ t: 'milk', section: 'Frozen' }] }, { assign: [{ t: 'caviar', section: 'Dairy' }] }]) assert.equal((await run(mk({ responses: [ok(bad), ok(bad)] }), 'notes.sections', input)).reason, 'ai.badOutput');
});
test('notes.readImage: list or note from a photo; a parent index must point at another item', async () => {
  const good = { kind: 'list', title: 'Shopping', items: [{ t: 'Milk' }, { t: '2 litres', parent: 0 }], text: '', confidence: 0.9 }; const ctx = mk({ responses: [ok(good)] });
  assert.deepEqual((await run(ctx, 'notes.readImage', { image: IMG, hint: 'list' })).proposal, good); assert.equal(sent(ctx).messages[0].content[0].type, 'image');
  const bad = { ...good, items: [{ t: 'Milk', parent: 5 }] }; assert.equal((await run(mk({ responses: [ok(bad), ok(bad)] }), 'notes.readImage', { image: IMG })).reason, 'ai.badOutput');
  assert.equal(await code(run(mk(), 'notes.readImage', { image: { mediaType: 'image/png', data: 'A'.repeat(2200001) } })), 'input.invalid');
});
test('notes.structure / splitItems / tags: shapes from engines/notes/ai.js', async () => {
  assert.deepEqual((await run(mk({ responses: [ok({ title: 'Party', items: [{ t: 'Hat', section: 'Costume' }], tags: ['party'] })] }), 'notes.structure', { text: 'hat' })).proposal.tags, ['party']);
  assert.deepEqual((await run(mk({ responses: [ok({ target: 'shopping', items: ['milk', 'eggs'] })] }), 'notes.splitItems', { text: 'milk and eggs' })).proposal.items, ['milk', 'eggs']);
  assert.deepEqual((await run(mk({ responses: [ok({ tags: ['garden'] })] }), 'notes.tags', { title: 'Plants', text: 'basil', known: ['garden'] })).proposal.tags, ['garden']);
});

test('skin.*: off until config/flags.skinAi is true (no provider call); then Body bundle, photos labelled before/after, consent must be true', async () => {
  const off = mk({ flags: {}, responses: [ok({ notes: ['x'] })] }); const r = await run(off, 'skin.readLabel', { image: IMG }); assert.equal(r.source, 'rules'); assert.equal(r.reason, 'feature.off'); assert.equal(off._.calls.length, 0);
  const lab = mk({ responses: [ok({ name: 'Day cream', ingredients: ['Aqua', 'Glycerin'], confidence: 0.9 })] }); assert.deepEqual((await run(lab, 'skin.readLabel', { image: IMG })).proposal.ingredients, ['Aqua', 'Glycerin']);
  const pair = { images: [{ role: 'before', date: '2026-11-01', mediaType: 'image/png', data: PNG }, { role: 'after', date: null, mediaType: 'image/png', data: PNG }], consent: true, area: 'cheek' };
  const ctx = mk({ responses: [ok({ notes: ['The after photo looks slightly more even in colour.'] }, { model: 'claude-sonnet-5-5' })] }); const c = await run(ctx, 'skin.compare', pair);
  assert.equal(c.source, 'ai'); const content = sent(ctx).messages[0].content; assert.equal(content.filter((x) => x.type === 'image').length, 2); assert.match(content[0].text, /Photo 1: before, taken 2026-11-01/); assert.match(content[2].text, /Photo 2: after/);
  assert.equal(sent(ctx).model, 'claude-sonnet-5-5'); assert.equal(c.usage.leftToday, 14, 'two photos cost 6 of 20');
  assert.equal(await code(run(mk(), 'skin.compare', { ...pair, consent: false })), 'input.invalid'); assert.equal(await code(run(mk(), 'skin.compare', { ...pair, consent: undefined })), 'input.invalid');
  assert.equal(await code(run(mk(), 'skin.compare', { ...pair, images: [pair.images[0]] })), 'input.invalid');
  assert.equal(await code(run(mk({ age: 'under18' }), 'skin.compare', pair)), 'blocked'); assert.equal(await code(run(mk({ bundles: { b: 0, d: YEAR, h: YEAR } }), 'skin.compare', pair)), 'entitlement.required');
});
test('skin.compare: describes change only: a named condition, a cause or a treatment is thrown away', async () => {
  const pair = { images: [{ role: 'before', mediaType: 'image/png', data: PNG }, { role: 'after', mediaType: 'image/png', data: PNG }], consent: true };
  for (const t of ['The acne looks better', 'Your eczema has cleared', 'You should use a retinol cream', 'Looks like an infection', 'This treatment worked']) {
    const bad = { notes: [t] }; const r = await run(mk({ responses: [ok(bad), ok(bad)] }), 'skin.compare', pair); assert.equal(r.reason, 'ai.badOutput', t);
  }
});
test('payload caps: a photo task takes one photo; a two-photo task takes two, not three', async () => {
  const big = 'A'.repeat(2200000); assert.equal(await code(run(mk(), 'skin.readLabel', { image: { mediaType: 'image/png', data: big }, extra: big })), 'input.tooLarge');
  const pair = { images: [{ role: 'before', mediaType: 'image/png', data: big }, { role: 'after', mediaType: 'image/png', data: big }], consent: true };
  assert.equal((await run(mk({ responses: [ok({ notes: ['Looks similar.'] })] }), 'skin.compare', pair)).source, 'ai');
});
test('no free text from a person reaches the log', async () => {
  const ctx = mk({ responses: [ok({ summary: 'S', bullets: [] })] }); await run(ctx, 'notes.summarise', { text: 'MARK-NOTE-TEXT-31dd private words' }); assert.ok(!JSON.stringify(ctx._.logs).includes('MARK-NOTE'));
});
