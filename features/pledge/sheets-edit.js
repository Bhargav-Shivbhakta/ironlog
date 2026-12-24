// The new / change pledge sheet: templates and suggestions first (one tap), then the plain form. Loaded when first opened.
import { ic, esc, btn, bigBtn, chip, seg, group, field, toggle } from './html.js';
import { SRC, srcText, sourceDefaults } from '../../engines/pledge/index.js';
import { TEMPLATES, GOALS, fromTemplate } from '../../engines/pledge/more.js';
import { WEEK } from './model.js';
import { MESSAGES } from '../../engines/pledge/more.js';
const INLINE_MAX = 60000;

const DAYS7 = [1, 2, 3, 4, 5, 6, 0];                           // Monday first, the engine's 0 = Sunday
const PARAM = { steps: ['min', 'Steps a day', 'number'], daypct: ['pct', 'Share of the day done (%)', 'number'], morning: ['before', 'Done before', 'time'], todon: ['n', 'Tasks finished', 'number'], watern: ['litres', 'Litres', 'number'], sleep: ['hours', 'Hours of sleep', 'number'], focus: ['minutes', 'Minutes of focus', 'number'], overall: ['pct', 'Day score (%)', 'number'], schedule: ['name', 'Name of the block', 'text'], chore: ['name', 'Name of the chore', 'text'], weightgoal: ['target', 'Target weight (kg)', 'number'] };
export const blank = (today) => ({ title: '', why: '', kind: 'own', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], perWeek: 3, length: 21, start: today, misses: 2, src: null, quit: false, save: { money: '', minutes: '' }, target: null, prize: { name: '', url: '', amount: '' }, remind: { on: true, onlyIfNotDone: true, early: true } });
export function fromRow(p) { return { ...JSON.parse(JSON.stringify({ title: p.title, why: p.why || '', kind: p.kind, mode: p.mode, days: p.days, perWeek: p.perWeek, length: p.length, start: p.start, misses: p.misses, src: p.src, quit: !!p.quit, timer: p.timer ? { min: p.timer.min } : null, save: { money: '', minutes: '', ...(p.save || {}) }, target: p.target || null, prize: { name: '', url: '', amount: '', ...(p.prize || {}) }, remind: p.remind || { on: true } })) }; }

function pick(D, m) {
  const g = {}; for (const t of TEMPLATES) (g[t.goal] = g[t.goal] || []).push(t); const f = D.goal || 'move', props = D.goals || [];
  return { t: 'New pledge', sub: 'Pick one, or write your own', label: 'New pledge',
    b: (props.length ? `<div class="sgroup"><h4>From your goals <small>· one tap</small></h4><div class="sbox">${props.map((p, i) => `<button type="button" class="wl rowlink" data-act="p.use|g~${i}">${ic('sparkles')}<span class="grow"><b>${esc(p.title)}</b><small>${esc(p.why || '')}</small></span>${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div></div>` : '') +
      `<div class="sgroup"><h4>Ideas</h4><div class="chips" role="group" aria-label="Kinds of pledge">${Object.entries(GOALS).map(([k, l]) => chip('goal|' + k, l, k === f)).join('')}</div><div class="sbox">${(g[f] || []).map((t) => `<button type="button" class="wl rowlink" data-act="p.use|t~${t.id}"><span class="grow"><b>${esc(t.title)}</b><small>${t.kind === 'linked' ? 'Ticks itself from ' + esc(SRC[t.src.type].g) : 'I tick it'} · ${t.len} days</small></span>${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div></div>` +
      bigBtn('use|own', 'Write my own', 'btn--secondary', 'pencil') };
}
// The one place a suggestion or a clearer wording appears. It is always there with its height kept, and only its content is replaced (never the whole form),
// so nothing below it moves and a tap that is already on its way is not lost.
export function slotHtml(D) {
  if (D.sug) return `<div class="notice-row">${ic('sparkles')}<span class="grow">${D.sug.src ? 'This could tick itself from <b>' + esc(srcText(D.sug.src)) + '</b>.' : esc(D.sug.message || '')}</span>${D.sug.src ? btn('sug.use', 'Use it', 'btn--secondary') : ''}</div>`;
  if (D.rw) return `<div class="notice-row">${ic('wand-sparkles')}<span class="grow">Easier to keep: <b>${esc(D.rw.title)}</b></span>${btn('rw.use', 'Use it', 'btn--secondary')}</div>`;
  return '<p class="sug-idle">If another app can tick it, it shows here.</p>';
}
// a quit pledge can count what it gives back: the money and the minutes the habit cost each day (engines/pledge/quit.js)
const quitSave = (f) => { const s = f.save || {}; return `<div class="numrow">${field('Cost a day (optional)', `<input class="input" inputmode="decimal" data-in="p.f.save.money" value="${esc(s.money ?? '')}">`)}${field('Minutes a day (optional)', `<input class="input" inputmode="numeric" data-in="p.f.save.minutes" value="${esc(s.minutes ?? '')}">`)}</div>`; };
// a pledge you tick can carry a timer: a countdown, or a stopwatch (0) that you stop when you are done (features/pledge/timer.js)
const timerPick = (f) => toggle('f.timer', !!f.timer, 'Use a timer') + (f.timer ? `<div class="chips" role="group" aria-label="Timer">${[[0, 'Stopwatch'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour']].map(([n, l]) => chip('f.tmin|' + n, l, f.timer.min === n)).join('')}</div>` : '');
const moreRow = (f) => `<div class="sbox"><button type="button" class="wl rowlink" data-act="p.f.more" aria-expanded="false">${ic('list-plus')}<span class="grow"><b>More options</b><small>${esc(f.length + ' days · ' + (f.misses === 1 ? '1 miss' : f.misses + ' misses') + ' allowed' + (f.prize && f.prize.name ? ' · ' + f.prize.name : ''))}</small></span>${ic('chevron-down', 'icon--s chev')}</button></div>`;
function form(D, m) {
  const f = D.form, e = D.err ? `<p class="err" role="alert">${esc(D.err)}</p>` : '', lk = f.kind === 'linked', ids = Object.keys(SRC);
  const grp = {}; for (const k of ids) (grp[SRC[k].g] = grp[SRC[k].g] || []).push(k);
  const par = lk && PARAM[f.src && f.src.type] ? PARAM[f.src.type] : null;
  // a new pledge shows the few fields that matter; length, misses, prize and the rest wait behind More options with their defaults shown (rating gap 2)
  const full = !!(D.edit || D.more || f.quit || f.timer || f.target || (f.prize && (f.prize.name || f.prize.image)));
  return { t: D.edit ? 'Change pledge' : 'New pledge', sub: D.edit ? esc(m.row(D.edit) ? m.row(D.edit).p.title : '') : 'Make it small and clear', label: 'Pledge form',
    b: e + field('What is the promise?', `<input class="input" data-in="p.f.title" maxlength="120" value="${esc(f.title)}" placeholder="For example: Read 20 minutes">`) +
      field('Why does it matter? (optional)', `<input class="input" data-in="p.f.why" maxlength="300" value="${esc(f.why)}">`) +
      `<div class="sgroup"><h4>Who ticks it</h4>${seg('f.kind', [['own', 'I tick it'], ['linked', 'It ticks itself']], f.kind, 'Who ticks it', true)}</div>` + `<div class="sug-slot" data-sug-slot aria-live="polite">${slotHtml(D)}</div>` +
      (lk ? `<div class="sgroup"><h4>Ticks itself from</h4>${Object.entries(grp).map(([g, l]) => `<div class="chips" role="group" aria-label="${esc(g)}"><span class="chiplabel">${esc(g)}</span>${l.map((k) => chip('f.src|' + k, esc(SRC[k].label), f.src && f.src.type === k)).join('')}</div>`).join('')}${f.src && SRC[f.src.type] ? `<p class="prose-2">${esc(SRC[f.src.type].sub)}</p>` : ''}${f.src && f.src.type === 'chore' && (D.chores || []).length ? `<div class="chips" role="group" aria-label="Chore">${D.chores.map((c) => chip('f.chore|' + c.id, esc(c.name), f.src.id === c.id)).join('')}</div>` : par ? field(par[1], `<input class="input" data-in="p.s.${par[0]}" ${par[2] === 'number' ? 'inputmode="decimal"' : ''} value="${esc(f.src[par[0]] == null ? '' : f.src[par[0]])}">`) : ''}</div>` : '') +
      `<div class="sgroup"><h4>How often</h4>${seg('f.mode', [['days', 'Some days'], ['perweek', 'Times a week']], f.mode === 'perweek' ? 'perweek' : 'days', 'How often', true)}` +
      (f.mode === 'perweek' ? `<div class="chips" role="group" aria-label="Times a week">${[1, 2, 3, 4, 5, 6, 7].map((n) => chip('f.pw|' + n, n, f.perWeek === n)).join('')}</div>` : `<div class="chips" role="group" aria-label="Days">${DAYS7.map((d, i) => chip('f.day|' + d, WEEK[i], f.days.includes(d))).join('')}</div>`) + '</div>' +
      (full ? `<div class="sgroup"><h4>How long</h4><div class="chips" role="group" aria-label="Days in the pledge">${[7, 14, 21, 30, 60, 90].map((n) => chip('f.len|' + n, n + ' days', f.length === n)).join('')}</div>${field('Or type the days', `<input class="input" inputmode="numeric" data-in="p.f.length" value="${esc(f.length)}">`)}</div>` +
      `<div class="sgroup"><h4>Misses allowed <small>· days you can skip and still win</small></h4><div class="chips" role="group" aria-label="Misses allowed">${[0, 1, 2, 3, 5, 7].map((n) => chip('f.miss|' + n, n, f.misses === n)).join('')}</div></div>` +
      `<div class="sgroup"><h4>Prize</h4>${field('What do you win?', `<input class="input" data-in="p.f.prize.name" maxlength="80" value="${esc(f.prize.name)}" placeholder="For example: A new book">`)}${field('A link to it (optional)', `<input class="input" data-in="p.f.prize.url" inputmode="url" value="${esc(f.prize.url || '')}">`)}${field('Cost, to set aside in Budget (optional)', `<input class="input" data-in="p.f.prize.amount" inputmode="decimal" value="${esc(f.prize.amount || '')}">`)}${f.prize.image ? `<div class="photo-row"><img class="prize-img" src="${esc(f.prize.image)}" alt="Prize photo">${btn('f.rmphoto', 'Remove photo', 'btn--neutral', 'trash-2')}</div>` : ''}<label class="btn btn--secondary btn--s filebtn">${ic('camera', 'icon--s')}<span>${f.prize.image ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" data-chg="p.photo" hidden></label></div>` +
      `<div class="sgroup"><h4>More</h4>${field('Start on', `<input class="input" type="date" data-in="p.f.start" value="${esc(f.start)}">`)}${toggle('f.quit', f.quit, 'A pledge to not do something', 'Kept every day unless you tell it you slipped.')}${f.quit ? quitSave(f) : ''}${f.kind === 'own' && !f.quit ? timerPick(f) : ''}${toggle('f.num', !!f.target, 'Count a number', 'Ticks when you reach it, like pages or minutes.')}${f.target ? `<div class="numrow">${field('Unit', `<input class="input" data-in="p.t.unit" value="${esc(f.target.unit || '')}" maxlength="12">`)}${field('Amount', `<input class="input" inputmode="decimal" data-in="p.t.value" value="${esc(f.target.value)}">`)}${seg('f.dir', [['up', 'At least'], ['down', 'At most']], f.target.dir || 'up', 'Direction')}</div>` : ''}</div>` : moreRow(f)),
    f: `<div class="btnrow">${bigBtn('f.save', D.edit ? 'Save changes' : 'Start pledge', 'btn--primary', 'check')}</div>` };
}
export const SHEETS = { new: (m, D) => (D.form ? form(D, m) : pick(D, m)), edit: (m, D) => form(D, m) };

// actions for this sheet; ctx = {m, D, redraw, say, run, closeSheet, show, refresh, eng, today}
export function acts(ctx) {
  const { m, eng } = ctx, F = () => ctx.D.form;
  const set = (patch) => { Object.assign(F(), patch); ctx.redraw(); };
  const toNum = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : d; };
  const draft = (x) => { const f = { ...blank(m.T()), ...x }; f.save = { money: '', minutes: '', ...(x.save || {}) }; f.prize = { name: '', url: '', amount: '', ...(x.prize || {}) }; f.title = x.title || ''; return f; };
  return {
    goal: (k) => { ctx.D.goal = k; ctx.redraw(); },
    use: async (a) => { const [k, id] = a.split('~'); let x; if (k === 't') x = fromTemplate(TEMPLATES.find((t) => t.id === id), m.T()); else if (k === 'g') x = ctx.D.goals[+id]; else x = blank(m.T());
      ctx.D.form = draft({ ...x, start: m.T() }); ctx.D.err = ''; ctx.redraw(); },
    'f.kind': (v) => { const f = F(); f.kind = v; if (v === 'linked' && !f.src) f.src = sourceDefaults('steps'); if (v === 'own') f.src = null; ctx.redraw(); },
    'f.src': (t) => { const f = F(); f.src = sourceDefaults(t); if (!f.title.trim()) f.title = TEMPLATES.find((x) => x.src && x.src.type === t)?.title || ''; ctx.redraw(); },
    'f.chore': (id) => { const c = (ctx.D.chores || []).find((x) => x.id === id); if (c) { const f = F(); f.src = { ...f.src, id: c.id, name: c.name }; ctx.redraw(); } },
    'f.mode': (v) => set({ mode: v }), 'f.pw': (v) => set({ perWeek: +v }), 'f.len': (v) => set({ length: +v }), 'f.miss': (v) => set({ misses: +v }),
    'f.day': (v) => { const f = F(), n = +v; set({ days: f.days.includes(n) ? f.days.filter((x) => x !== n) : [...f.days, n].sort() }); },
    'f.more': async () => { ctx.D.more = true; await ctx.redraw(); const el = document.querySelector('.sheet [aria-label="Days in the pledge"] .chip'); if (el) el.focus({ preventScroll: true }); }, 'f.quit': () => set({ quit: !F().quit }), 'f.timer': () => set({ timer: F().timer ? null : { min: (F().target && F().target.unit === 'min' && F().target.value) || 20 } }), 'f.tmin': (v) => set({ timer: { min: +v } }), 'f.num': () => set({ target: F().target ? null : { value: 10, unit: 'min', dir: 'up' } }), 'f.dir': (v) => { F().target.dir = v; ctx.redraw(); },
    'sug.use': () => { const s = ctx.D.sug; if (s && s.src) { const f = F(); f.kind = 'linked'; f.src = s.src; ctx.D.sug = null; ctx.redraw(); } },
    'rw.use': () => { const r = ctx.D.rw; if (r) { const f = F(); Object.assign(f, { title: r.title, ...(r.src ? { kind: 'linked', src: r.src } : {}), ...(r.target ? { target: r.target } : {}), ...(r.mode ? { mode: r.mode, perWeek: r.perWeek || f.perWeek } : {}) }); ctx.D.rw = null; ctx.redraw(); } },
    'f.rmphoto': async () => {
      const f = F(), was = f.prize.image, ref = f.prize.imageRef; f.prize.image = ''; f.prize.imageRef = null;
      if (ctx.D.edit) { const r = await eng.clearPhoto(ctx.D.edit); if (r.error) { f.prize.image = was; f.prize.imageRef = ref; ctx.D.err = r.message || 'Could not remove it'; } else { await m.load(); await ctx.refresh(); ctx.say({ msg: 'Photo removed', undo: async () => { await r.undo(); await m.load(); await ctx.refresh(); if (ctx.D.form) { ctx.D.form.prize.image = was; ctx.D.form.prize.imageRef = ref; ctx.redraw(); } } }); } }
      else ctx.say({ msg: 'Photo removed', undo: async () => { F().prize.image = was; ctx.redraw(); } });
      ctx.redraw();
    },
    photo: async (v, el) => { const file = el.files && el.files[0]; if (!file) return; const url = await shrink(file); if (url.length > INLINE_MAX && !ctx.D.photoOn) { ctx.D.err = MESSAGES['too-big']; ctx.redraw(); return; } F().prize.image = url; ctx.redraw(); },
    'f.save': async () => {
      const f = JSON.parse(JSON.stringify(F())); f.title = f.title.trim(); f.length = Math.max(1, Math.round(toNum(f.length, 21))); const a = toNum(f.prize.amount, 0); if (a > 0) f.prize.amount = a; else delete f.prize.amount;
      if (f.target) f.target.value = toNum(f.target.value, 1); if (f.src) for (const [k, v] of Object.entries(f.src)) if (['min', 'pct', 'n', 'litres', 'hours', 'minutes', 'target'].includes(k)) f.src[k] = toNum(v, 0);
      const r = ctx.D.edit ? await eng.edit(ctx.D.edit, f) : await eng.add(f);
      if (r.error) { ctx.D.err = r.message || 'Check the form'; ctx.redraw(); return; }
      if (!ctx.D.edit && r.id && /^data:/.test(f.prize.image || '') && ctx.D.photoOn) await eng.photo(r.id, f.prize.image);
      ctx.closeSheet(); await m.load(); await ctx.refresh(); ctx.say({ msg: f.title + (ctx.D.edit ? ' saved' : ' started'), undo: async () => { await r.undo(); await m.load(); } });
    },
    suggest: async () => { const f = F(); if (f.kind === 'own' && f.title.trim().length > 3) { const r = await eng.suggestSource(f.title); const sug = r.src ? r : null, w = await eng.rewrite(f.title), rw = w.proposal && w.proposal.title !== f.title ? w.proposal : null; if (JSON.stringify([sug, rw]) !== JSON.stringify([ctx.D.sug, ctx.D.rw])) { ctx.D.sug = sug; ctx.D.rw = rw; const slot = document.querySelector('[data-sug-slot]'); if (slot) slot.innerHTML = slotHtml(ctx.D); } } },
  };
}
// a picture is shrunk on the device before it is kept (small enough to live in the record)
export async function shrink(file, max = 480, q = 0.7) {
  const bmp = await createImageBitmap(file), s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
}
