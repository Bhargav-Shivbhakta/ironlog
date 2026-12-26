// core/i18n: ICU messages (placeholders, plurals in Arabic's six forms, select, apostrophes), the 12 languages, the device default and t().
import test from 'node:test';
import assert from 'node:assert/strict';
import { format, argsOf, optionsOf } from './icu.js';
import { LANGS, match, deviceLang } from './langs.js';
import { t, use, lang, dir } from './i18n.js';

test('placeholders and apostrophes', () => {
  assert.equal(format('Hi {name}', { name: 'Sam' }), 'Hi Sam');
  assert.equal(format("Don't stop, {name}", { name: 'Sam' }), "Don't stop, Sam");
  assert.equal(format("Type '{name}' as it is"), 'Type {name} as it is');
  assert.equal(format("It''s here"), "It's here");
  assert.equal(format('Missing {x}'), 'Missing {x}');
  assert.equal(format('Year {y}', { y: 2026 }, 'de'), 'Year 2026');            // no grouping under 10,000
  assert.equal(format('{n} steps', { n: 12345 }, 'de'), '12.345 steps');
  assert.equal(format('{n} steps', { n: 12345 }, 'en'), '12345 steps');           // English: written as given, as the app always did
});

test('plurals follow each language, Arabic has six forms', () => {
  const m = '{n, plural, =0 {no tasks} one {# task} other {# tasks}}';
  assert.equal(format(m, { n: 0 }), 'no tasks'); assert.equal(format(m, { n: 1 }), '1 task'); assert.equal(format(m, { n: 5 }), '5 tasks');
  const ar = '{n, plural, zero {لا مهام} one {مهمة واحدة} two {مهمتان} few {# مهام} many {# مهمة} other {# مهمة}}';
  assert.equal(format(ar, { n: 2 }, 'ar'), 'مهمتان');
  assert.equal(format(ar, { n: 3 }, 'ar-SA'), '٣ مهام');                          // Arabic-Indic digits where the locale uses them
  assert.equal(format(ar, { n: 11 }, 'ar'), '11 مهمة');
  assert.equal(format('{n, plural, one {# Tag} other {# Tage}}', { n: 1 }, 'de'), '1 Tag');
  assert.equal(format('{who, select, me {You} other {{who}}} ticked it', { who: 'Sam' }), 'Sam ticked it');
  assert.deepEqual(argsOf('{n, plural, one {# of {total}} other {# of {total}}} {who}'), ['n', 'total', 'who']);
  assert.deepEqual(optionsOf(m), { n: ['=0', 'one', 'other'] });
  assert.throws(() => argsOf('{n, plural, one {x}}'));                            // "other" is required
});

test('the 12 languages, named in their own language; the device default', () => {
  assert.equal(LANGS.length, 12);
  assert.deepEqual(LANGS.map((l) => l.code), ['en', 'es', 'fr', 'de', 'pt', 'it', 'hi', 'te', 'ja', 'ko', 'zh-Hans', 'ar']);
  assert.equal(LANGS.find((l) => l.code === 'ar').dir, 'rtl');
  assert.equal(match('de-AT'), 'de'); assert.equal(match('zh-CN'), 'zh-Hans'); assert.equal(match('zh-Hans-SG'), 'zh-Hans'); assert.equal(match('zh-TW'), null); assert.equal(match('nl-NL'), null);
  assert.equal(deviceLang(['nl-NL', 'fr-CA', 'en']), 'fr');
  assert.equal(deviceLang(['sv-SE']), 'en');
});

test('t(): English from the call, other languages from their table, English while a table is missing', () => {
  use('en');
  assert.equal(lang(), 'en');
  assert.equal(t('settings.language', 'Language'), 'Language');
  use('de', { settings: { 'settings.language': 'Sprache', 'settings.n_apps': '{n, plural, one {# App} other {# Apps}}' } });
  assert.equal(t('settings.language', 'Language'), 'Sprache');
  assert.equal(t('settings.n_apps', '{n, plural, one {# app} other {# apps}}', { n: 3 }), '3 Apps');
  assert.equal(t('settings.n_apps', '{n, plural, one {# app} other {# apps}}', { n: 1 }), '1 App');
  assert.equal(t('settings.not_there', 'Not translated yet'), 'Not translated yet');
  use('ar'); assert.equal(dir(), 'rtl');
  use('en');
});
