// Rating 2026-12-23, Training: the phone header was cramped (a big primary Check in against the title), and on the laptop a short name ("Bench press") broke onto two lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { headTools } from './widget-views-base.js';

const m = (checkin) => ({ state: { checkin }, readiness: () => (checkin ? { tone: 't-ready', lab: 'Ready', sc: 82 } : null) });
test('the Large header: Check in is a small tinted button (not the primary one), More stays; checked in shows the readiness chip', () => {
  const h = headTools(m(null), 'L');
  assert.match(h, /class="btn btn--secondary btn--s cichip" data-act="t\.sheet\|checkin"/); assert.doesNotMatch(h, /btn--primary/); assert.match(h, /data-act="t\.sheet\|more"/);
  assert.match(headTools(m({ sleep: 7 }), 'L'), /class="rchip t-ready"/); assert.equal(headTools(m(null), 'S'), ''); assert.equal(headTools(m(null), 'M'), '');
  assert.doesNotMatch(fs.readFileSync(new URL('./training-widget.css', import.meta.url), 'utf8'), /\.cichip\{[^}]*(min-height|padding)/, 'the kit button sets its size');
});
test('laptop Today: the exercise name keeps its line, the tools move under it when both do not fit', () => {
  const js = fs.readFileSync(new URL('./laptop-today.js', import.meta.url), 'utf8'), css = fs.readFileSync(new URL('./training-lap.css', import.meta.url), 'utf8');
  assert.match(js, /<div class="hr exh" style="align-items:flex-start"><div style="min-width:0"><button type="button" class="h2 lnk"/);
  assert.match(css, /\.lp\[data-app="training"\] \.exh\{flex-wrap:wrap;/); assert.match(css, /\.lp\[data-app="training"\] \.exh>:first-child\{flex:1 1 max-content\}/);
});
