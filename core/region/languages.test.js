// Language and region in the 12 languages: dates, numbers, money, units and the first day of the week come from Intl for the person's locale,
// with Arabic-Indic digits where the locale uses them and native digits by choice; English stays exactly as it was (region.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './region.js';

const r = (language, saved = {}) => R.resolve(saved, language);

test('the locale is the language with the region, and a digits choice', () => {
  assert.equal(r('en', { region: 'DE' }).locale, 'de-DE');                       // English: the region's own tag, as before
  assert.equal(r('de', { region: 'AT' }).locale, 'de-AT');
  assert.equal(r('ar', { region: 'SA' }).locale, 'ar-SA');
  assert.equal(r('hi', { region: 'IN', digits: 'native' }).locale, 'hi-IN-u-nu-deva');
  assert.equal(r('ar', { region: 'SA', digits: 'latn' }).locale, 'ar-SA-u-nu-latn');
  assert.equal(r('zh-Hans', { region: 'CN' }).locale, 'zh-Hans-CN');
  assert.equal(R.deviceRegion('ja'), 'JP'); assert.equal(R.deviceRegion('ar'), 'SA'); assert.equal(R.deviceRegion('pt-PT'), 'PT');
});

test('dates in the locale: names, order and digits', () => {
  assert.equal(R.dateText('2026-12-23', {}, r('de', { region: 'DE' })), 'Mi., 23. Dez. 2026');
  assert.equal(R.dateText('2026-12-23', {}, r('ar', { region: 'SA' })), 'الأربعاء، ٢٣ ديسمبر ٢٠٢٦');
  assert.match(R.dateText('2026-12-23', {}, r('ja', { region: 'JP', dateFormat: 'med' })), /^2026年12月23日/);
  assert.equal(R.dateText('2026-12-23', { weekday: false, year: false }, r('fr', { region: 'FR' })), '23 déc.');
  assert.equal(R.dateText('2026-12-23', {}, r('ar', { region: 'SA', dateFormat: 'iso' })), '٢٠٢٦-١٢-٢٣');
  assert.equal(R.monthName(3, 'long', r('it', { region: 'IT' })), 'marzo');
  assert.equal(R.weekdayName(1, 'long', r('es', { region: 'ES' })), 'lunes');
  assert.equal(R.weekdayName(1, 'long', r('en')), 'Monday');
});

test('numbers, money and units in the locale', () => {
  assert.equal(R.numberText(1234.5, 2, r('de', { region: 'DE' })), '1.234,50');
  assert.equal(R.numberText(1234.5, 2, r('ar', { region: 'SA' })), '١٬٢٣٤٫٥٠');
  assert.equal(R.numberText(1234.5, 0, r('hi', { region: 'IN', digits: 'native' })), '१,२३५');
  assert.equal(R.numberText(-3, 0, r('fr', { region: 'FR' })), '−3');
  assert.equal(R.moneyText(1234.5, { code: 'EUR' }, r('de', { region: 'DE' })), '1.234,50\u00a0€');            // a no-break space keeps the sign with the amount
  assert.equal(R.moneyText(500, { code: 'JPY' }, r('ja', { region: 'JP' })), '￥500');
  assert.equal(R.weightText(72.5, 'body', r('ar', { region: 'SA' })), '٧٢٫٥ كغم');
  assert.equal(R.drinkText(500, r('ja', { region: 'JP' })), '500 ml');
  assert.equal(R.tempText(20, r('ar', { region: 'SA' })), '٢٠°');
});

test('the first day of the week follows the locale in another language; English keeps Monday', () => {
  assert.equal(r('en', { region: 'US' }).weekStart, 'mon');
  assert.equal(r('ja', { region: 'JP' }).weekStart, 'sun');
  assert.equal(r('de', { region: 'DE' }).weekStart, 'mon');
  assert.equal(r('ar', { region: 'EG' }).weekStart, 'sat');
  assert.equal(r('ja', { region: 'JP', weekStart: 'mon' }).weekStart, 'mon');        // a choice wins
});
