// Actions for the sheets that are not the widget's own (loaded with them). ctx = {m, eng, D, redraw, say, run, closeSheet, show, refresh, automations}
import { toast } from '../../core/ui/toast.js';
import { autoData } from './prep.js';
import { addDays } from '../../engines/time/civil.js';
import { weekOf } from '../../engines/pledge/stats.js';
import { timeText } from '../../core/ui/time-text.js';
import * as timer from './timer.js';

const fin = (ctx, r, ok) => { if (r.error) { ctx.say({ msg: r.message || 'Could not do that', noUndo: true, err: true }); return false; } if (ok) ctx.say({ msg: ok, undo: r.undo }); return true; };
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
export function makeActs(ctx) {
  const { m, eng } = ctx, R = async (p, ok) => { const r = await p; if (!r) return r; await m.load(); const g = fin(ctx, r, ok); await ctx.refresh(); return g; };
  const referee = async (a, ok) => {
    const [owner, id] = a.split('~'), who = m.name(owner);
    // the answer is written into their shared record; being named on it is enough (view), so a refusal means Pledge is no longer shared
    const r = await eng.confirm(id, ok, owner).catch(() => ({ error: 'refused', message: who + ' is not sharing this pledge with you any more.' }));
    fin(ctx, r.error === 'nothing' ? { ...r, message: 'Nothing is waiting any more' } : r, ok ? 'OK sent to ' + who : 'Sent: not yet');
    await (ctx.hasSheet() ? ctx.show('squad') : ctx.refresh());
  };
  // timer pledges: a countdown that reaches zero ticks the pledge (once, and never unticks one already kept); a stopwatch ticks on Done
  const tickNow = async (id, run) => { const r = m.row(id); if (!r || r.today || r.st !== 'active') { ctx.redraw(); return; }
    const t = r.p.target, res = t && t.unit === 'min' && !run.min ? await eng.tick(id, undefined, { value: timer.minutesRun(run) }) : null;
    if (res) { await m.load(); await ctx.refresh(); ctx.say(res.error ? { msg: res.message, noUndo: true } : { msg: res.short ? 'Not quite there yet · ' + res.value + ' of ' + res.need : 'Kept · ' + r.p.title, undo: res.undo }); }
    else await ctx.run(m.check(id)); ctx.redraw(); };
  timer.onFinish((id, run) => tickNow(id, run));
  return {
    proof: async (id, el) => { const f = el && el.files && el.files[0]; if (!f) return; const { shrink } = await import('./sheets-edit.js'); const img = await shrink(f, 360, 0.6), r = await eng.proof(id, m.T(), img); await m.load(); fin(ctx, r, 'Photo added'); await ctx.refresh(); },
    proofrm: async (id) => { const r = await eng.proof(id, m.T(), null); await m.load(); fin(ctx, r, 'Photo removed'); await ctx.refresh(); },
    proofshare: async (id) => { const p = m.row(id) && m.row(id).p; if (!p) return; R(eng.edit(id, { proofShare: !p.proofShare }), p.proofShare ? 'Photos kept to you' : 'Photos shown to your partner'); },
    mood: async (a) => { const [id, v] = a.split('~'), r = await eng.mood(id, m.T(), +v); await m.load(); fin(ctx, r, r.on ? 'Saved: ' + (['', 'Hard', 'Low', 'Okay', 'Good', 'Great'][+v] || '') : 'Cleared'); await ctx.refresh(); },
    'timer.go': (id) => { const r = m.row(id); if (!r || !r.p.timer) return; timer.start(id, r.p.timer.min); ctx.redraw(); },
    'timer.stop': (id) => { const run = timer.stop(id); ctx.redraw(); if (run) ctx.say({ msg: 'Timer stopped', undo: () => { timer.restore(id, run); ctx.redraw(); } }); },
    'timer.done': async (id) => { const run = timer.stop(id); if (run) await tickNow(id, run); },
    'rm.on': (id) => R(eng.setRemind(id, { on: (m.row(id).p.remind || {}).on === false }), 'Reminder changed'),
    'rm.only': (id) => R(eng.setRemind(id, { onlyIfNotDone: (m.row(id).p.remind || {}).onlyIfNotDone === false }), 'Reminder changed'),
    'rm.early': (id) => R(eng.setRemind(id, { early: (m.row(id).p.remind || {}).early === false }), 'Reminder changed'),
    auto: (id) => R(eng.edit(id, { auto: m.row(id).p.auto === 'manual' ? 'auto' : 'manual' }).then(async (r) => r), 'Saved'),
    rest: async (a) => { const [id, w] = a.split('~'), r = await eng.rest(id, w === 'today' ? m.T() : addDays(m.T(), -1)); ctx.D.rests = eng.restsLeft(id); await m.load(); fin(ctx, r, 'Rest day set · the streak keeps going'); await ctx.refresh(); },
    newFrom: async (id) => { await ctx.show('new'); await (await ctx.mod('edit')).acts(ctx).use('t~' + id); },
    'remind.recap': async () => { const r = await eng.remindRecap(); fin(ctx, r, 'Reminder set for ' + timeText('20:00')); await ctx.refresh(); },
    unrest: async (a) => { const [id, d] = a.split('~'); const r = await eng.unrest(id, d); await m.load(); fin(ctx, r, 'Rest day taken back'); ctx.D.rests = eng.restsLeft(id); await ctx.refresh(); },
    pause: async (id) => { const r = await eng.pause(id, ctx.D.pf || m.T(), ctx.D.pt || m.T(), ctx.D.pr || ''); if (r.error) { ctx.D.err = r.message; return ctx.redraw(); } ctx.D.err = ''; await m.load(); fin(ctx, r, 'Paused · it ends ' + r.end); await ctx.refresh(); },
    unpause: async (a) => { const [id, i] = a.split('~'); await R(eng.unpause(id, +i), 'Pause removed'); },
    pauseall: async () => { const r = await eng.pauseAll(ctx.D.pf || m.T(), ctx.D.pt || m.T(), ''); await m.load(); ctx.closeSheet(); await ctx.refresh(); ctx.say({ msg: r.count + (r.count === 1 ? ' pledge paused' : ' pledges paused'), undo: r.undo }); },
    inv: async (a) => { const [id, uid, role] = a.split('~'); const r = await eng.invite(id, uid, role); await m.load(); fin(ctx, r, 'Asked ' + m.name(uid) + '. They have to say yes.'); await (ctx.hasSheet() ? ctx.show('partner', id) : ctx.refresh()); },
    stop: async (id) => { const r = await eng.stopSupport(id); await m.load(); fin(ctx, r, 'Stopped'); await (ctx.hasSheet() ? ctx.show('partner', id) : ctx.refresh()); },
    nudge: (id) => R(eng.setSupport(id, { nudge: (m.row(id).p.supporter || {}).nudge === false }), 'Saved'),
    note: async (id) => { const t = String(ctx.D.note != null ? ctx.D.note : '').trim(), r = await eng.note(id, m.T(), t); await m.load(); fin(ctx, r, t ? 'Note saved' : 'Note cleared'); await ctx.refresh(); },
    // the laptop recap's share card: that week's count, drawn on the device
    'card.week': async (to) => { const rec = eng.recap(weekOf(to)); if (!rec) return; const file = new File([await weekCard(rec)], 'pledge-week.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My week' }); return; } catch { /* cancelled */ } } download('pledge-week.png', file, 'image/png'); ctx.say({ msg: 'Saved to your downloads', noUndo: true }); },
    card: async (id) => { const r = m.row(id); if (!r) return; const blob = await streakCard(r, m); const file = new File([blob], 'pledge.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My streak' }); return; } catch { /* cancelled */ } } download('pledge-streak.png', blob, 'image/png'); ctx.say({ msg: 'Saved to your downloads', noUndo: true }); },
    acc: async (a) => { const [id, uid] = a.split('~'); const r = await eng.answer(id, uid, true); fin(ctx, r, 'You are in. You can stop any time.'); await (ctx.hasSheet() ? ctx.show('squad') : ctx.refresh()); },
    dec: async (a) => { const [id, uid] = a.split('~'); const r = await eng.answer(id, uid, false); fin(ctx, r, 'Said no, kindly'); await (ctx.hasSheet() ? ctx.show('squad') : ctx.refresh()); },
    block: async (id) => { const r = await eng.lastChanceBlock(id); await ctx.refresh(); fin(ctx, r, 'Added to Schedule'); },
    nudgeNow: async (id) => { const r = await eng.nudge(id); if (!r.error) ctx.say({ msg: 'Sent', noUndo: true }); ctx.refresh(); },
    // the referee's answer to a waiting claim; the owner's app applies it, so it can be taken back until then
    'ref.ok': (a) => referee(a, true),
    'ref.no': (a) => referee(a, false),
    cheers: (id) => R(eng.setSupport(id, { cheer: (m.row(id).p.supporter || {}).cheer === false }), 'Saved'),
    okfirst: (id) => R(eng.setSupport(id, { confirm: (m.row(id).p.supporter || {}).confirm === false }), 'Saved'),
    namehide: (id) => R(eng.setHidden(id, !m.row(id).p.hideTitle), 'Saved'),
    cheer: async (a) => { const [uid, pid] = a.split('~'); const r = await eng.cheer(pid || '', uid); if (!r.error) ctx.say({ msg: 'Cheer sent', noUndo: true }); },
    'fo.app': async (a) => { const [v, pid] = a.split('~'), id = pid || ctx.D.id; if (v === 'none') await R(eng.setForfeit(id, null), 'No job set'); else { ctx.D.fo = ctx.D.fo || ''; const cur = m.row(id).p.forfeit || {}; await eng.setForfeit(id, { app: v, title: cur.title || 'A small job' }); await m.load(); } await ctx.refresh(); },
    'fo.save': async (id) => { const f = m.row(id).p.forfeit || {}; const r = await eng.setForfeit(id, { app: f.app, title: (ctx.D.fo != null ? ctx.D.fo : f.title) || '' }); await m.load(); fin(ctx, r, 'Saved'); await ctx.refresh(); },
    bud: async (id) => { const p = m.row(id).p; const r = p.budget && p.budget.ref ? await eng.release(id) : await eng.reserve(id); await m.load(); fin(ctx, r, 'Saved'); await ctx.refresh(); },
    'ins.why': (id) => { const o = ctx.D.open || (ctx.D.open = new Set()); o.has(id) ? o.delete(id) : o.add(id); ctx.redraw(); },
    'recap.ai': async () => { const r = ctx.D.recap, x = await eng.aiRecap({ kept: r.kept, total: r.total, best: ctx.D.best }); if (x.ok && x.text) { ctx.D.aiLine = x.text; ctx.redraw(); } else ctx.say({ msg: x.message || 'No friendlier line this time', noUndo: true }); },
    am: async (a) => { const [id, mode] = a.split('~'); await ctx.automations.setMode(id, mode); ctx.D.auto = await autoData(ctx.automations); ctx.redraw(); },
    'am.ok': async (id) => { const r = await ctx.automations.accept(id); await m.load(); ctx.D.auto = await autoData(ctx.automations); await ctx.refresh(); if (r && r.text) ctx.say({ msg: r.text, undo: () => ctx.automations.undo(r.chainId) }); },
    'am.no': async (id) => { await ctx.automations.dismiss(id); ctx.D.auto = await autoData(ctx.automations); ctx.redraw(); },
    'am.undo': async (id) => { await ctx.automations.undo(id); await m.load(); ctx.D.auto = await autoData(ctx.automations); await ctx.refresh(); ctx.say({ msg: 'Undone', noUndo: true }); },
    export: async (k) => { if (k === 'csv') download('pledges.csv', await eng.exportCsv(), 'text/csv'); else download('pledges.json', await eng.exportJson(), 'application/json'); ctx.D.msg = 'Saved to your downloads.'; ctx.redraw(); },
    restore: async (v, el) => { const f = el.files && el.files[0]; if (!f) return; const r = await eng.restore(await f.text()); await m.load(); ctx.D.msg = r.error ? r.message : `Added ${r.created} and updated ${r.merged}.` + (r.errors && r.errors.length ? ' ' + r.errors.length + ' were skipped.' : ''); await ctx.refresh(); if (!r.error) ctx.say({ msg: ctx.D.msg, undo: r.undo }); },
    recover: async (id) => { await eng.recover(id); await m.load(); ctx.D.bin = await eng.bin(); await ctx.refresh(); ctx.say({ msg: 'Brought back', noUndo: true }); },
    'prog.start': async (a) => { const [id, n] = a.split('~'), P = await import('../../engines/pledge/programmes.js'), f = P.stepFields(id, +n); if (!f) return; const r = await eng.add(f); await m.load(); if (fin(ctx, r, f.title + ' started')) ctx.redraw(); await ctx.refresh(); },
    'chart.by': (v) => { ctx.D.by = v; ctx.redraw(); },
    'src.on': async (k) => { const cur = await eng.settings(), r = await eng.setSettings({ [k]: !cur[k] }); ctx.D.cfg = await eng.settings(); ctx.D.msg = ''; await eng.syncLinked(); await m.load(); await ctx.refresh(); ctx.say({ msg: cur[k] ? 'Switched off' : 'Switched on', undo: r.undo }); },
    'src.user': async () => { const user = String(ctx.D.ghu != null ? ctx.D.ghu : ctx.D.cfg.githubUser || '').trim(), x = await (await import('../../engines/pledge/external.js')).githubDays(user); if (x.error && x.error !== 'offline' && x.error !== 'busy') { ctx.D.msg = x.message; return ctx.redraw(); }
      const r = await eng.setSettings({ githubUser: user }); ctx.D.cfg = await eng.settings(); ctx.D.msg = x.message || 'Saved.'; await eng.syncLinked(); await m.load(); await ctx.refresh(); ctx.say({ msg: 'GitHub name saved', undo: r.undo }); },
    'src.strava': async () => { const r = await eng.strava.connect(); if (r.url) return location.assign(r.url); ctx.D.msg = 'Strava is not available yet.'; ctx.redraw(); },
    'stake.arm': async (a) => { const [id, amount] = a.split('~'), r = await eng.stake.arm(id, +amount); if (r.url) { location.assign(r.url); return; } fin(ctx, r, 'Stake set'); ctx.D.stake = await eng.stake.status(id); ctx.redraw(); },
    'stake.cancel': async (id) => { const r = await eng.stake.cancel(id); fin(ctx, r, 'Stake removed'); ctx.D.stake = await eng.stake.status(id); ctx.redraw(); },
    cfg: async (k) => { const cur = await eng.settings(), r = await eng.setSettings({ [k]: !(k === 'remind' ? cur[k] !== false : cur[k]) }); ctx.D.cfg = await eng.settings(); if (k === 'ai' && !ctx.ready.ai && ctx.D.cfg.ai) { await eng.setSettings({ ai: false }); ctx.D.cfg = await eng.settings(); toast({ message: 'Not available yet.' }); } await ctx.refresh(); if (k !== 'ai') ctx.say({ msg: k === 'shareTitles' ? (ctx.D.cfg.shareTitles ? 'Partners see pledge names' : 'Partners no longer see pledge names') : ctx.D.cfg[k] === false ? 'Switched off' : 'Switched on', undo: async () => { await r.undo(); ctx.D.cfg = await eng.settings(); } }); },
    'cfg.rest': async (v) => { const r = await eng.setSettings({ restPerMonth: +v }); ctx.D.cfg = await eng.settings(); ctx.redraw(); ctx.say({ msg: 'Rest days saved', undo: async () => { await r.undo(); ctx.D.cfg = await eng.settings(); } }); },
  };
}

async function weekCard(rec) {
  const c = document.createElement('canvas'); c.width = c.height = 1080; const x = c.getContext('2d');
  x.fillStyle = 'white'; x.fillRect(0, 0, 1080, 1080); x.fillStyle = 'black'; x.textAlign = 'center';
  x.font = '600 52px Inter, system-ui, sans-serif'; x.fillText('Pledge, ' + rec.week.from + ' to ' + rec.week.to, 540, 220);
  x.font = '800 280px Inter, system-ui, sans-serif'; x.fillText(String(rec.kept), 540, 600);
  x.font = '600 56px Inter, system-ui, sans-serif'; x.fillText('of ' + rec.total + ' ticks kept', 540, 700); x.font = '500 46px Inter, system-ui, sans-serif'; x.fillText(rec.headline, 540, 840);
  return await new Promise((ok) => c.toBlob(ok, 'image/png'));
}
// the streak card: a plain picture of the streak, made on the device (nothing is uploaded); the name is the person's own words
async function streakCard(r, m) {
  const c = document.createElement('canvas'); c.width = c.height = 1080; const x = c.getContext('2d'), css = getComputedStyle(document.documentElement), token = (n) => css.getPropertyValue(n).trim(), ink = token('--color-ink') || 'black', ac = token('--app-pledge-ink') || 'teal';
  x.fillStyle = token('--color-surface') || 'white'; x.fillRect(0, 0, 1080, 1080); x.fillStyle = token('--app-pledge-soft') || 'white'; x.fillRect(0, 0, 1080, 200); x.fillStyle = ac; x.font = '600 44px Inter, system-ui, sans-serif'; x.fillText('Pledge', 72, 120);
  x.fillStyle = ink; x.font = '800 300px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(String(r.c.streak), 540, 560); x.font = '600 56px Inter, system-ui, sans-serif'; x.fillText(r.c.streak === 1 ? 'day streak' : 'day streak', 540, 640);
  x.font = '500 54px Inter, system-ui, sans-serif'; const t = r.p.title.length > 34 ? r.p.title.slice(0, 33) + '…' : r.p.title; x.fillText(t, 540, 780); x.fillStyle = token('--color-ink-2') || 'black'; x.font = '500 40px Inter, system-ui, sans-serif'; x.fillText(r.c.done + ' days kept of ' + r.c.totalDue, 540, 860);
  return await new Promise((ok) => c.toBlob(ok, 'image/png'));
}
