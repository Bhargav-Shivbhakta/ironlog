// Training's phone page is its Tall widget (CEO 2026-12-25, no empty band): every control of the Large widget it replaced is still on the page
// (the body or the head's tools), Check in included, and Up next lists the next exercises.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { widgetBody, headTools } from './widget-views-core.js';
import * as wide from './widget-views-wide.js';

const acts = (h) => new Set([...h.matchAll(/data-act="([^"|]+)(?:\|[^"]*)?"/g)].map((x) => x[1]));
test('Tall keeps every control of Large, and Up next has the next exercises', async () => {
  const d = await createDevTraining({ bus: createBus({ strict: false }), kv: memoryKv(), today: () => '2026-12-17', now: () => Date.parse('2026-12-17T18:00:00Z') }); await d.model.load();
  const m = d.model, L = acts(widgetBody(m, 'L', 'precision', null) + headTools(m, 'L')), T = acts(wide.bodyWT(m, 'T') + headTools(m, 'T'));
  const lost = [...L].filter((a) => !T.has(a)); assert.deepEqual(lost, [], 'every Large control is on the Tall page');
  assert.match(wide.bodyWT(m, 'T'), /Up next/); assert.ok((wide.bodyWT(m, 'T').match(/class="wl jump xr"/g) || []).length >= 3);
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8'); assert.match(app, /name === 'training' && registry\.supports\(name, 'T'\) \? 'T'/, 'the phone page asks for Tall');
});
