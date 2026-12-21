// The Recap tab's New pledge ideas come from different apps (design/pledge-10.html), not four from the same one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { createDevPledge } from './dev.js';
import { tabHTML } from './app.js';

test('recap ideas: one per app, at least four different apps, none already a pledge', async () => {
  const d = await createDevPledge({ bus: createBus({ strict: false }), today: () => '2026-12-13', nowMin: () => 600, empty: true }), html = tabHTML.recap(d.model, { why: false });
  const ideas = html.slice(html.indexOf('pc-ideas')), apps = [...ideas.matchAll(/data-app="([a-z]+)"/g)].map((x) => x[1]);
  assert.ok(apps.length >= 4, 'ideas shown: ' + apps.length); assert.equal(new Set(apps).size, apps.length, 'repeats: ' + apps.join(','));
  const titles = [...ideas.matchAll(/row-title">([^<]+)</g)].map((x) => x[1]); assert.equal(new Set(titles).size, titles.length);
  await d.engine.add({ title: titles[0], kind: 'own', days: [0, 1, 2, 3, 4, 5, 6], length: 14, start: '2026-12-13' }); await d.model.load();
  assert.ok(!tabHTML.recap(d.model, { why: false }).includes('row-title">' + titles[0] + '<'));
});
