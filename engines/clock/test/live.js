// Loads the LIVE Clock code (apps/clock.html and the Hub watcher in assets/app.js, read only) into a sandbox so golden tests compare against the real thing.
import fs from 'node:fs';
import { loadLive, loadWithState } from '../../schedule/test/live.js';
export const CLOCK = new URL('../../../apps/clock.html', import.meta.url), HUB = new URL('../../../assets/app.js', import.meta.url);
export const haveLive = fs.existsSync(CLOCK) && fs.existsSync(HUB);
export const clockLive = (names, env) => loadLive(names, env, CLOCK);
export const clockState = (names, lets, env) => loadWithState(names, lets, env, CLOCK);
export const hubState = (names, lets, env) => loadWithState(names, lets, env, HUB);
export const pad2 = (n) => String(n).padStart(2, '0');
