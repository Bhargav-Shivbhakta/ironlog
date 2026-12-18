// Controls of the app screens, part C: Points and rewards, Seasons and projects, Weather, Helper links.
import { confirmDialog } from '../../core/ui/dialog.js';
import { SEASONS } from '../../engines/chores/season.js';

// the project form: what it asks for, and the preview line under it (shared by the controls and the typed fields)
function projectPreview(ctx) {
  const { m, eng, redraw } = ctx, D = () => ctx.D;
  const spec = () => { const P = D().proj; return { name: P.name, jobs: P.jobs.split('\n').map((x) => x.trim()).filter(Boolean).map((name) => ({ name })), from: P.from, to: P.to, day: P.day, who: P.who }; };
  const preview = () => { const d = D(); d.proj.touched = !!(d.proj.name || d.proj.jobs); d.pv = d.proj.touched ? (() => { const p = eng.season.preview(spec()); return p.error ? { message: p.message } : p; })() : null; redraw(); };
  return { spec, preview };
}
export function actsC(ctx) {
  const { m, eng, say, refresh, redraw } = ctx, D = () => ctx.D, reload = async () => { await m.load(); await refresh(); };
  const { spec, preview } = projectPreview(ctx);
  const setPts = async (patch, msg, back) => { const r = await eng.points.set(patch); await ctx.reprep('points'); await reload(); say({ msg, undo: async () => { await eng.points.set(back || r.before); await ctx.reprep('points'); await reload(); } }); };
  return {
    // ---- points (off by default) ----
    'pts.on': (v) => setPts({ on: v === '1' }, v === '1' ? 'Points are on' : 'Points are off'),
    'pts.board': (v) => setPts({ leaderboard: v === '1' }, v === '1' ? 'Leaderboard is on' : 'Leaderboard is off'),
    'pts.period': async (v) => { await eng.points.set({ period: v }); await ctx.reprep('points'); },
    'pts.hide': async (v) => { await eng.points.hideBoard(v === '1'); await ctx.reprep('points'); },
    'rw.add': async () => { const d = D(), r = await eng.points.addReward(d.rw.name, d.rw.cost); if (r.error) { d.err = r.message; return redraw(); } await ctx.reprep('points'); say({ msg: r.reward.name + ' added', undo: async () => { await eng.points.removeReward(r.reward.id); await ctx.reprep('points'); } }); },
    'rw.del': async (id) => { const r = await eng.points.removeReward(id); await ctx.reprep('points'); say({ msg: (r.reward ? r.reward.name : 'Reward') + ' removed', undo: async () => { if (r.reward) await eng.points.restoreReward(r.reward); await ctx.reprep('points'); } }); },
    'rw.redeem': async (id) => { const r = await eng.points.redeem(id); if (r.error) { D().err = r.message; return redraw(); } await ctx.reprep('points'); say({ msg: r.record.name + ': ' + r.record.cost + ' points spent', undo: async () => { await eng.points.undoRedeem(r.record.id); await ctx.reprep('points'); } }); },
    'rw.undo': async (id) => { await eng.points.undoRedeem(id); await ctx.reprep('points'); say({ msg: 'Points given back', noUndo: true }); },
    // ---- seasons and projects ----
    'ss.pick': (v) => { D().ss.id = v; redraw(); },
    'ss.hemi': (v) => { D().hemi = v; redraw(); },
    'ss.preset': (id) => { const d = D(), s = SEASONS[d.hemi].find((x) => x[0] === id), y = m.b.today.slice(0, 4); d.ss.from = s[2]; d.ss.to = s[3]; d.ss.fromDate = y + '-' + s[2]; d.ss.toDate = y + '-' + s[3]; redraw(); },
    'ss.save': async () => { const d = D(), s = d.ss; if (!s.id) { d.errS = 'Choose a chore.'; return redraw(); } if (!s.from || !s.to) { d.errS = 'Pick a season or the two days.'; return redraw(); }
      const r = await eng.season.set(s.id, { from: s.from, to: s.to }); if (r.error) { d.errS = r.message || 'Could not save.'; return redraw(); } const name = m.rowOf(s.id).name; await ctx.reprep('season'); await reload();
      say({ msg: name + ' now rests out of season', undo: async () => { await eng.season.set(s.id, r.before); await ctx.reprep('season'); await reload(); } }); },
    'ss.off': async (id) => { const name = m.rowOf(id).name, r = await eng.season.set(id, null); await ctx.reprep('season'); await reload(); say({ msg: name + ' is on all year', undo: async () => { if (r.before) await eng.season.set(id, r.before); await ctx.reprep('season'); await reload(); } }); },
    'pj.day': (v) => { D().proj.day = +v; preview(); },
    'pj.who': (p) => { const P = D().proj; P.who = P.who.includes(p) ? P.who.filter((x) => x !== p) : [...P.who, p]; preview(); },
    'pj.add': async () => { const d = D(), r = await eng.season.addProject(spec()); if (r.error) { d.errP = r.message; return redraw(); } d.proj = { name: '', jobs: '', from: '', to: '', day: 6, who: m.people().slice(), touched: false }; d.pv = null; d.errP = ''; await ctx.reprep('season'); await reload();
      say({ msg: r.count + (r.count === 1 ? ' job' : ' jobs') + ' added over ' + r.weeks + (r.weeks === 1 ? ' week' : ' weeks'), undo: async () => { await eng.season.undoProject(r.ids); await ctx.reprep('season'); await reload(); } }); },
    // ---- weather ----
    'wx.pick': (v) => { D().pick = v; redraw(); },
    'wx.need': (v) => { D().need = v; redraw(); },
    'wx.save': async () => { const d = D(); if (!d.pick) { d.err = 'Choose a chore.'; return redraw(); } const r = await eng.weather.need(d.pick, d.need), name = m.rowOf(d.pick).name; await ctx.reprep('weather'); await reload();
      say({ msg: name + ' now follows the weather', undo: async () => { await eng.weather.need(d.pick, r.before); await ctx.reprep('weather'); await reload(); } }); },
    'wx.off': async (id) => { const r = await eng.weather.need(id, null); await ctx.reprep('weather'); await reload(); say({ msg: 'No longer follows the weather', undo: async () => { await eng.weather.need(id, r.before); await ctx.reprep('weather'); await reload(); } }); },
    'wx.place': async () => { const d = D(), r = await eng.weather.setPlace(d.lat, d.lng); if (r.error) { d.err = r.message; return redraw(); } await ctx.reprep('weather'); },
    'wx.geo': () => new Promise((done) => { const d = D(); if (!navigator.geolocation) { d.err = 'This device cannot find its place. Type the two numbers.'; redraw(); return done(); }
      navigator.geolocation.getCurrentPosition(async (p) => { await eng.weather.setPlace(p.coords.latitude, p.coords.longitude); await ctx.reprep('weather'); done(); }, () => { d.err = 'Location is blocked. Type your latitude and longitude instead.'; redraw(); done(); }, { timeout: 8000 }); }),
    'wx.retry': () => ctx.reprep('weather'),
    'wx.change': () => { const d = D(); d.w = { state: 'place', message: 'Where are you? The forecast is for this place.', items: [] }; redraw(); },
    'wx.move': async (a) => { const [choreId, to] = a.split('~'), r = await eng.weather.move([{ kind: 'move', choreId, to }]), name = m.rowOf(choreId).name; await ctx.reprep('weather'); await reload(); say({ msg: name + ' moved', undo: async () => { await eng.weather.undoMove(r.token); await ctx.reprep('weather'); await reload(); } }); },
    'wx.all': async () => { const items = D().w.items.filter((x) => x.kind === 'move'), r = await eng.weather.move(items); await ctx.reprep('weather'); await reload(); say({ msg: items.length + ' chores moved', undo: async () => { await eng.weather.undoMove(r.token); await ctx.reprep('weather'); await reload(); } }); },
    // ---- helper links ----
    'hl.auto': async (v) => { const on = v === '1', r = await eng.helper.setAutoConfirm(on); if (r.error) { D().err = r.message; return redraw(); } await ctx.reprep('helpers'); say({ msg: on ? 'Helper ticks confirm after 24 hours' : 'Helper ticks wait for you', undo: async () => { await eng.helper.setAutoConfirm(!on); await ctx.reprep('helpers'); } }); },
    'hl.days': (v) => { D().f.days = +v; redraw(); },
    'hl.tog': (id) => { const f = D().f; f.ids.has(id) ? f.ids.delete(id) : f.ids.add(id); redraw(); },
    'hl.create': async () => { const d = D(), f = d.f, r = await eng.helper.create({ label: f.label, choreIds: [...f.ids], days: f.days }); if (r.error) { d.err = r.message; return redraw(); }
      d.err = ''; const made = { label: r.record.label, url: r.url }; await ctx.reprep('helpers'); D().made = made; redraw(); say({ msg: 'Link made for ' + made.label, noUndo: true }); },
    'hl.stop': async (id) => { const l = D().live.find((x) => x.id === id), ok = await confirmDialog({ title: 'Stop this link?', body: (l ? l.label : 'The helper') + ' will no longer be able to tick chores. This cannot be undone; make a new link if needed.', confirm: 'Stop link' }); if (!ok) return;
      const r = await eng.helper.revoke(id); if (r.error) { D().err = r.message; return redraw(); } await ctx.reprep('helpers'); say({ msg: 'Link stopped', noUndo: true }); },
    'hl.copy': async () => { const url = D().made && D().made.url; if (!url) return; try { await navigator.clipboard.writeText(url); say({ msg: 'Link copied', noUndo: true }); } catch { const el = document.getElementById('hl-url'); if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } say({ msg: 'Press copy on the selected link', noUndo: true }); } },
  };
}
export function inputsC(ctx) {
  const D = () => ctx.D, { redraw } = ctx, { preview } = projectPreview(ctx), P = (k) => (v) => { const d = D(); d.proj[k] = v; preview(); };
  return { 'ss.pick.q': (v) => { D().ssq = v; redraw(); }, 'wx.pick.q': (v) => { D().wxq = v; redraw(); }, 'rw.name': (v) => { D().rw.name = v; }, 'rw.cost': (v) => { D().rw.cost = v; },
    'ss.from': (v) => { const s = D().ss; s.fromDate = v; s.from = v.slice(5); }, 'ss.to': (v) => { const s = D().ss; s.toDate = v; s.to = v.slice(5); },
    'pj.name': P('name'), 'pj.jobs': P('jobs'), 'pj.from': P('from'), 'pj.to': P('to'),
    'wx.lat': (v) => { D().lat = v; }, 'wx.lng': (v) => { D().lng = v; }, 'hl.label': (v) => { D().f.label = v; }, 'hl.q': (v) => { D().f.q = v; redraw(); } };
}
