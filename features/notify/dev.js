// Dev page: a Notifications engine in memory with made-up notices, and the Settings sheet on it. ?look=, ?text=large, ?open=1 opens the sheet at once.
import { setIconBase } from '../../core/ui/icon.js';
import { watchSize } from '../../core/ui/size.js';
import { createNotify, newState, memoryChannel, createDelivery } from '../../engines/notify/index.js';
import { openNotifySettings } from './sheet.js';

setIconBase(new URL('../../design/kit/icons.svg', import.meta.url).href); watchSize(document.documentElement, window);
const q = new URLSearchParams(location.search);
if (q.get('look')) document.documentElement.dataset.look = q.get('look');
if (q.get('text') === 'large') document.documentElement.dataset.textSize = 'large';
const t0 = Date.UTC(2026, 11, 14, 8, 0), state = newState();
const n = createNotify({ now: () => t0, tz: 'UTC', state, delivery: createDelivery([memoryChannel()]) });
const seed = [['todo', 'task', 'due', 'Tasks'], ['todo', 'digest', 'nudge', 'Morning list'], ['water', 'drink', 'nudge', 'Drink reminders'], ['chores', 'chore', 'due', 'Chores due'], ['diet', 'medicine', 'safety', 'Medicine'], ['diet', 'log', 'nudge', 'Log a meal'], ['budget', 'bill', 'due', 'Bills due'], ['insights', 'tip', 'tip', 'Daily tip'], ['schedule', 'event', 'due', 'Events starting']];
for (const [app, kind, priority, kindLabel] of seed) await n.submit({ app, kind, priority, title: kindLabel, kindLabel, at: t0 + 36e5, ref: { id: app + kind } });
for (const m of [420, 425, 418, 430, 422]) state.learned['water.drink'] = [...(state.learned['water.drink'] || []), m];
window.__notify = n;
const open = () => openNotifySettings(n);
document.getElementById('open').addEventListener('click', open);
if (q.get('open')) open();
