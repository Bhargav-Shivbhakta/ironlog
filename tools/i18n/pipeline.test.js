// The translation pipeline without the network: checks on an AI answer, one round with a stand-in model (a bad answer is retried once, then
// refused), needsReview on everything written, a changed English drafted again, the review pack rows and the merged runtime table.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { problems, translate, srcHash, promptFor } from './translate.js';
import { packFor, buildTables, writePacks } from './review-pack.js';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-'));
  fs.mkdirSync(path.join(root, 'i18n/en'), { recursive: true });
  fs.writeFileSync(path.join(root, 'i18n/en/settings.json'), JSON.stringify({ 'settings.language': 'Language', 'settings.n_apps': '{n, plural, one {# app} other {# apps}}', 'settings.ask_wren': 'Ask Wren about {topic}' }));
  fs.writeFileSync(path.join(root, 'i18n/meta.json'), JSON.stringify({ 'settings.language': { area: 'settings', kind: 'text', priority: 'normal', flags: [], at: ['features/settings/whole.js:10'] }, 'settings.n_apps': { area: 'settings', kind: 'text', priority: 'normal', flags: [] }, 'settings.ask_wren': { area: 'settings', kind: 'text', priority: 'high', flags: ['health'] } }));
  fs.writeFileSync(path.join(root, 'i18n/glossary.json'), JSON.stringify({ keep: ['Wren', 'Wrenna'], apps: { today: { en: 'Today', de: 'Heute' } }, terms: {}, style: { de: 'du' } }));
  return root;
}

test('an AI answer is checked before it is used', () => {
  assert.deepEqual(problems('Ask Wren about {topic}', 'Frag Wren nach {topic}'), []);
  assert.match(problems('Ask Wren about {topic}', 'Frag Wren nach {thema}')[0], /placeholders/);
  assert.match(problems('Ask Wren about {topic}', 'Frag Zaunkönig nach {topic}').join(), /"Wren" must stay/);
  assert.match(problems('Nothing on <b>{day}</b>', 'Nichts am {day}').join(), /HTML/);
  assert.match(problems('Close', 'Schließen "x"').join(), /new "/);
  assert.match(problems('{n, plural, one {# app} other {# apps}}', '{n, plural, one {# App} other {# Apps}').join(), /parse/);
  assert.deepEqual(problems('{n, plural, one {# app} other {# apps}}', '{n, plural, zero {لا} one {تطبيق} two {تطبيقان} few {# تطبيقات} many {# تطبيقًا} other {# تطبيق}}'), []);
  const p = promptFor('de', { keep: ['Wren'], apps: { today: { en: 'Today', de: 'Heute' } }, terms: {}, style: { de: 'du' } }, [['settings.language', 'Language']], {});
  assert.match(p.system, /Never translate: Wren/); assert.match(p.system, /Today = Heute/); assert.match(p.user, /settings\.language/);
});

test('one round: written with needsReview, a bad answer retried then refused, a changed English drafted again', async () => {
  const root = fixture(); let calls = 0;
  const call = async ({ user }) => { calls++; const items = JSON.parse(user.split('\nLast time')[0]); const out = {};
    for (const it of items) out[it.key] = it.key === 'settings.ask_wren' ? 'Frag den Vogel nach {topic}' : it.key === 'settings.n_apps' ? '{n, plural, one {# App} other {# Apps}}' : 'Sprache';
    return { out, usage: { input_tokens: 100, output_tokens: 20 } }; };
  const r = await translate({ langs: ['de'], areas: ['settings'], call, root, log: () => {} });
  assert.equal(r.written, 2); assert.equal(r.refused.length, 1); assert.equal(calls, 2);
  const de = JSON.parse(fs.readFileSync(path.join(root, 'i18n/de/settings.json'), 'utf8')), rv = JSON.parse(fs.readFileSync(path.join(root, 'i18n/review/de.json'), 'utf8'));
  assert.equal(de['settings.language'], 'Sprache'); assert.equal(de['settings.ask_wren'], undefined);
  assert.equal(rv['settings.language'].needsReview, true); assert.equal(rv['settings.language'].src, srcHash('Language'));
  // the English changes: that one is drafted again, the other is left alone
  fs.writeFileSync(path.join(root, 'i18n/en/settings.json'), JSON.stringify({ 'settings.language': 'Language and region', 'settings.n_apps': '{n, plural, one {# app} other {# apps}}', 'settings.ask_wren': 'Ask Wren about {topic}' }));
  const d = await translate({ langs: ['de'], areas: ['settings'], dry: true, root, log: () => {} });
  assert.equal(d.sent, 2);              // the changed one and the refused one
});

test('review packs list every message, health and money first; the runtime table merges the areas', async () => {
  const root = fixture();
  fs.mkdirSync(path.join(root, 'i18n/de'), { recursive: true });
  fs.writeFileSync(path.join(root, 'i18n/de/settings.json'), JSON.stringify({ 'settings.language': 'Sprache' }));
  const rows = packFor('de', { root });
  assert.equal(rows.length, 3); assert.equal(rows[0].key, 'settings.ask_wren'); assert.match(rows[0].notes, /Wren \/ Wrenna stay/);
  assert.equal(rows.find((r) => r.key === 'settings.language').tr, 'Sprache');
  assert.match(rows.find((r) => r.key === 'settings.n_apps').notes, /plural/);
  const out = path.join(root, 'packs'); const sum = writePacks(out, ['de'], { root });
  assert.equal(sum[1][2], 3); assert.ok(fs.readFileSync(path.join(out, 'de.csv'), 'utf8').includes('Sprache'));
  assert.deepEqual(buildTables({ root, langs: ['de'] }), [['de', 1]]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'i18n/de.json'), 'utf8')), { 'settings.language': 'Sprache' });
});
