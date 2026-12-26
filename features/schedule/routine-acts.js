// The Schedule routine editor's actions (data-act="s.rt.*" and the paste-a-timetable "s.pt.*"), moved out of widget.js (A-2, 400-line cap)
// unchanged: the same handlers, reading the open sheet's state through D() and replacing it through setD(), as more.js and extras.js do.
//   acts({ m, S, say, show, refresh, redraw, close, D, setD, setDraft, editFields, editDirty, typed }) -> { 'rt.open': fn, ... }
// setDraft(d) parks the block being edited while the categories sheets are open ("Back to the block", widget.js returnDraft).
import { hmShow } from './html.js';
import { urlOk } from '../../engines/schedule/extras.js';
import { parseTimetable } from '../../engines/schedule/parse.js';
import { WEEK_ORDER, validateWeek } from '../../engines/schedule/blocks.js';

export function acts(c) {
  const { m, S, say, show, refresh, redraw, close, D, setD, setDraft, editFields, editDirty, typed } = c;
  async function saveRoutine(list, msg) { const dd = D().week[D().day], prev = JSON.parse(JSON.stringify(dd)); let variants = dd.variants, blocks = dd.blocks; if (D().alt && variants) { const alts = variants.alts.map((x, i) => (i === D().alt - 1 ? list : x)); variants = { ...variants, alts }; } else blocks = list;
    await S.saveDay(D().day, blocks, variants); D().week = await S.week(); D().edit = null; D().edit0 = null; await refresh(); say({ msg, undo: async () => { await S.saveDay(D().day, prev.blocks, prev.variants); D().week = await S.week(); } }); }
  return {
    'rt.open': () => show('routine'),
    'rt.day': async (v) => { D().day = v; D().alt = 0; D().edit = null; await redraw(); },
    'rt.new': async () => { D().edit = { id: '', activity: '', start: '09:00', end: '10:00', link: '', url: '', category: '', fixed: false, steps: [] }; D().edit0 = editFields(D().edit); D().confirm = null; D().err = ''; await redraw(); },
    'rt.edit': async (id) => { const dd = D().week[D().day], list = D().alt && dd.variants ? dd.variants.alts[D().alt - 1] : dd.blocks, b = list.find((x) => x.id === id); if (b) { D().edit = { id, activity: b.activity, start: b.start, end: b.end, link: (b.link && b.link.app !== 'url' && b.link.app) || '', url: (b.link && b.link.url) || '', category: b.category || '', fixed: !!b.fixed, steps: (b.steps || []).map((x) => ({ title: x.title || x.name || '', minutes: +x.minutes || 0 })) }; D().edit0 = editFields(D().edit); D().confirm = null; D().err = ''; await redraw(); } },
    'rt.cat': async (v) => { D().edit.category = v; await redraw(); },
    'rt.cats': async () => { setDraft(D()); await show('catedit'); D().ret = true; await redraw(); },      // the draft stays; "Back to the block" returns to it
    'rt.keep': async () => { D().confirm = null; await redraw(); },
    'rt.discard': async () => { const all = D().confirm && D().confirm.all; D().confirm = null; D().edit = null; D().edit0 = null; if (all) return close(); await redraw(); },
    'rt.link': async (v) => { D().edit.link = v; await redraw(); }, 'rt.fixed': async (v) => { D().edit.fixed = v === '1'; await redraw(); }, 'rt.step.add': async () => { (D().edit.steps = D().edit.steps || []).push({ title: '', minutes: 5 }); await redraw(); const i = document.querySelector('[data-in="rt.step.' + (D().edit.steps.length - 1) + '.title"]'); if (i) i.focus(); }, 'rt.step.del': async (i) => { D().edit.steps.splice(+i, 1); await redraw(); }, 'rt.cancel': async () => { if (editDirty()) { D().confirm = { all: false }; return redraw(); } D().edit = null; await redraw(); },
    'rt.save': async () => { const e = D().edit, tt = await typed(), st = tt(e.start), en = tt(e.end); if (!e.activity.trim() || !st || !en) { D().err = `Type a name and times like ${hmShow('09:00')}.`; return redraw(); }
      const u = urlOk(e.url); if (u.error) { D().err = u.message; return redraw(); }
      const dd = D().week[D().day], list = (D().alt && dd.variants ? dd.variants.alts[D().alt - 1] : dd.blocks).slice(), nb = { ...(list.find((x) => x.id === e.id) || {}), start: st, end: en, activity: e.activity.trim(), link: e.url && e.url.trim() ? { app: 'url', url: u.url, label: 'Link' } : e.link ? { app: e.link } : null }; if (e.category) nb.category = e.category; else delete nb.category; if (e.fixed) nb.fixed = true; else delete nb.fixed; { const st = (e.steps || []).filter((x) => String(x.title || '').trim()).map((x) => ({ title: String(x.title).trim().slice(0, 60), minutes: Math.max(0, Math.min(240, Math.round(+x.minutes || 0))) })); if (st.length) nb.steps = st; else delete nb.steps; } if (!e.id) delete nb.id;
      const next = e.id ? list.map((x) => (x.id === e.id ? nb : x)) : list.concat(nb); const bad = validateWeek({ [D().day]: next }, [D().day]); if (bad) { D().err = bad.message; return redraw(); }
      return saveRoutine(next, e.id ? e.activity.trim() + ' saved' : e.activity.trim() + ' added'); },
    'rt.del': async () => { const e = D().edit, dd = D().week[D().day], list = (D().alt && dd.variants ? dd.variants.alts[D().alt - 1] : dd.blocks).filter((x) => x.id !== e.id); return saveRoutine(list, e.activity + ' removed'); },
    'rt.alt': async (v) => { const dd = D().week[D().day], prev = JSON.parse(JSON.stringify(dd)); const variants = v === '1' ? { ref: m.b.today.slice(0, 8) + '01', every: 2, alts: [dd.blocks.map((b) => ({ ...b }))] } : null; await S.saveDay(D().day, dd.blocks, variants); D().week = await S.week(); D().alt = 0; await refresh(); say({ msg: v === '1' ? D().day + ' now alternates weeks' : D().day + ' is the same every week', undo: async () => { await S.saveDay(D().day, prev.blocks, prev.variants); } }); },
    'rt.altsel': async (v) => { D().alt = +v; await redraw(); },
    'rt.starter': () => show('starters'), 'rt.use': async (id) => { const r = await S.applyStarter(id); close(); await refresh(); say(r); },
    'rt.copyday': () => { const day = D().day; setD({ day }); return show('copyday'); }, 'rt.cp': async (v) => { D().to.has(v) ? D().to.delete(v) : D().to.add(v); await redraw(); },
    'rt.cpgo': async () => { const r = await S.copyDay(D().day, [...D().to]); close(); await refresh(); say(r); },
    'rt.lastweek': async () => { const r = await S.copyLastWeek(); await refresh(); say(r); },
    'rt.suggest': () => show('suggest'), 'rt.sg': async (i) => { D().pick.has(+i) ? D().pick.delete(+i) : D().pick.add(+i); await redraw(); },
    'rt.sggo': async () => { const r = await S.acceptSuggestions([...D().pick].map((i) => D().list[i])); close(); await refresh(); say(r); },
    'rt.paste': () => show('paste'),
    'pt.read': async () => { D().res = parseTimetable(D().text); await redraw(); },
    'pt.add': async () => { const week = await S.week(), prev = JSON.parse(JSON.stringify(week)); for (const b of D().res.blocks) week[b.day].blocks.push({ start: b.start, end: b.end, activity: b.activity }); for (const d of WEEK_ORDER) await S.saveDay(d, week[d].blocks, week[d].variants); close(); await refresh(); say({ msg: D().res.blocks.length + ' blocks added', undo: async () => { for (const d of WEEK_ORDER) await S.saveDay(d, prev[d].blocks, prev[d].variants); } }); },
  };
}
