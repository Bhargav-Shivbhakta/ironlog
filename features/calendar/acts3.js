// Actions for settings, automations, outside services, calendars and holidays, other calendars, share links, booking, backup and insights.
import { t } from '../../engines/calendar/strings.js';
import { insightCards } from './insights.js';
import { addDays } from '../../engines/time/civil.js';
import { monday } from '../../engines/calendar/dates.js';
import * as Z from '../../engines/calendar/zones.js';

const setPath = (o, path, v) => { const k = path.split('.'), out = JSON.parse(JSON.stringify(o || {})); let c = out; for (let i = 0; i < k.length - 1; i++) c = c[k[i]] = c[k[i]] || {}; c[k[k.length - 1]] = v; return out; };
const require0 = (d) => addDays(d, 60);
export function makeActs3(ctx) {
  const { engine: E, services, say, run, refresh } = ctx, V = () => ctx.V(), st = () => ctx.sheet(), S0 = () => E.settings();
  const again = async () => { const S = st(); if (!S) return; const { SHEETS: _x } = {}; const mod = await import('./sheets3.js'); const f = mod.SHEETS3[S.type]; if (f && f.load) await f.load(V(), S, ctx); await ctx.redraw(); };
  const save = async (fields, msg) => { const old = JSON.parse(JSON.stringify(S0())); await E.saveSettings(fields); await refresh(); if (msg) say(msg, async () => { await E.saveSettings(Object.fromEntries(Object.keys(fields).map((k) => [k, old[k]]))); }); };
  // closed-app alerts need this device's permission and address, asked for only when the person turns them on
  const askDevice = async () => {
    try {
      if (!navigator.serviceWorker || !E.pushKey()) return false;
      if ((await (await import('../../engines/notify/permission.js')).requestPermission()) !== 'granted') return false;
      const reg = await navigator.serviceWorker.ready, raw = atob(E.pushKey().replace(/-/g, '+').replace(/_/g, '/')), key = Uint8Array.from(raw, (x) => x.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      return (await E.registerDevice(sub.toJSON())).ok;
    } catch (e) { console.error(e); return false; }
  };
  const flip = async (k, on) => {
    const r = await E.setSwitch(k, on); if (r && r.error) say(r.message, null, { kind: 'error' });
    else if (on && k === 'push') { if (!(await askDevice())) say(t('This device did not allow notifications.'), null, { kind: 'error' }); await E.syncAlerts(); }
    else if (on && k === 'sync') await E.syncAll({ force: true });
    await refresh();
  };
  const A = {
    'cal.settings': () => { ctx.closeMenu?.(); ctx.closeSheet?.(); if (ctx.lap && ctx.lap.live && ctx.lap.live()) return ctx.lap.go('settings'); return import('../settings/go.js').then((g) => g.openSettings('calendar')); },          // laptop: the gear tab          // the "…" first row (Settings v2)
    'cal.set.chg': async (path, el) => { const top = path.split('.')[0]; await save({ [top]: setPath(S0(), path, !!el.checked)[top] }); }, 'cal.setv': async (v) => { const [path, val] = v.split('|'), top = path.split('.')[0]; await save({ [top]: setPath(S0(), path, val)[top] }); },
    'cal.sw.chg': async (k, el) => { await flip(k, !!el.checked); }, 'cal.sw': async (v) => { const [k, on] = v.split('|'); await flip(k, on === '1'); },
    'cal.auto': async (v) => { const [id, m] = v.split('|'); await E.automations.setMode(id, m); await again(); await refresh(); }, 'cal.auto.yes': async (k) => { const r = await E.automations.accept(k); await again(); if (r) say(r.msg || t('Done'), r.undo ? async () => { await E.automations.undo(r.runId); } : null); await refresh(); },
    'cal.auto.no': async (k) => { await E.automations.dismiss(k); await again(); }, 'cal.auto.undo': async (id) => { await E.automations.undo(id); await again(); await refresh(); say(t('Undone')); },
    'cal.city.add': async (_, f) => { const v = f.querySelector('input').value.trim(), S = st(); const z = Z.zoneOfWord(v) || (Z.isZone(v) ? v : null); if (!z) { S.zerr = t('That city or zone is not known.'); return ctx.redraw(); } S.zerr = null; await save({ cities: (S0().cities || []).concat([{ label: v.split('/').pop().replace(/_/g, ' '), tz: z }]) }, t('City added')); },
    'cal.city.remove': async (i) => { await save({ cities: (S0().cities || []).filter((_, k) => k !== +i) }, t('City removed')); },
    'cal.rot.add': async (_, f) => { const name = f.querySelector('input').value.trim(); if (!name) return; await save({ rotations: (S0().rotations || []).concat([{ id: 'r' + Date.now().toString(36), name, pattern: ['A', 'B'], unit: 'week', anchor: monday(V().today) }]) }, t('Rotation added')); }, 'cal.rot.remove': async (i) => { await save({ rotations: (S0().rotations || []).filter((_, k) => k !== +i) }); },
    'cal.hol.add': async (cc) => { await run(E.addHolidays(cc)); await ctx.redraw(); }, 'cal.hol.form': async (_, f) => { await run(E.addHolidays(f.querySelector('input').value)); await ctx.redraw(); }, 'cal.cal.remove': async (id) => { const r = await E.unsubscribe(id); await refresh(); if (r) say(r.msg || t('Removed'), r.undo); },
    'cal.feed.form': async (_, f) => { const [u, n] = f.querySelectorAll('input'), r = await E.subscribe(u.value.trim(), n.value.trim()); if (r && r.error) { say(r.message, null, { kind: 'error' }); return; } if (r && r.ok) say(r.msg || t('Subscribed'), r.undo); await ctx.redraw(); await refresh(); },
    'cal.acc.connect': async (p) => { const r = await E.connect(p, { redirect: location.href.split('?')[0] }); const S = st(); if (r.authUrl) { ctx.openUrl(r.authUrl); return; } S.err = r.message; S.fallback = r.fallback; if (r.ok && r.accountId) await E.connectAccount(r.accountId, { provider: p, label: r.label }); await again(); },
    'cal.acc.icloud': async (_, f) => { const [u, p] = f.querySelectorAll('input'), r = await E.connect('icloud', { username: u.value, appPassword: p.value }), S = st(); if (r.ok) { await E.connectAccount(r.accountId, { provider: 'icloud', label: r.label || 'iCloud' }); S.err = null; await E.syncPull(r.accountId); } else { S.err = r.message; S.fallback = r.fallback; } p.value = ''; await again(); await refresh(); },
    'cal.acc.sync': async (id) => { const r = await E.syncPull(id); say(r.ok ? t('{n} events updated', { n: r.count != null ? r.count : (r.created || 0) + (r.updated || 0) }) : r.message || t('That did not work.'), null, r.ok ? {} : { kind: 'error' }); await refresh(); },
    'cal.acc.busy': async (id) => { const r = await E.busyFrom(id, V().today, require0(V().today)); if (r && r.ok === false) say(r.message, null, { kind: 'error' }); else { await E.setFilter({ show: { busy: true } }); say(t('Busy times from that calendar are shown as Busy.')); } await refresh(); },
    'cal.acc.write.chg': async (id, el) => { await E.setWriteBack(id, !!el.checked); const S = st(); S.preview = null; const a = S0().accounts[id];
      if (el.checked && a && a.provider !== 'icloud') { const r = await E.connect(a.provider, { redirect: location.href.split('?')[0], write: true }); if (r.authUrl) { ctx.openUrl(r.authUrl); return; } } await again(); },
    'cal.acc.new.chg': async (id, el) => { await E.setSendNew(id, !!el.checked); await again(); }, 'cal.acc.preview': async (id) => { const S = st(); S.preview = { id, plan: E.pushPreview(id) }; await ctx.redraw(); },
    'cal.acc.push': async (id) => { const r = await E.pushApply(id); const S = st(); S.preview = null; say(r.ok ? t('Changes sent') : r.message || t('That did not work.'), null, r.ok ? {} : { kind: 'error' }); await again(); },
    'cal.acc.off': async (id) => { const r = await E.disconnect(id, { keepEvents: false }); say(r.ok ? t('Disconnected') : r.message || t('That did not work.'), null, r.ok ? {} : { kind: 'error' }); await again(); await refresh(); }, 'cal.acc.dupes': async () => { await run(E.mergeDuplicates()); await again(); },
    'cal.link.detail': async (v) => { await save({ feedlink: { ...S0().feedlink, detail: v } }); }, 'cal.link.cal.chg': async (id, el) => { const cur = new Set(S0().feedlink.calendars || []); if (el.checked) cur.add(id); else cur.delete(id); await save({ feedlink: { ...S0().feedlink, calendars: [...cur] } }); },
    'cal.link.make': async () => { if (!E.settings().toggles.feedlink && E.available('feedlink')) await E.setSwitch('feedlink', true);      // asking for a link is switching it on
      const r = await E.makeFeedLink({}), S = st(); S.err = r.ok ? null : r.message; if (r.ok) S.link = r; await ctx.redraw(); }, 'cal.link.new': async () => { await E.revokeFeedLink(); const r = await E.makeFeedLink({}), S = st(); S.err = r.ok ? null : r.message; S.link = r.ok ? r : null; await ctx.redraw(); if (r.ok) say(t('New link made. The old one stopped working.')); },
    'cal.link.revoke': async () => { const r = await E.revokeFeedLink(), S = st(); if (r.ok) S.link = null; else S.err = r.message; await ctx.redraw(); if (r.ok) say(t('Sharing stopped. The link no longer works.')); }, 'cal.link.copy': async () => { const u = (st().link || {}).url; try { await navigator.clipboard.writeText(u); say(t('Link copied')); } catch { say(t('Select the link and copy it.'), null, { kind: 'error' }); } },
    'cal.book.set': async (v) => { const [k, val] = v.split('|'); await save({ booking: { ...S0().booking, [k]: +val } }); }, 'cal.book.on': async () => { const r = await E.publishBooking(), S = st(); S.err = r.ok ? null : r.message; await again(); await refresh(); }, 'cal.book.off': async () => { const r = await E.unpublishBooking(), S = st(); S.err = r.ok ? null : r.message; await again(); },
    'cal.book.yes': async (i) => { const S = st(), r = await E.decideBooking(S.reqs[+i], true); say(r.ok ? t('Booked') : r.message || t('That did not work.'), r.undo || null, r.ok ? {} : { kind: 'error' }); await again(); await refresh(); }, 'cal.book.no': async (i) => { const S = st(); await E.decideBooking(S.reqs[+i], false); await again(); },
    'cal.exp': async (k) => { if (k === 'json') ctx.saveFile('calendar-backup.json', E.exportJson(), 'application/json'); else { const x = E.exportIcs({}); ctx.saveFile('calendar.ics', typeof x === 'string' ? x : x.text, 'text/calendar'); } say(t('Saved a backup')); },
    'cal.imp.file.chg': async (_, el) => { const f = el.files && el.files[0], S = st(); if (!f) return; if (f.size > 5 * 1024 * 1024) { S.err = t('That file is over 5 MB.'); return ctx.redraw(); } const text = await f.text(), p = E.importPreview(text, /\.json$/i.test(f.name) ? 'json' : 'ics'); if (p.error) { S.err = p.message || t('That file could not be read.'); S.prev = null; } else { S.err = null; S.prev = p; } await ctx.redraw(); },
    'cal.imp.go': async () => { const S = st(); ctx.closeSheet(); await run(E.importApply(S.prev)); },
    'cal.ins.why': async (id) => { const S = st(); S.open = S.open === id ? null : id; await ctx.redraw(); }, 'cal.ins.do': async (id) => { if (id === 'cal.find') await ctx.show('find', {}); else ctx.closeSheet(); },
  };
  void insightCards; void services;
  return A;
}
export const loadInsights = async (V, S) => { const r = await insightCards({ engine: V.E, today: V.today }); S.cards = r.cards; S.needs = r.needs; };
