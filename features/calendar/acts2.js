// Actions for planning with other people and tasks: find a time, the Plan tray, suggested times, picture or words to an event, invitations and answers, search, breaking a job into steps.
import { t } from '../../engines/calendar/strings.js';
import { addDays } from '../../engines/time/civil.js';
import { hm } from '../../engines/calendar/dates.js';
import * as IV from '../../engines/calendar/invites.js';
import { newDraft } from './sheets.js';

const toDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('read')); r.readAsDataURL(file); });
export function makeActs2(ctx) {
  const { engine: E, UI, say, run, refresh } = ctx, V = () => ctx.V(), st = () => ctx.sheet();
  const reload = async () => { const S = st(); if (S && S.type === 'find') await findLoad(S); await ctx.redraw(); };
  async function findLoad(S) { S.res = await E.findTime({ minutes: S.minutes || 60, days: S.days || 7, withPartner: S.both !== false }); }
  const A = {
    'cal.find.set': async (v) => { const [k, val] = v.split('|'); const S = st(); S[k] = +val; await reload(); }, 'cal.find.both.chg': async (_, el) => { const S = st(); S.both = !!el.checked; await reload(); },
    'cal.find.use': async (i) => { const S = st(), s = S.res.slots[+i]; if (!s) return; const d = newDraft(V(), 'event'); Object.assign(d, { date: s.date, start: hm(s.start), minutes: S.minutes || 60, shared: !!V().partner && S.both !== false }); d.wk = ctx.V().wk; await ctx.show('edit', { draft: d }); },
    'cal.plan.it': async (id) => { const task = (await E.tray()).find((x) => x.id === id); if (!task) return; const r = await E.findTime({ minutes: Number(task.est) || 45, days: 7, withPartner: false }); const s = r.slots[0]; if (!s) return say(t('No free time found this week for that task.'), null, { kind: 'error' }); await run(E.dropTask(id, s.date, s.start)); const S = st(); if (S && S.type === 'plan') { S.tray = await E.tray(); await ctx.redraw(); } },
    'cal.sug.accept': async (i) => { const S = st(), s = S.list[+i]; if (!s) return; const r = await run(E.acceptSuggestion(s)); if (r) { S.list.splice(+i, 1); await ctx.redraw(); } },
    'cal.sug.move': async (i) => { const S = st(), s = S.list[+i]; if (!s) return; if (s.start + 60 + (s.end - s.start) <= 21 * 60) { s.start += 60; s.end += 60; } else { s.date = addDays(s.date, 1); s.start = 9 * 60; s.end = 9 * 60 + (s.end - s.start || 30); } s.text = hm(s.start) + '\u2013' + hm(s.end); await ctx.redraw(); },
    'cal.sug.remove': async (i) => { const S = st(), s = S.list[+i]; if (!s) return; const gone = (await E.kvGet('cal.sug.gone', [])).concat(s.taskId); await E.kvSet('cal.sug.gone', gone); S.list.splice(+i, 1); say(t('Removed. It will not be suggested again.'), async () => { await E.kvSet('cal.sug.gone', gone.slice(0, -1)); }); await ctx.redraw(); },
    'cal.cap.in': async (_, el) => { st().text = el.value; }, 'cal.cap.text': async () => { const S = st(); const r = await E.fromText(S.text || ''); S.err = null; if (r.error || r.ok === false) { S.err = r.message || t('That did not work.'); S.props = null; } else S.props = (r.proposals || r.events || []).map((p) => ({ ...p })); await ctx.redraw(); },
    'cal.cap.file.chg': async (_, el) => { const f = el.files && el.files[0]; const S = st(); if (!f) return; if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { S.err = t('Choose a PNG, JPEG or WebP picture.'); return ctx.redraw(); } if (f.size > 5 * 1024 * 1024) { S.err = t('That picture is over 5 MB. Crop it or take a smaller screenshot.'); return ctx.redraw(); }
      const ok = await import('../../core/ui/dialog.js').then((m) => (m.confirmDialog ? m.confirmDialog({ title: t('Send this picture to be read?'), message: t('It goes to the server to read the event and is not kept.'), confirmLabel: t('Send'), cancelLabel: t('Cancel') }) : true)).catch(() => true); if (!ok) { el.value = ''; return; }
      const url = await toDataUrl(f), r = await E.fromPicture({ base64: url.split(',')[1], mime: f.type, consent: true }); S.err = null; if (r.error || r.ok === false) { S.err = r.message || t('That did not work.'); S.props = null; } else S.props = (r.proposals || r.events || []).map((p) => ({ ...p })); await ctx.redraw(); },
    'cal.cap.pick.chg': async (i, el) => { const S = st(); if (S.props[+i]) S.props[+i]._on = !!el.checked; },
    'cal.cap.add': async () => { const S = st(), list = (S.props || []).filter((p) => p._on !== false); if (!list.length) return; ctx.closeSheet(); await run(E.acceptProposals(list)); },
    'cal.inv.add': async (id, form) => { const S = st(), inp = form.querySelector('input'), v = (inp.value || '').trim(); const r = await E.invite(id, [{ email: v }]); if (!r || r.error) { S.err = (r && r.message) || t('Type an email address like name@example.com.'); await ctx.redraw(); return; } S.err = null; if (r.sent && r.sent.mailto) { S.mailto = r.sent.mailto; S.fallback = r.sent.fallback || r.sent.message; } else { S.mailto = null; say(r.msg || t('Invitation sent'), r.undo); } await ctx.redraw(); },
    'cal.inv.partner': async (id) => { const p = V().partner; if (p) { await run(E.invite(id, [{ uid: p.id, name: p.name }])); await ctx.redraw(); } }, 'cal.inv.remove': async (v) => { const [id, key] = v.split('|'); await run(E.uninvite(id, key)); await ctx.redraw(); },
    'cal.open.mail': async () => { /* the link opens the mail app */ },
    'cal.rsvp': async (v) => { const [id, status] = v.split('|'); await run(E.answer(id, status)); },
    'cal.search': async (_, el) => { const S = st(); S.q = el.value; S.res = el.value.trim() ? await E.view.search(el.value) : { items: [], jump: null }; const box = ctx.sheetEl() && ctx.sheetEl().querySelector('#cal-res'); if (box) box.innerHTML = (await import('./sheets.js')).searchResults(V(), S); },
    'cal.steps.in': async (_, el) => { st().text = el.value; }, 'cal.steps.go': async () => { const S = st(), lines = String(S.text || '').split('\n').map((x) => x.trim()).filter(Boolean); if (!lines.length) { S.err = t('Add at least one step.'); return ctx.redraw(); } const r = await E.breakDown(S.task.id, lines.map((title) => ({ title }))); if (r && r.error) { S.err = r.message; return ctx.redraw(); } ctx.closeSheet(); await run(Promise.resolve(r)); },
  };
  void IV; void UI; void refresh;
  return A;
}
