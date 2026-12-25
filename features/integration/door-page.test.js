// Rating 2026-12-23 (design, Training / Diet / Grocery / Chores): on the phone the app door was a card floating on the page, with the app's name twice
// (the page title and the card's head). These four doors draw the app as the page: no card edge, the head's name link (to this same page) left out, its tools kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('./app-entry.css', import.meta.url), 'utf8'), phone = css.slice(css.indexOf('@media (max-width:700px){'), css.indexOf('@media (min-width:701px){'));
const APPS = ['training', 'diet', 'grocery', 'chores', 'water'], sel = ':is(' + APPS.map((a) => `html[data-app-door="${a}"]`).join(',') + ') .wgrid-wrap[data-app-page] .wgrid>.widget';
test('phone only: the five doors lose the card edge and the repeated name, and keep the tools', () => {
  assert.ok(phone.includes(sel + '{background:transparent;border:0;box-shadow:none;border-radius:0;padding-inline:0;overflow:visible}'));
  assert.ok(phone.includes(sel + '>.whrow>.widget-head{display:none}'), 'the name link is hidden');
  assert.ok(phone.includes(sel + '>.whrow{justify-content:flex-end;margin-inline-end:0}'), 'the tools stay, at the end of the row');
  assert.ok(!css.slice(css.indexOf('@media (min-width:701px){')).includes('.widget-head{display:none}'), 'the laptop page is not touched');
  assert.ok(!/\.wtools\{display:none/.test(css), 'no tool is hidden');
});
