// First-run setup (SPEC §5c): at most 3 questions per app, each with 2 to 4 plain answers, one marked Recommended and already picked, so Continue
// alone gives a good setup. Skip keeps the recommended settings. Every answer writes a normal setting (a row of the app's page, or the question's
// apply()); nothing is set only here. Route: #settings?p=setup:<app>&step=<n>&a=<answer>. Shown the first time an app opens (firstRun), and from
// "Run <App> setup again" in the app's About group.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { href, APP_ICON } from './render.js';
import { recOf } from './rows.js';
import { NAMES } from './whole.js';

const KEY = (app) => 'hub.setup.' + app;
export const seen = (app) => { try { return !!localStorage.getItem(KEY(app)); } catch { return true; } };
export const markSeen = (app) => { try { localStorage.setItem(KEY(app), '1'); } catch { /* this visit only */ } };
export const questions = (model, s) => (model.setup || []).filter((q) => q.show == null || q.show(s));
const rowOf = (page, id) => page.groups.flatMap((g) => g.rows).find((r) => r.id === id);
// the recommended answer: the question's own, or the recommended value of the row it writes
export const recAnswer = (q, page, s) => (q.rec !== undefined ? q.rec : q.row ? recOf(rowOf(page, q.row), s) : q.answers[0][0]);
const sv = (...a) => esc(a.join('|'));

export function setupHTML({ app, model, page, s, step, picked }) {
  const qs = questions(model, s), name = NAMES[app], tile = `<span class="sv-tile sv-tile--l" data-app="${esc(app)}" aria-hidden="true">${ic(APP_ICON[app] || 'settings', 'icon--s')}</span>`;
  if (step >= qs.length) {
    const done = s.setupAnswers || {};
    return `<div class="sv sv-setup" data-app="${esc(app)}" data-sv-page="setup:${esc(app)}"><div class="sv-apphead">${tile}<h1>${esc(name)} is ready</h1></div>` +
      (Object.keys(done).length ? `<ul class="list" role="list">${qs.map((q, i) => (done[i] != null ? `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(q.q)}</span><span class="row-sub">${esc((q.answers.find(([k]) => String(k) === String(done[i])) || [, ''])[1])}</span></span></div></li>` : '')).join('')}</ul>` : '') +
      `<p class="sv-foot">Change any of these in ${esc(name)} settings.</p><div class="sv-setup-acts"><a class="btn btn--primary" href="#${esc(app)}" data-sv="setupend|${esc(app)}">Done</a><a class="btn btn--plain" href="${href('app:' + app)}" data-sv="setupend|${esc(app)}">${esc(name)} settings</a></div></div>`;
  }
  const q = qs[step], rec = recAnswer(q, page, s), cur = picked != null ? picked : rec;
  return `<div class="sv sv-setup" data-app="${esc(app)}" data-sv-page="setup:${esc(app)}"><div class="sv-apphead">${tile}<p class="sv-eyebrow">Question ${step + 1} of ${qs.length}</p><h1>${esc(q.q)}</h1></div>` +
    `<ul class="list" role="radiogroup" aria-label="${esc(q.q)}">${q.answers.map(([k, l]) => `<li><a class="row" role="radio" aria-checked="${String(k) === String(cur)}" href="${href('setup:' + app, { step, a: k })}"><span class="row-text"><span class="row-title">${esc(l)}</span></span>${String(k) === String(rec) ? '<span class="sv-v">Recommended</span>' : ''}${String(k) === String(cur) ? ic('check', 'icon--s sv-check') : '<span class="sv-check" aria-hidden="true"></span>'}</a></li>`).join('')}</ul>` +
    `<div class="sv-setup-acts"><button type="button" class="btn btn--primary" data-sv="${sv('setupgo', app, step, cur)}">Continue</button><a class="btn btn--plain" href="${href('setup:' + app, { step: qs.length })}" data-sv="setupend|${esc(app)}">Skip</a></div></div>`;
}
// Continue: the answer is written through its row (with that row's own set), then the next question
export async function answer({ model, page, s, step, value }) {
  const q = questions(model, s)[step]; if (!q) return;
  const v = typeof q.answers[0][0] === 'number' ? +value : value;
  let out = null;
  if (q.apply) out = await q.apply(s, v); else if (q.row) { const r = rowOf(page, q.row); if (r && r.set) await r.set(s, v); }
  if (out && out.then) { try { sessionStorage.setItem('hub.setupThen', out.then); } catch { /* the person opens it themselves */ } }
  // the latest answer decides; one picked again over an earlier one's addition undoes both, back to before the setup
  const was = ADDED.get(q), now = out && out.added ? out.added : null;
  ADDED.set(q, now && was ? { msg: now.msg, undo: async () => { await now.undo(); await was.undo(); } } : now || was || null);
  try { const all = JSON.parse(sessionStorage.getItem('hub.setupAnswers') || '{}'); all[step] = v; sessionStorage.setItem('hub.setupAnswers', JSON.stringify(all)); } catch { /* the summary shows less */ }
}
// What an answer added beside its setting (Training's starter programme): shown once, with its Undo, when the setup ends (Done, Skip, the app's settings)
const ADDED = new Map();
export function takeAdded() { const list = [...ADDED.values()].filter(Boolean); ADDED.clear(); return list; }
