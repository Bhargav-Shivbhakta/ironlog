// Golden: categorize and the chip rule against assets/schedcats.js; the gym link against blockLinkInfo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCats, loadLive, haveLive } from './live.js';
import { rng, pick, int } from './helpers.js';
import * as K from '../categories.js';
import * as LK from '../links.js';

const skip = !haveLive && 'live Schedule source not present';
const WORDS = ['gym', 'sleep', 'lunch', 'study', 'laundry', 'free / flexible', 'Open/Reset', 'Travel to gym', 'cs 101', 'cs #1', 'math 7', 'teaching', 'github', 'LeetCode', 'prepare for sleep', 'Sleep', 'Home workout', 'Daily break', 'Review notes', 'costco', 'dinner with sam', 'Final review', 'Bath', 'zzz', '', '  ', 'Sleeping in', 'Washer', 'Trader Joe run', 'breakfast', 'Snack time', 'get ready', 'Food preparation', 'Check assignments', 'Plan the next day', 'unknown thing'];
test('categorize equals the live SchedCats on default and custom lists', { skip }, () => {
  const r = rng(11);
  for (let round = 0; round < 60; round++) {
    const S = loadCats(), saved = {}, custom = [], pins = {};
    if (round) {
      for (let i = 0; i < int(r, 0, 3); i++) { const k = 'c' + i; saved[k] = { label: 'Mine ' + i, color: '#123456', words: [pick(r, ['gym', 'wash', '=sleep', 'lunch', 'cs #', 'read', 'team'])] }; custom.push(k); }
      if (r() < 0.5) saved.meal = { words: ['snack', '=lunch'] };
      if (r() < 0.5) pins[pick(r, WORDS).toLowerCase()] = pick(r, ['chore', 'nope', 'study', 'c0']);
      S.hydrate({ saved, pins, customOrder: custom });
    }
    const cats = S.all();
    for (const w of WORDS.concat(WORDS.map((x) => x.toUpperCase()), WORDS.map((x) => ' ' + x + ' '))) assert.equal(K.categorize(w, cats, pins), S.categorize(w), JSON.stringify([w, saved, pins]));
    // list order and meta
    assert.deepEqual(K.listOf(cats, ['routine', 'fitness', 'meal', 'code', 'study', 'teach', 'admin', 'sleep', 'class', 'chore', 'free', 'other']).map((c) => c.key), S.list().map((c) => c.key));
    for (const c of cats) assert.equal(K.metaOf(cats, c.key).label, S.meta(c.key).label);
  }
});
test('the built-in list of the engine is general: no person, shop or course names', () => {
  const words = K.DEFAULTS.flatMap((c) => c.words).join(' ');
  for (const bad of ['leetcode', 'costco', 'trader', 'cs #', 'math #', 'comp #', 'github', 'linkedin']) assert.equal(words.includes(bad), false, bad);
  assert.equal(K.categorize('Morning run', K.allOf()), 'training'); assert.equal(K.categorize('Lunch with Sam', K.allOf()), 'meal'); assert.equal(K.categorize('Dentist', K.allOf()), 'event');
  assert.equal(K.categorize('Deep work', K.allOf()), 'work'); assert.equal(K.categorize('Tidy up', K.allOf()), 'chore'); assert.equal(K.categorize('Wind down', K.allOf()), 'self');
});
test('chip click: isolate, toggle, and never a blank screen', () => {
  const all = ['a', 'b', 'c'];
  assert.deepEqual([...K.chipClick(new Set(), 'a', all, all)].sort(), ['b', 'c']);
  assert.deepEqual([...K.chipClick(new Set(['b', 'c']), 'b', all, all)].sort(), ['c']);
  assert.deepEqual([...K.chipClick(new Set(['c']), 'a', all, all)].sort(), ['a', 'c']);
  assert.deepEqual([...K.chipClick(new Set(['b']), 'a', ['a', 'b'], all)], []);       // everything present hidden -> show all
  assert.deepEqual([...K.onlyKey(all, 'b')].sort(), ['a', 'c']);
});
test('the live Gym link is a subset of the guessed links', { skip }, () => {
  const L = loadLive(['blockLinkInfo']), r = rng(12);
  for (const a of ['Gym', 'gym session', 'Travel to gym', 'Home workout', 'GYM, push day', 'Morning run', 'Dinner']) {
    const live = L.blockLinkInfo({ activity: a }), mine = LK.gymLinkOnly({ activity: a }), guess = LK.linkOf({ activity: a });
    assert.equal(!!live, !!mine); if (live) { assert.equal(guess && guess.app, 'training'); assert.equal(live.label, mine.label); }
  }
  for (let i = 0; i < 200; i++) { const b = { activity: pick(r, ['gym', 'Gym', 'travel to gym', 'x']), link: r() < 0.5 ? { url: 'u', label: 'L' } : null }; assert.deepEqual(JSON.parse(JSON.stringify(L.blockLinkInfo(b) || null)), LK.gymLinkOnly(b) && (LK.gymLinkOnly(b).url ? LK.gymLinkOnly(b) : { url: '../gym/index.html', label: 'Gym' })); }
});
