// What the Settings pages read (rows.js `s`): loaded once per draw from the engines that own each setting. Nothing is copied: a row's value is
// read from here and its set() writes to the same engine. ctx is the shell's (features/app.js): hub, account, people, owned, act, sheets, render.
import * as R from '../../core/region/region.js';
import { hours as hoursSet, hour24 } from '../../core/ui/time-text.js';
import { localeUses24 } from '../../engines/time/clock-text.js';
import { deviceZone } from '../../engines/time/civil.js';
import { APP_ORDER, NAMES } from './whole.js';

const LEVEL = { view: 'View only', edit: 'Full edit' };
// which region rows have an app reading them (a row shows only when it works, fix 4). Stages 2 and 3 add their apps' readers here.
export const LIVE = new Set(['unit.temp', 'unit.wind', 'unit.drink', 'currency', 'weekStart']);          // weekStart: Calendar, Schedule and Pledge follow it (engines/time/civil.js startOfWeek)          // currency: Budget and Grocery read the one household record; drink: Water follows it

export async function loadState(ctx, need = []) {
  const [P, L, TT] = await Promise.all([import('../today/settings-prefs.js'), import('../today/settings-look.js'), import('../../core/ui/time-text.js')]);
  const hub = await ctx.hub().catch(() => null), store = hub && hub.store, id = ctx.account || ctx.identity;
  const de = document.documentElement, partner = (id.partner && id.partner()?.displayName) || '';
  const s = {
    ctx, prefs: P, hub, store, partner, region: R.read(), live: LIVE, deviceRegion: R.deviceRegion(), deviceZone: deviceZone(),
    owned: (a) => a === 'today' || !ctx.owned || ctx.owned(a), switchOn: !!ctx.people?.on, icons: P.icons(), hour24: hour24(), hours: hoursSet(),
    looks: P.LOOKS, themes: P.THEMES, tintMode: L.tintMode,
  };
  s.localeHour = localeUses24(s.region.locale) ? '24' : '12';
  s.lookKey = P.get('look', de.dataset.look || 'precision'); s.lookName = (P.LOOKS.find((x) => x[0] === s.lookKey) || [])[1] || '';
  s.themeKey = P.get('tint') ? '' : P.get('theme', de.dataset.theme || 'light'); s.themeName = P.get('tint') ? L.tintName(P.get('tint')) : (P.THEMES.find((t) => t[0] === s.themeKey) || [])[1] || '';
  s.tints = [['', 'Standard'], ...L.TINTS.filter((t) => t[0]), ...L.PALETTES];
  s.paperName = (L.WALLPAPERS.find((w) => w[0] === P.get('wallpaper', 'none')) || [])[1] || 'Your photo';
  s.appCount = APP_ORDER.filter((a) => a !== 'today' && s.owned(a)).length;
  s.zones = [...(R.ZONES.some((z) => z[0] === s.deviceZone) ? [] : [[s.deviceZone, s.deviceZone.replace(/_/g, ' ') + ' (this device)']]), ...R.ZONES];
  s.preview = R.previewText(new Date(), s.region, TT.timeText);
  s.money = (v) => R.moneyText(v, { digits: 0 }, s.region);
  s.aiOn = await (hub && hub.ai ? hub.ai.load().catch(() => false) : false);
  // sharing: one household level, and app by app (settings-sharing.js keeps it in my share records)
  s.level = 'view'; s.apps = {};
  if (partner && store) { try { const [sh, ch] = await Promise.all([import('../today/settings-sharing.js'), import('../../data/sharing-choice.js')]); const c = ch.readChoice(await sh.readShares(store)); s.level = c.all; s.apps = c.apps; s.shareKinds = ch.APP_KINDS; } catch { /* no household yet */ } }
  s.levelName = LEVEL[s.level] || 'View only';
  s.shareable = (a) => !s.shareKinds || !!s.shareKinds[a];
  s.shareText = (a) => (s.apps[a] ? LEVEL[s.apps[a]] : 'Household · ' + s.levelName);
  // regions: one call each way, with Undo
  const rs = await import('./region-store.js');
  s.regionSave = (patch) => rs.saveRegion(store, patch, { bus: hub && hub.bus });
  s.regionUndo = (was) => rs.undoRegion(store, was, { bus: hub && hub.bus });
  // notifications: the one engine (engines/notify)
  s.notify = null; s.notifyApp = () => null;
  if (hub && hub.notify) {
    try {
      const n = await hub.notify(), read = () => ({ settings: n.settings.get(), paused: n.paused(), catalog: n.catalog() });
      s.notify = read(); s.notifyEngine = n;
      s.notifySet = async (patch) => { await n.settings.set(patch); s.notify = read(); };
      s.notifyPause = async (on) => { await n.pauseToday(on); s.notify = read(); };
      s.notifyApp = (a) => { const x = s.notify.catalog.find((c) => c.id === a); return x ? x.on : null; };
      const q = s.notify.settings.quiet; s.quietText = q.on ? `${TT.timeText(q.from)} – ${TT.timeText(q.to)}` : 'Off';
    } catch { s.notify = null; }
  }
  // every half hour of the day as a choice (a time already set off the half hour stays in the list)
  s.halfHours = (cur) => { const out = []; for (let m = 0; m < 1440; m += 30) { const v = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; out.push([v, TT.timeText(v)]); } if (cur && !out.some(([v]) => v === cur)) out.push([cur, TT.timeText(cur)]); return out; };
  // automations: the shell's one engine (features/integration/hub-rules.js), attached just after the first screen
  s.auto = null; s.rulesOf = () => [];
  if (hub) {
    for (let i = 0; i < (need.includes('auto') ? 30 : 3) && !hub.automations; i++) await new Promise((r) => setTimeout(r, 100));
    if (hub.automations) {
      try { const A = hub.automations; await A.state.load(); if (A.refresh) await A.refresh().catch(() => {}); const rules = A.rules(), props = await A.proposals(); s.auto = { A, master: A.master(), paused: A.paused(), rules, waiting: props.length }; s.rulesOf = (a) => rules.filter((r) => r.app === a); } catch { s.auto = null; }
    }
  }
  // privacy and data
  s.privacyToggle = async (on) => { await (await import('../today/privacy.js')).toggle(on, { render: () => {}, notify: () => {} }); };
  s.deletePending = ''; s.exportUrl = '';
  if (store && store.system && id.me && id.me()?.uid) { const x = await store.system.getDoc(`users/${id.me().uid}/account/export`).catch(() => null); if (x && x.status === 'ready' && /^https:/.test(x.url || '') && !(x.expiresAt < Date.now())) s.exportUrl = x.url; else if (x && x.status === 'queued') s.exportNote = 'Being made'; }
  if (store && store.system && id.me && id.me()?.uid) { const r = await store.system.getDoc(`users/${id.me().uid}/account/deletion`).catch(() => null); if (r && r.status === 'pending') s.deletePending = 'Deletes on ' + R.dateText(new Date(r.runAt), { weekday: false }); }
  // app models: what each app shows in Settings › Apps (a short value) and whether it has anything to reset
  s.models = ctx.models || {};
  s.appValue = (a) => { const m = s.models[a]; try { return m && m.summary ? m.summary(s) || '' : ''; } catch { return ''; } };
  s.resettable = () => true;
  s.name = NAMES;
  return s;
}
