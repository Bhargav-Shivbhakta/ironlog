// Actions of the community sheets. Each returns {msg, undo?} like the rest of extra.js; widget.js draws afterwards.
import { templateOf, withTemplate } from '../../engines/skin/community.js';

export const COMMUNITY_SHEETS = ['community', 'croutine', 'cshare', 'creviews'];
export function communityActs({ m, app, show, redraw }) {
  const E = m.E, A = app.A, msg = (text) => ({ msg: text, noUndo: true });
  const C = { mode: 'browse', routines: [], mine: [], open: null, parts: [], skip: new Set(), title: '', named: false, first: '', say: '', product: null, reviews: { items: [], mine: null, stars: 0 }, stars: 0, text: '', reporting: null, reported: [] };
  const api = () => E.community, on = () => !!(A.settings && A.settings.community) && !!api();
  const val = (id, d) => { const el = document.getElementById(id); return el ? el.value : d; };
  async function load() {
    C.say = ''; if (!on()) return;
    const r = await (C.mode === 'mine' ? api().mine() : api().routines());
    if (r.ok) C[C.mode === 'mine' ? 'mine' : 'routines'] = r.items; else C.say = r.say;
  }
  async function loadReviews() {
    const p = m.prodOf(C.product); if (!p || !on()) return;
    const r = await api().reviews(p.name); if (!r.ok) { C.say = r.say; return; }
    C.reviews = r; C.stars = r.mine ? r.mine.stars : 0; C.text = r.mine ? r.mine.text : ''; C.named = !!(r.mine && r.mine.by);
  }
  async function prep(n, arg) {
    C.first = api() ? api().firstName() : ''; C.reporting = null; C.say = '';
    if (n === 'community') await load();
    if (n === 'cshare') { const plan = await E.plan(); C.parts = plan.routines.filter((r) => r.steps.length); C.skip = new Set(); C.title = ''; C.named = false; }
    if (n === 'creviews') { if (arg) C.product = arg; await loadReviews(); }
  }
  const acts = {
    async cmode(v) { C.mode = v; await load(); return null; },
    async copen(id) { C.open = id; await show('croutine'); return null; },
    async ccopy(id) {
      const r = C.routines.find((x) => x.id === id); if (!r) return null;
      await E.savePlan(withTemplate(await E.plan(), r), 'Routine copied'); await m.load();
      return { msg: r.title + ' added to your routines', close: true, undo: async () => { await E.undo(); await m.load(); } };
    },
    cskip: (id) => { C.title = val('sk-ctitle', C.title); if (C.skip.has(id)) C.skip.delete(id); else C.skip.add(id); return null; },
    async cshare() {
      C.title = val('sk-ctitle', C.title);
      const r = await api().shareRoutine({ title: C.title, template: templateOf(await E.plan(), C.skip), named: C.named });
      if (!r.ok) { C.say = r.say; return null; }
      C.mode = 'mine'; await show('community'); return { msg: 'Sent. It appears once it is reviewed.', undo: async () => { await api().remove('routines', r.id); await load(); } };
    },
    cstar: (n) => { C.text = val('sk-ctext', C.text); C.stars = +n; return null; },
    async cpost() {
      C.text = val('sk-ctext', C.text); const p = m.prodOf(C.product); if (!p) return null;
      const r = await api().review({ product: p.name, stars: C.stars, text: C.text, named: C.named });
      if (!r.ok) { C.say = r.say; return null; }
      C.say = ''; await loadReviews(); return msg(r.changed ? 'Changed. It appears once it is reviewed again.' : 'Sent. It appears once it is reviewed.');
    },
    async cremove(arg) {
      const [kind, id] = arg.split('~'), r = await api().remove(kind, id); if (!r.ok) return msg(r.say);
      if (kind === 'reviews' && C.product) await loadReviews(); await load(); return msg('Removed from the community');
    },
    crep: (id) => { C.reporting = id; return null; },
    async csend(arg) { const [kind, id, reason] = arg.split('~'), r = await api().report(kind, id, reason); if (!r.ok) return msg(r.say); C.reporting = null; C.reported.push(id); return msg('Reported'); },
  };
  const chg = {
    async xcomm(a, v) { await E.setSettings({ community: v === '1' }); A.settings = await E.settings(); await load(); redraw(); return msg(v === '1' ? 'Community on' : 'Community off'); },
    ctitle: (a, v) => { C.title = v; return null; }, ctext: (a, v) => { C.text = v; return null; }, cnamed: (a, v) => { C.named = v === '1'; return null; },
  };
  return { C, acts, chg, prep };
}
