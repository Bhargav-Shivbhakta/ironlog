// The Diet widget on Today: registers S / M / L / Wide / Tall into the widget registry, opens the sheets (core/ui/sheet) and routes every control (data-act="d.<name>|<arg>").
// Controls are the mockup's (design/widgets/diet.html), one for one. Setup is setup.js, outside services are services.js, rules are the engine's.
import { openSheet } from '../../core/ui/sheet.js';
import { toast, dismissToast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { addDays } from '../../engines/time/civil.js';
import { planWeek, sliderRange, groceryLines, setAllergy, setNone, createAutomations, MODES, netCarbs, cleanKeto, cleanRing, fasting, meds, recipeImport } from '../../engines/diet/index.js';
import { widgetBody, headTools } from './widget-views.js';
import { fitDiet } from './widget-views-core.js';
import { REF, TAGS } from './ref.js';
import { esc, ic, meter } from './html.js';
import { openPage, pageStyles, PAGE_VIEWS, routeOf, viewOf } from './pages.js';
import { timeText } from '../../core/ui/time-text.js';
import { createScanCam } from './scan-cam.js';
const PARTS = [() => import('./sheets-day.js'), () => import('./sheets-log.js'), () => import('./sheets-plan.js'), () => import('./sheets-app.js'), () => import('./why.js'), () => import('./insights.js'), () => import('./actions-log.js'), () => import('./cook-app.js'), () => import('./meals-app.js'), () => import('./actions-app.js'), () => import('./more.js'), () => import('./desktop.js'), () => import('./desk-views.js')];   // the sheets, pages and actions, in this order (parts() below)

// The sheet views, actions, setup and insights load the first time they are needed (the widget on Today stays small).
const buildSheets = (P) => ({ day: P.SD.day, meal: P.SD.meal, week: P.SD.week, habits: P.SD.habits, menu: P.SD.menu, log: P.SL.log, check: P.SL.check, pantry: P.SP.pantry, low: P.SP.low, plan: P.SP.plan, weekly: P.SP.weekly, settings: P.SP.settings, services: P.SP.services, insights: P.INS.insightsSheet,
  allergies: (m, D) => P.W.allergySheet(D.al),
  dayp: () => ({ t: 'Day', b: '' }), mealsp: () => ({ t: 'Meals', b: '' }), rview: () => ({ t: 'Recipe', b: '' }),
  fasting: P.MO.moreViews.fasting, meds: P.MO.moreViews.meds, nutrients: P.MO.moreViews.nutrients, importer: P.MO.moreViews.importer, report: P.MO.moreViews.report,
  library: P.SA.library, recipes: P.SA.recipes, recipe: P.SA.recipe, foods: P.SA.foods, food: P.SA.food, slots: P.MS.slots, yield: P.MS.yieldView, history: P.SA.history, progress: P.SA.progress, goals: P.SA.goals, cook: P.CK.cook, programme: P.SA.programme, backup: P.SA.backup });
const DETENT = { nutrients: 'large', importer: 'large', report: 'large', meds: 'large', recipes: 'large', foods: 'large', history: 'large', cook: 'large', day: 'large', yield: 'large', log: 'large', plan: 'large', insights: 'large', week: 'large', allergies: 'large' };
const uniq = (a) => [...new Set(a)];

// deps: {model, registry, engine, today, look?, services, kv, onOpen?: () => void, prefill?: {heightCm, weightKg}, ports?: {grocery, schedule, ai}}
export function installDiet({ model: m, registry, engine, today, look = () => document.documentElement.dataset.look || 'precision', services, kv, onOpen, prefill, ports = {}, router = null }) {
  let forcePage = false, leaving = false, routing = false, handle = null, name = null, D = { log: { tab: 'recent', mode: 'log', slot: 'Extra' }, plate: [], port: 1, tags: [], noteText: '', app: {} }, loading = null, setupH = null, SHEETS = {}, P = null, LG = null, AP = null, MOA = null, loadingParts = null;
  const autos = createAutomations({ kv, today, shared: async () => (await import('../integration/rule-modes.js')).sharedModes(), ports: { grocery: ports.grocery, schedule: ports.schedule, ai: ports.ai } });
  const ensure = () => (m.v ? Promise.resolve() : (loading = loading || reload()));
  async function decorate() {
    const v = m.v; v.ref = REF; const w = await m.pinned(); v.hasWhey = !!w; v.pinName = w ? w.name : ''; v.wheyP = w ? Math.round(w.protein * (w.defaultQty || w.basis) / w.basis) : 0;
    const pace = v.hasTargets ? await engine.pace.today().catch(() => null) : null; v.fasterLine = pace && pace.card ? pace.card.text || pace.card.line || '' : '';
    v.trainProposal = ''; if (v.isToday && v.hasTargets && !v.trainNote && !v.trainOff) { const en = await engine.energy.forDate(v.date).catch(() => null);
      if (en && en.workouts > 0) { const a = await autos.run('AUT-040', { targets: v.targets, trainingDay: true, goal: v.targets.goal }).catch(() => null); if (a && a.applied) await trainSet(a.result); else if (a && a.proposal) v.trainProposal = a.proposal.label; } }
    v.openProposal = v.hasTargets ? await engine.weekly.open().catch(() => null) : null;
    mine((await engine.prefs.get().catch(() => null)) || {});
  }
  // the lines the person switched on themselves: net carbs (keto view), a running fast, today's medicines
  function mine(p) {
    const v = m.v, k = cleanKeto(p.keto), f = fasting.status(p.fasting, Date.now()), md = meds.dayMeds(p.meds, today());
    const line = (view, icon, text) => `<button type="button" class="dw-link" data-act="d.sheet|${view}">${ic(icon)}<span>${text}</span>${ic('chevron-right', 'chev')}</button>`;
    v.keto = k.on ? k : null;
    v.lines = (v.isToday && f.on ? line('fasting', 'clock', f.done ? 'Fast done' : 'Fasting until ' + timeText(Math.round((f.endsAt - new Date(f.endsAt).setHours(0, 0, 0, 0)) / 60000))) : '') +
      (v.isToday && md.length ? line('meds', 'heart', 'Medicines: ' + md.filter((x) => x.taken).length + ' of ' + md.length + ' taken') : '');
    v.more = (k.on ? meter('Net carbs', Math.round(netCarbs(v.t)) + ' / ' + k.limit + ' g', netCarbs(v.t) / k.limit) : '') + v.lines;
  }
  async function trainSet(r) { if (kv && r) { await kv.set('diet.trainday.' + m.v.date, { protein: r.protein, kcal: r.kcal, note: r.note }); m.v.trainNote = r.note; m.v.goals = { ...m.v.goals, protein: r.protein, calories: r.kcal }; } }
  async function reload() { await m.load(); await decorate(); }
  registry.register({ type: 'diet', app: 'diet', title: 'Diet', icon: 'apple', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fitDiet())); return { body: widgetBody(m.v, size, look()), tools: headTools(m.v, size) }; } });
  window.addEventListener('resize', () => fitDiet());

  // ---------- drawing ----------
  async function refresh() {
    await reload();
    for (const el of document.querySelectorAll('.widget[data-type="diet"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body) continue;
      const on = el.contains(document.activeElement) && document.activeElement.getAttribute('data-act');   // the control being used by keyboard keeps focus over the redraw
      body.innerHTML = widgetBody(m.v, size, look());
      const t = headTools(m.v, size), row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools');
      if (t && row) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
      if (on && !el.contains(document.activeElement)) { const to = [...el.querySelectorAll('[data-act]')].find((x) => x.getAttribute('data-act') === on) || el.querySelector('[data-act^="d."]'); if (to) to.focus({ preventScroll: true }); }
    }
    fitDiet();
    await redrawSheet();
  }
  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, action: r.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => ((document.querySelector('.sheet.is-leaving') || performance.now() - closedAt < 600) && performance.now() - t0 < 900 ? requestAnimationFrame(wait) : show()); wait(); };
  const done = async (r) => {
    if (!r) return; if (r.sheet) { if (r.sheet === 'check') D.check = r.arg; await show(r.sheet, r.arg); return; }
    if (r.close) closeSheet(); await refresh(); say(r);
  };

  // ---------- sheets ----------
  const parseNote = (id) => { const e = m.entryOf(id), raw = (e && e.note) || '', [a, ...b] = raw.split(' · '); const tags = a.split(', ').filter((t) => TAGS.includes(t)); return { tags, free: tags.length ? b.join(' · ') : raw }; };
  async function prep(n, arg) {
    if (n === 'day' || n === 'dayp') D.energy = await engine.energy.forDate(m.v.date);
    if (n === 'rview') {
      const ids = engine.household ? engine.household() : [], names = ports.people ? await Promise.resolve(ports.people()).catch(() => []) : [];
      D.rview = { id: arg || (D.rview && D.rview.id), pantry: await m.pantryMap().catch(() => null), house: [{ uid: m.me, name: 'You' }, ...ids.filter((x) => x !== m.me).map((x) => ({ uid: x, name: ((names || []).find((y) => y.id === x) || {}).name || 'Household member' }))] };
    }
    if (n === 'progress') { const data = await P.INS.insightData(engine, today(), m.v); D.cards = P.INS.buildCards(data, today(), { water: false }); }
    D.ports = ports;
    if (n === 'meal') { D.swaps = null; D.meal = typeof arg === 'string' ? { id: arg } : arg || D.meal; D.port = 1; const p = parseNote(D.meal.id); D.tags = p.tags; D.noteText = p.free; D.saved = await engine.diary.saved(); D.savedChips = D.saved.slice(0, 4); }
    if (n === 'log') { D.saved = await engine.diary.saved(); D.recent = await engine.diary.recents(8); D.planMissing = planMissing(); if (arg) D.log = { tab: 'recent', mode: 'log', slot: 'Extra', ...arg }; else if (name !== 'log') D.log = { tab: 'recent', mode: 'log', slot: 'Extra' }; }
    if (n === 'pantry') D.pantryOpen = null;
    if (n === 'low') D.ticks = null;
    if (n === 'check') D.check = arg || D.check;
    if (n === 'plan') await planPrep(arg);
    if (n === 'weekly') { D.proposal = await engine.weekly.open(); }
    if (n === 'services') { D.resetAsk = false; D.settings = await services.settings(); const pf = (await engine.prefs.get()) || {}; D.keto = cleanKeto(pf.keto); D.ring = cleanRing(pf.ring); D.fdcKey = (kv && (await kv.get('diet.fdcKey').catch(() => ''))) || ''; }
    await MOA.prep(n);
    if (n === 'allergies') D.al = JSON.parse(JSON.stringify(m.allergies));
    if (n === 'insights') { const data = await P.INS.insightData(engine, today(), m.v); D.cards = P.INS.buildCards(data, today(), { water: !!ports.water }); D.needs = P.INS.needsOf(data, today()); D.open = D.open || new Set(); }
    await AP.prep(n); D.pinned = await m.pinned();
    D.svc = { estimate: (await services.flag('estimate')) && !!((await services.capabilities().catch(() => null)) || {}).ai, photo: await services.flag('photo'), voice: await services.flag('voice'), plan: await services.flag('plan'), search: await services.flag('search'), barcode: await services.flag('barcode'), fooddb: await services.flag('fooddb'), offbarcode: await services.flag('offbarcode'), link: await services.flag('link') };
    D.aiOn = D.svc.plan; D.canSpeak = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  function planMissing() {
    const have = new Set(m.v.rows.map((r) => r.mealId)); return (m.S.meals || []).filter((x) => x.profileId === m.me && !have.has(x.id)).map((x) => { const r = (m.recipesForMeal(x)[0]) || null; return { id: x.id, slot: x.slot, time: x.time, detail: r ? r.name : x.name, kcal: r ? Math.round(m.nOfItems(r.items.map((i) => ({ ...i, f: m.food(i.foodId) }))).calories) : 0 }; });
  }
  async function planOptions(budget) {
    const pantry = await m.pantryMap(), pr = (await engine.prefs.get()) || {}, from = addDays(today(), Math.max(0, m.v.off));
    return { pid: m.me, from, days: 7, pantry, budget, allergies: m.allergies, likes: pr.like || [], avoid: pr.avoid || [] };
  }
  async function planPrep(arg) {
    const o = await planOptions(arg && arg.budget != null ? arg.budget : D.budget == null ? null : D.budget); D.off0 = Math.max(0, m.v.off);
    if (!arg || !arg.keep) D.range = sliderRange(m.S, { ...o, budget: null });
    const g = await m.grocery.read().catch(() => null), pn = g ? g.products.filter((p) => (g.inventory[p.id] || {}).onHand > 0).map((p) => p.name) : [], t = m.v.targets;
    const r = await services.plan({ S: m.S, options: o, targets: t ? { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat } : null, pantryNames: pn }); D.plan = r.plan && r.plan.blocked ? { blocked: true } : r; D.opts = o;
  }
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${esc(c.sub)}</span>` : ''); };
  // previous/next day or week, beside the sheet's title (the kit's sheet and page heads take a title only)
  const setTools = (el, c) => { const old = el.querySelector('.d-tools'); if (old) old.remove(); if (c.tools) el.querySelector('h3').insertAdjacentHTML('afterend', c.tools); };
  const decorateBody = (c) => (c.allergyBanner ? `<button type="button" class="su-al su-al--amber su-bannerbtn" data-act="d.sheet|allergies"><span><b>Allergies are not set.</b> Tap to answer, so we can check your food.</span></button>` + c.b : c.b);
  // a laptop page: tabs, the side pane, the week plan on Meals
  const desk = (n, c) => {
    const el = handle.el; if (!handle.isPage) return;
    const s = screen(n, true); el.dataset.view = n; if (s) el.dataset.desk = ''; else delete el.dataset.desk;
    el.querySelector('.d-tabs').innerHTML = P.DK.tabs(n); el.querySelector('.d-top').innerHTML = s ? s.r : P.DK.topButtons(); el.querySelector('.d-aside').innerHTML = s ? '' : P.DK.aside(n, m, D);
    const back = el.querySelector('.d-back'); if (back) back.remove(); if (s && s.back) el.querySelector('.d-brand').insertAdjacentHTML('afterend', `<button type="button" class="btn btn--plain btn--s d-back" data-act="d.sheet|recipes">${ic('chevron-left')}Recipes</button>`);
  };
  const screen = (n, asPage) => (asPage && window.innerWidth > 700 && P.DV.DESK[n] ? P.DV.DESK[n](m, D) : null);
  const bodyOf = (n, c, asPage) => { const s = screen(n, asPage); return s ? s.b : decorateBody(c); };
  const setFoot = (c) => {
    let f = handle.el.querySelector('.sheet-foot');
    if (handle.isPage) f.innerHTML = c.f || '';
    else if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
  };
  // on a laptop a sheet opens over the page and the page stays; closing the sheet returns to it
  let under = null;
  const restore = () => { cam.stop(); handle = under ? under.h : null; name = under ? under.name : null; under = null; };
  // Scan a barcode: the live camera in the frame; a number read is looked up at once (scan-cam.js); a camera problem is said in the sheet
  const cam = createScanCam({ onCode: (code) => { if (!D.log) return; D.log.code = code; D.log.camMsg = ''; act['l.lookup'](); }, onState: (st, msg) => { if (!D.log) return; const was = D.log.camMsg || ''; D.log.camMsg = st === 'ready' ? '' : msg; if (was !== D.log.camMsg) draw(); } });
  const camSync = () => cam.sync(handle && handle.el, name === 'log' && !!D.log && D.log.view === 'new' && D.log.nf === 'scan' && !D.log.found && !D.log.busy);
  const freshCheck = () => Date.now() - (D.checkAt || 0) < 400;
  async function show(n, arg) {
    await parts(); await prep(n, arg); const c = SHEETS[n](m, D), wide = typeof window !== 'undefined' && window.innerWidth > 700;
    const asPage = PAGE_VIEWS.includes(n) && !(wide && n === 'history' && !forcePage) && (forcePage || wide || !!(handle && handle.isPage && handle.el.isConnected));
    if (under && asPage) { const top = handle; restore(); leaving = true; if (top) top.close(true); leaving = false; }
    if (wide && !asPage && handle && handle.isPage && handle.el.isConnected) { under = { h: handle, name }; handle = null; }
    name = n; if (n === 'check') D.checkAt = Date.now();
    if (handle && handle.el.isConnected && !!handle.isPage !== asPage) { const old = handle; handle = null; leaving = true; old.close(true); leaving = false; if (old.isPage && router && !routing) router.go('diet'); }
    const b = bodyOf(n, c, asPage), go = () => { if (asPage && router && !routing && routeOf(n)) router.go(routeOf(n)); };
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); setTools(handle.el, c); handle.body.innerHTML = b; setFoot(c); desk(n, c);
      go(); handle.body.scrollTop = 0; if (handle.isPage) handle.el.querySelector('.d-main').scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; return;
    }
    dismissToast();                                    // a toast from the last action must not sit over the new sheet's buttons
    handle = asPage ? openPage({ title: c.t, onClose: () => { if (me === handle) { handle = null; name = null; } if (router && !leaving) router.go('diet'); } }) : openSheet({ title: c.t, body: b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) restore(); } });
    if (asPage) { handle.body.innerHTML = b; setFoot(c); desk(n, c); go(); }
    const me = handle; handle.el.dataset.app = 'diet'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c); setTools(handle.el, c);
    handle.el.addEventListener('input', onInput); handle.el.addEventListener('change', onChange); handle.el.addEventListener('submit', onSubmit); camSync();
  }
  async function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return;
    if (name === 'meal' && !m.v.rows.some((r) => r.id === D.meal.id)) { closeSheet(); return; }
    if (under) { const top = handle, n2 = name; handle = under.h; name = under.name; if (name === 'dayp') D.energy = await engine.energy.forDate(m.v.date); draw(); handle = top; name = n2; }
    if (name === 'day' || name === 'dayp') D.energy = await engine.energy.forDate(m.v.date);
    if (name === 'log') { D.saved = await engine.diary.saved(); D.recent = await engine.diary.recents(8); D.planMissing = planMissing(); }
    draw();
  }
  function draw() {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), q = inSheet && document.activeElement.matches('[data-lq]');
    setHead(handle.el.querySelector('h3'), c); setTools(handle.el, c); body.innerHTML = bodyOf(name, c, handle.isPage); body.scrollTop = y; setFoot(c); desk(name, c);
    if (q) { const el = body.querySelector('[data-lq]'); if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); } }
    else if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
    camSync();
  }
  const region = () => { const r = handle && handle.el.querySelector('[data-lregion]'); if (r && name === 'log') r.innerHTML = P.SL.logList(m, D); else draw(); };
  let closedAt = -1e9;
  // closing after an action takes away the sheet on top, never the laptop page under it (`page` true: Back, Escape and route changes)
  const closeSheet = (page) => { if (!handle || (handle.isPage && page !== true && window.innerWidth > 700)) return; closedAt = performance.now(); const h = handle; restore(); h.close(true); };
  const ctx = { m, D, services, engine, done: (r) => done(r), reload: () => refresh(), redraw: () => draw(), region, close: closeSheet, say };
  // the first time a sheet, page, setup or the insights are needed: load their files, build the views and add their actions
  const parts = () => (P ? Promise.resolve() : (loadingParts = loadingParts || (async () => {
    // one file at a time, with a breath between them, so no single task parses more than one module (no task over 50 ms on a phone)
    // literal paths: an import of a path built from a name makes the release build treat every file of this folder as an entry, which splits the first-paint chunk (tools/release/shell-chunk.js peeks)
    const got = []; for (const f of PARTS) { got.push(await f()); await new Promise((r) => setTimeout(r, 0)); }
    const [SD, SL, SP, SA, W, INS, AL, CK, MS, AA, MO, DK, DV] = got;
    P = { SD, SL, SP, SA, W, INS, CK, MS, MO, DK, DV }; pageStyles(); SHEETS = buildSheets(P); LG = AL.logActions(ctx);
  AP = AA.appActions({ m, D, engine, services, kv, ports, today, show: (n, a) => show(n, a), reload: () => refresh(), done: (r) => done(r), redraw: () => draw(), say, root: () => (handle && handle.body) || null, name: () => name, render: () => bodyOf(name, SHEETS[name](m, D), !!(handle && handle.isPage)) });
    MOA = P.MO.moreActions({ m, D, engine, services, ports, today, show: (n, a) => show(n, a), reload: () => refresh(), redraw: () => draw(), say, root: () => (handle && handle.body) || null, name: () => name });
    Object.assign(act, LG.A, AP.A, MOA.A, DV.deskActions({ m, D, ports, engine, act, show: (n, a) => show(n, a), done: (r) => done(r), redraw: () => draw(), refresh: () => refresh(), say })); P.LG = LG; P.AP = AP;
  })()));

  // ---------- actions ----------
  const nextQ = (it, d) => P.SL.stepFood(it.f, it.qty, +d);
  const act = {
    sheet: (a) => { const p = a.split('|'); return show(p[0], p[0] === 'meal' ? p[1] : p[0] === 'log' && p[1] ? JSON.parse(p[1]) : undefined); },
    'sheet.close': () => closeSheet(), close: () => closeSheet(true),
    'day.del': async () => { const date = m.v.date; closeSheet(); const r = await engine.library.removeDay(date); await refresh(); say({ msg: 'Deleted ' + r.count + (r.count === 1 ? ' item' : ' items'), action: r.undo ? { label: 'Undo', run: async () => { await r.undo(); await refresh(); } } : null }); },
    'slot.open': async (id) => { await show('slots'); await act['a.slot'](id); },
    day: async (d) => { m.go(+d); await refresh(); }, wsel: async (o) => { m.goTo(+o); await refresh(); }, wk: async (d) => { m.goWeek(+d); await refresh(); },
    menu: () => show('menu'), open: () => { closeSheet(true); if (onOpen) onOpen(); }, setup: () => { closeSheet(true); startSetup(); },
    eat: async (id) => done(await m.act.eat(id)), skip: async (id) => done(await m.act.skip(id)), unrow: async (id) => done(await m.act.unrow(id)),
    whey: async () => done(await m.act.whey()), logall: async () => { closeSheet(); return done(await m.act.logAll()); }, wcopy: async () => done(await m.act.copyDay()), wplan: async () => done(await m.act.planDay()),
    'l.pin': async (key) => { const i = key && P.SL.keyInfo(m, D, key); if (!i || !i.f) return; const r = D.pinned && D.pinned.id === i.f.id ? await m.act.unpin() : await m.act.pin(i.f.id); await refresh(); say(r); },
    habit: async (id) => { const r = await m.act.habit(id); await refresh(); say(r); },
    'hb.add': async () => { const r = await m.act.addHabit(D.hname); D.hname = ''; await refresh(); say(r); }, 'hb.idea': async (t) => { const r = await m.act.addHabit(t); await refresh(); say(r); }, 'hb.rm': async (id) => { const r = await m.act.removeHabit(id); await refresh(); say(r); },
    buy: async () => { const p = m.v.needed.filter((x) => !x.listed); const a = await m.addToList(p.map((x) => x.pid)); await refresh(); say({ msg: `${a.length} added to your list`, action: { label: 'Undo', run: async () => { await m.removeFromList(a); await refresh(); } } }); },
    buyall: async () => { const p = m.v.lows.filter((x) => !x.listed); const a = await m.addToList(p.map((x) => x.pid)); closeSheet(); await refresh(); say({ msg: `${a.length} added to your list`, action: { label: 'Undo', run: async () => { await m.removeFromList(a); await refresh(); } } }); },
    // the meal sheet
    'm.opt': (i) => { D.meal.opt = +i; draw(); },
    'm.eat': async (i) => { const id = D.meal.id, r = m.v.rows.find((x) => x.id === id); if (!r) return; closeSheet();
      if (D.port !== 1 && !r.choice) { const items = m.itemsOfEntry(id); await m.act.editItems(id, items.map((x) => ({ foodId: x.foodId, qty: Math.round(x.qty * D.port * 100) / 100 }))); await m.load(); }
      return done(r.choice && r.status === 'planned' ? await m.act.eatChoice(id, +i || 0) : await m.act.eat(id, { picked: true })); },
    'm.port': (d) => { D.port = Math.max(0.25, Math.round((D.port + +d * (D.port < 1 ? 0.25 : 0.5)) * 100) / 100); draw(); },
    'm.qty': async (a) => { const [i, d] = a.split('|'), items = m.itemsOfEntry(D.meal.id), it = items[+i]; if (!it) return; const rows = items.map((x, j) => ({ foodId: x.foodId, qty: j === +i ? nextQ(it, d) : x.qty })); await done(await m.act.editItems(D.meal.id, rows)); },
    'm.st': async (s) => { const id = D.meal.id; if (s === 'eaten') return done(await m.act.eat(id, { picked: true })); await done(await m.act.setStatus(id, s)); await refresh(); },
    'm.tag': async (t) => { D.tags = D.tags.includes(t) ? D.tags.filter((x) => x !== t) : D.tags.concat(t); await m.act.note(D.meal.id, D.tags, D.noteText); draw(); },
    'm.swap': async () => { const r = m.v.rows.find((x) => x.id === D.meal.id); if (!r || !r.meal) return; const rc = m.recipesForMeal(r.meal)[0], n = rc ? m.nOfItems(rc.items.map((i) => ({ ...i, f: m.food(i.foodId) }))) : { calories: r.kcal };
      D.swaps = await services.swap({ S: m.S, date: m.v.date, mealId: r.mealId, options: {}, isSafe: m.isSafe, food: { name: r.name, kcal: Math.max(1, Math.round(n.calories)), proteinG: Math.round(n.protein || 0), carbG: Math.round(n.carbs || 0), fatG: Math.round(n.fat || 0) } }); draw(); },
    'm.rep': async (rid) => { const id = D.meal.id; closeSheet(); return done(await m.act.logSaved(rid, 1, { replaceId: id })); },
    'm.replace': () => show('log', { mode: 'replace', target: D.meal.id, tab: 'recent' }), 'm.addfood': () => show('log', { mode: 'add', target: D.meal.id, tab: 'recent' }),
    'm.remove': async () => { const id = D.meal.id; closeSheet(); return done(await m.act.remove(id)); }, 'm.done': closeSheet,
    // the allergen check
    // the allergy check ignores taps for its first 400 ms: a double tap on Save and log must not land on Log anyway
    'c.safe': async () => { if (freshCheck()) return; const c = D.check; m.clearPending(); if (c && c.level === 'unanswered') return show('allergies'); await show('log'); },
    'c.anyway': async () => { if (freshCheck()) return; const p = m.pending(); m.clearPending(); if (!p) return closeSheet(); const r = await p.run(); closeSheet(); return done(r); },
    // pantry, running low, plan
    'p.open': (pid) => { D.pantryOpen = D.pantryOpen === pid ? null : pid; draw(); },
    'p.amt': async (a) => { const [pid, d] = a.split('|'); await m.stockAdd(pid, +d); await refresh(); },
    'p.full': async (pid) => { const p = await m.restock(pid); await refresh(); say({ msg: p.name + ' restocked' }); },
    'p.tolist': async () => { if (!ports.grocery) return say({ msg: 'Grocery is not connected here.' }); const l = groceryLines(D.plan.plan, await ports.grocery.listed()), t = await ports.grocery.addLines(l);
      await refresh(); say({ msg: `${l.length} items added to your list`, action: { label: 'Undo', run: async () => { await ports.grocery.removeLines(t); await refresh(); } } }); },
    'p.use': async () => { const P = D.plan.plan, picks = []; P.days.forEach((d) => d.slots.forEach((s) => { if (!s.empty) picks.push({ date: d.date, mealId: s.mealId, recipeIds: [s.recipeId] }); })); const res = await engine.diary.applyPlan(picks); closeSheet(); await refresh(); say({ msg: `Plan set for ${res.count} meals`, action: res.undo ? { label: 'Undo', run: async () => { await engine.diary.revert(res.undo); await refresh(); } } : null }); },
    'r.tick': (pid) => { D.ticks[pid] = !D.ticks[pid]; draw(); }, 'r.dest': (v) => { D.dest = v; draw(); },
    'r.add': async () => { const sel = m.v.lows.filter((p) => !p.listed && D.ticks[p.pid]); closeSheet(); let msg;
      if (D.dest === 'todo') { for (const p of sel) await m.todoAdd({ title: 'Buy ' + p.name.toLowerCase(), due: today() }); msg = `${sel.length} added to To-Do`; } else { const a = await m.addToList(sel.map((p) => p.pid)); msg = `${a.length} added to your list`; }
      await refresh(); say({ msg, action: D.dest === 'todo' ? null : { label: 'Undo', run: async () => { await m.removeFromList(sel.map((p) => p.pid)); await refresh(); } } }); },
    // weekly check
    'w.check': async () => { const r = await engine.weekly.check(); D.weeklyNote = r.status === 'hold' || r.status === 'keep' ? (r.reason || 'Your target stays as it is.') : r.reason || ''; await refresh(); await show('weekly'); },
    'w.accept': async () => { const r = await engine.weekly.accept(); closeSheet(); await refresh(); say({ msg: r.accepted ? 'Target changed to ' + r.kcal + ' kcal' : 'Nothing changed' }); },
    'w.keep': async () => { await engine.weekly.keep(); closeSheet(); await refresh(); say({ msg: 'Target kept' }); },
    // settings
    's.svc': async (k, el) => { const r = await services.setFlag(k, !!(el && el.checked)); if (!r.ok) { say({ msg: r.say || 'Could not change this.' }); } D.settings = await services.settings(); draw(); },
    // allergies (settings and log banner)
    'al.tog': async (k) => { const cur = D.al.items.find((x) => x.key === k); D.al = setAllergy(D.al, k, cur ? null : 'allergy'); await saveAl(); }, 'al.str': async (a) => { const [k, v] = a.split('|'); D.al = setAllergy(D.al, k, v); await saveAl(); },
    'al.share': async (v) => { D.al = { ...D.al, share: v === '1' }; await saveAl(); },
    'al.none': async () => { D.al = setNone(D.al, !D.al.none); await saveAl(); }, 'al.done': async () => { closeSheet(); await refresh(); },
    'su.why': (k) => { const c = P.W.why(k, {}); if (c) { closeSheet(); show('services'); } },
    // the "…" first row: Diet settings, the one page (Settings v2)
    settings: () => { closeSheet(); location.hash = '#settings?p=' + encodeURIComponent('app:diet'); },
    // insights
    'train.use': async () => { const x = await autos.accept('AUT-040'); await trainSet(x && x.result); await refresh(); say({ msg: (x && x.label) || 'Done', action: { label: 'Undo', run: async () => { await autos.undo('AUT-040'); if (kv) await kv.set('diet.trainday.' + m.v.date, null); await refresh(); } } }); },
    'train.no': async () => { autos.dismiss('AUT-040'); if (kv) await kv.set('diet.trainday.' + m.v.date, { no: true }); await refresh(); },
    'ins.why': (id) => { D.open.has(id) ? D.open.delete(id) : D.open.add(id); draw(); },
    'ins.do': (a) => { const [id] = a.split('|'); if (id === 'water.add') return act['ins.water'](); if (id === 'diet.planMeals') return show('plan'); if (id === 'diet.logMeal' || id === 'diet.addProteinSnack') return show('log'); if (id === 'diet.openMeals') return show('day'); },
    'ins.water': async () => { if (!ports.water) return; try { const r = await ports.water.add(250, { src: 'diet' }); say({ msg: 'Added 250 ml of water' + (r && r.total ? ' · ' + Math.round(r.total) + ' ml today' : '') }); } catch { say({ msg: 'Could not add water. Try again in the Water app.' }); } },
    'l.new': (mode) => { LG.A['l.new'](mode); if ((mode === 'photo' || mode === 'label') && D.svc && D.svc.photo) { const f = handle && handle.el.querySelector('[data-file]'); if (f) f.click(); } },
    'plan.budget': () => {},
  };
  async function saveAl() { await m.setAllergies(D.al); draw(); }
  let settingUp = false;
  const startSetup = async () => { if (setupH || settingUp) return; settingUp = true; closeSheet(); const { openSetup } = await import('./setup.js'); settingUp = false; setupH = openSetup({ engine, today, prefill, foods: () => m.S.foods.map((f) => f.name), onDone: async () => { setupH = null; await refresh(); } }); const rm = setupH.root.remove.bind(setupH.root); setupH.root.remove = () => { rm(); setupH = null; }; };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="d."]'); if (!t || setupH || t.closest('[data-own="shell"]')) return; if (t.type === 'checkbox' && t.closest('.sheet')) { /* the switch itself is handled below */ }
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1); let f = act[k]; if (!f && !P) { e.stopPropagation(); parts().then(() => { const g = act[k]; if (g) Promise.resolve(g(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }); }); return; } if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A' || (t.type === 'checkbox' && !['s.svc', 'l.psave', 'x.keto'].includes(k))) e.preventDefault();
    if (t.getAttribute('aria-disabled') === 'true' || t.disabled) return;
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  // a row that is a div with role=button also opens on Enter and Space
  document.addEventListener('keydown', (e) => { const t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('div.row[data-act^="d."]')) { e.preventDefault(); t.click(); } });
  function onInput(e) { const t = e.target; if (t.matches('[data-mo]')) MOA.input(t); else if (t.matches('[data-fdc]')) { if (kv) kv.set('diet.fdcKey', t.value.trim().slice(0, 80)); } else if (t.matches('[data-ap="rq"],[data-ap="fq"]')) AP.input(t); else if (t.matches('[data-ap^="yl."]')) AP.yieldInput(t); else if (t.matches('[data-lq]')) LG.input.lq(t); else if (t.matches('[data-code]')) LG.input.code(t); else if (t.matches('[data-own]')) LG.input.own(t); else if (t.matches('[data-aiq]')) LG.input.aiq(t); else if (t.matches('[data-voice]')) LG.input.voice(t); else if (t.matches('[data-hname]')) D.hname = t.value; else if (t.matches('[data-pname]')) LG.input.pname(t); else if (t.matches('[data-note]')) { LG.input.note(t); clearTimeout(onInput.t); onInput.t = setTimeout(() => m.act.note(D.meal.id, D.tags, D.noteText), 400); } else if (t.matches('[data-pbudget]')) { const R = D.range, val = +t.value; D.budget = val >= R.max ? null : val; const out = handle.el.querySelector('[data-out="bud"]'); if (out) out.textContent = D.budget == null ? 'No limit' : '$' + D.budget; clearTimeout(onInput.p); onInput.p = setTimeout(async () => { await planPrep({ keep: true, budget: D.budget }); draw(); }, 200); } }
  // Enter in a field runs its lookup (no extra tap); photo and label open the camera or file chooser straight away
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key !== 'Enter' || !handle || !t.matches || !handle.el.contains(t)) return;
    const a = t.matches('[data-code]') ? 'l.lookup' : t.matches('[data-aiq]') ? 'l.dish' : t.matches('[data-voice]') ? 'l.say' : null; if (a) { e.preventDefault(); act[a](''); } });
  function onChange(e) { const t = e.target; if (t.matches('[data-ap-file]')) AP.file(t); else if (t.matches('[data-hdate]')) AP.date(t.value); else if (t.matches('[data-file]')) LG.file(t); else if (t.matches('[data-act="d.s.svc|photo"],[data-act^="d.s.svc"]')) { /* routed by the click handler */ } }
  function onSubmit(e) { const f = e.target; if (f.matches('[data-form="num"]')) { e.preventDefault(); LG.submitNum(f); } else if (f.matches('[data-form="own"]')) { e.preventDefault(); LG.A['l.osave'](1); } }
  // the numbers form submits on Enter too
  document.addEventListener('submit', (e) => { if (LG && e.target.matches && e.target.matches('[data-form="num"]') && handle && handle.el.contains(e.target)) { e.preventDefault(); LG.submitNum(e.target); } else if (LG && e.target.matches && e.target.matches('[data-form="own"]') && handle && handle.el.contains(e.target)) { e.preventDefault(); LG.A['l.osave'](1); } }, true);

  // the shell router calls this for every route: #diet-recipes and the other app pages open as pages; any other route closes an open page
  async function route(r) {
    const door = typeof window !== 'undefined' && window.innerWidth > 700 && r && r.name === 'diet' && !!document.querySelector('.shell[data-app="diet"]');
    const v = door ? 'dayp' : viewOf(r && r.name), hash = typeof location !== 'undefined' ? location.hash : ''; routing = true;
    if (v === 'recipes' && hash.includes(recipeImport.PASTE_MARK)) { const got = recipeImport.unpackPaste(hash); try { history.replaceState(null, '', location.pathname + location.search + '#diet-recipes'); if (got) { await ensure(); D.imp = { text: got.text, name: got.name, servings: got.servings }; forcePage = true; await show('importer'); await act['x.iread'](); } } finally { routing = false; forcePage = false; } return; }
    if (v === 'recipes' && hash.includes(recipeImport.LINK_MARK)) { try { history.replaceState(null, '', location.pathname + location.search + '#diet-recipes'); await ensure(); D.imp = { text: hash }; forcePage = true; await show('importer'); await act['x.iread'](); } finally { routing = false; forcePage = false; } return; }
    try { if (v) { if (handle && handle.isPage && name === v) return; forcePage = true; await ensure(); await show(v); forcePage = false; } else if (handle && handle.isPage) { leaving = true; closeSheet(true); leaving = false; } } finally { routing = false; forcePage = false; }
  }
  // once the widget is drawn and the phone is idle, load the sheets so the first tap does not pay for them
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => parts().catch(() => {}), { timeout: 5000 });
  async function maybeSetup() { const mode = await engine.setup.mode(); if (!mode && !(await engine.targets())) startSetup(); }
  return { refresh, show, route, open: show, startSetup, maybeSetup, acts: Object.keys(act), autos, get D() { return D; } };
}
