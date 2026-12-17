// The Diet widget on Today: registers S / M / L / Wide / Tall into the widget registry, opens the sheets (core/ui/sheet) and routes every control (data-act="d.<name>|<arg>").
// Controls are the mockup's (design/widgets/diet.html), one for one. Setup is setup.js, outside services are services.js, rules are the engine's.
import { openSheet } from '../../core/ui/sheet.js';
import { toast, dismissToast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { addDays } from '../../engines/time/civil.js';
import { planWeek, sliderRange, groceryLines, setAllergy, setNone, createAutomations, MODES } from '../../engines/diet/index.js';
import { widgetBody, headTools } from './widget-views.js';
import * as SD from './sheets-day.js';
import * as SL from './sheets-log.js';
import * as SP from './sheets-plan.js';
import { allergySheet, why } from './why.js';
import { insightsSheet, insightData, buildCards, needsOf } from './insights.js';
import { logActions } from './actions-log.js';
import { openSetup } from './setup.js';
import { REF, TAGS } from './ref.js';
import { esc } from './html.js';
import { keyInfo } from './sheets-log.js';
import * as SA from './sheets-app.js';
import { appActions } from './actions-app.js';

const SHEETS = { day: SD.day, meal: SD.meal, week: SD.week, habits: SD.habits, menu: SD.menu, log: SL.log, check: SL.check, pantry: SP.pantry, low: SP.low, plan: SP.plan, weekly: SP.weekly, settings: SP.settings, insights: insightsSheet,
  allergies: (m, D) => allergySheet(D.al),
  library: SA.library, recipes: SA.recipes, recipe: SA.recipe, foods: SA.foods, food: SA.food, slots: SA.slots, history: SA.history, progress: SA.progress, goals: SA.goals, cook: SA.cook, programme: SA.programme, backup: SA.backup };
const DETENT = { recipes: 'large', foods: 'large', history: 'large', cook: 'large', day: 'large', log: 'large', plan: 'large', insights: 'large', week: 'large', allergies: 'large' };
const uniq = (a) => [...new Set(a)];

// deps: {model, registry, engine, today, look?, services, kv, onOpen?: () => void, prefill?: {heightCm, weightKg}, ports?: {grocery, schedule, ai}}
export function installDiet({ model: m, registry, engine, today, look = () => document.documentElement.dataset.look || 'precision', services, kv, onOpen, prefill, ports = {} }) {
  let handle = null, name = null, D = { log: { tab: 'recent', mode: 'log', slot: 'Extra' }, plate: [], port: 1, tags: [], noteText: '', app: {} }, loading = null, setupH = null;
  const autos = createAutomations({ kv, today, ports: { grocery: ports.grocery, schedule: ports.schedule, ai: ports.ai } });
  const ensure = () => (m.v ? Promise.resolve() : (loading = loading || reload()));
  async function decorate() {
    const v = m.v; v.ref = REF; const w = await m.pinned(); v.hasWhey = !!w; v.pinName = w ? w.name : ''; v.wheyP = w ? Math.round(w.protein * (w.defaultQty || w.basis) / w.basis) : 0;
    const pace = v.hasTargets ? await engine.pace.today().catch(() => null) : null; v.fasterLine = pace && pace.card ? pace.card.text || pace.card.line || '' : '';
    v.trainProposal = ''; if (v.isToday && v.hasTargets && !v.trainNote && !v.trainOff) { const en = await engine.energy.forDate(v.date).catch(() => null);
      if (en && en.workouts > 0) { const a = await autos.run('AUT-040', { targets: v.targets, trainingDay: true, goal: v.targets.goal }).catch(() => null); if (a && a.applied) await trainSet(a.result); else if (a && a.proposal) v.trainProposal = a.proposal.label; } }
    v.openProposal = v.hasTargets ? await engine.weekly.open().catch(() => null) : null;
  }
  async function trainSet(r) { if (kv && r) { await kv.set('diet.trainday.' + m.v.date, { protein: r.protein, kcal: r.kcal, note: r.note }); m.v.trainNote = r.note; m.v.goals = { ...m.v.goals, protein: r.protein, calories: r.kcal }; } }
  async function reload() { await m.load(); await decorate(); }
  registry.register({ type: 'diet', app: 'diet', title: 'Diet', icon: 'apple', async load(size) { await ensure(); return { body: widgetBody(m.v, size, look()), tools: headTools(m.v, size) }; } });

  // ---------- drawing ----------
  async function refresh() {
    await reload();
    for (const el of document.querySelectorAll('.widget[data-type="diet"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body) continue;
      body.innerHTML = widgetBody(m.v, size, look());
      const t = headTools(m.v, size), row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools');
      if (t && row) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
    }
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
    if (n === 'day') D.energy = await engine.energy.forDate(m.v.date);
    if (n === 'meal') { D.swaps = null; D.meal = typeof arg === 'string' ? { id: arg } : arg || D.meal; D.port = 1; const p = parseNote(D.meal.id); D.tags = p.tags; D.noteText = p.free; D.saved = await engine.diary.saved(); D.savedChips = D.saved.slice(0, 4); }
    if (n === 'log') { D.saved = await engine.diary.saved(); D.recent = await engine.diary.recents(8); D.planMissing = planMissing(); if (arg) D.log = { tab: 'recent', mode: 'log', slot: 'Extra', ...arg }; else if (name !== 'log') D.log = { tab: 'recent', mode: 'log', slot: 'Extra' }; }
    if (n === 'pantry') D.pantryOpen = null;
    if (n === 'low') D.ticks = null;
    if (n === 'check') D.check = arg || D.check;
    if (n === 'plan') await planPrep(arg);
    if (n === 'weekly') { D.proposal = await engine.weekly.open(); }
    if (n === 'settings') { D.settings = await services.settings(); D.autos = await autos.list(); }
    if (n === 'allergies') D.al = JSON.parse(JSON.stringify(m.allergies));
    if (n === 'insights') { const data = await insightData(engine, today(), m.v); D.cards = buildCards(data, today()); D.needs = needsOf(data, today()); D.open = D.open || new Set(); }
    await AP.prep(n); D.pinned = await m.pinned();
    D.svc = { photo: await services.flag('photo'), voice: await services.flag('voice'), plan: await services.flag('plan'), search: await services.flag('search'), barcode: await services.flag('barcode') };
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
  const decorateBody = (c) => (c.allergyBanner ? `<button type="button" class="su-al su-al--amber su-bannerbtn" data-act="d.sheet|allergies"><span><b>Allergies are not set.</b> Tap to answer, so we can check your food.</span></button>` + c.b : c.b);
  async function show(n, arg) {
    await prep(n, arg); name = n; const c = SHEETS[n](m, D), b = decorateBody(c);
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; return;
    }
    dismissToast();                                    // a toast from the last action must not sit over the new sheet's buttons
    handle = openSheet({ title: c.t, body: b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { handle = null; name = null; } } });
    const me = handle; handle.el.dataset.app = 'diet'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('input', onInput); handle.el.addEventListener('change', onChange); handle.el.addEventListener('submit', onSubmit);
  }
  async function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return;
    if (name === 'meal' && !m.v.rows.some((r) => r.id === D.meal.id)) { closeSheet(); return; }
    if (name === 'day') D.energy = await engine.energy.forDate(m.v.date);
    if (name === 'log') { D.saved = await engine.diary.saved(); D.recent = await engine.diary.recents(8); D.planMissing = planMissing(); }
    draw();
  }
  function draw() {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement), q = inSheet && document.activeElement.matches('[data-lq]');
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = decorateBody(c); body.scrollTop = y; let f = handle.el.querySelector('.sheet-foot');
    if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
    if (q) { const el = body.querySelector('[data-lq]'); if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); } }
    else if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  const region = () => { const r = handle && handle.el.querySelector('[data-lregion]'); if (r && name === 'log') r.innerHTML = SL.logList(m, D); else draw(); };
  let closedAt = -1e9;
  const closeSheet = () => { if (!handle) return; closedAt = performance.now(); const h = handle; handle = null; name = null; h.close(true); };
  const ctx = { m, D, services, engine, done: (r) => done(r), reload: () => refresh(), redraw: () => draw(), region, close: closeSheet, say };
  const LG = logActions(ctx);
  const AP = appActions({ m, D, engine, services, kv, ports, today, show: (n, a) => show(n, a), reload: () => reload(), redraw: () => draw(), say, root: () => (handle && handle.body) || null, name: () => name, render: () => SHEETS[name](m, D).b });

  // ---------- actions ----------
  const nextQ = (it, d) => SL.stepFood(it.f, it.qty, +d);
  const act = {
    sheet: (a) => { const p = a.split('|'); return show(p[0], p[0] === 'meal' ? p[1] : p[0] === 'log' && p[1] ? JSON.parse(p[1]) : undefined); },
    'sheet.close': closeSheet, close: closeSheet,
    day: async (d) => { m.go(+d); await refresh(); }, wsel: async (o) => { m.goTo(+o); await refresh(); }, wk: async (d) => { m.goWeek(+d); await refresh(); },
    menu: () => show('menu'), open: () => { closeSheet(); if (onOpen) onOpen(); }, setup: () => { closeSheet(); startSetup(); },
    eat: async (id) => done(await m.act.eat(id)), skip: async (id) => done(await m.act.skip(id)), unrow: async (id) => done(await m.act.unrow(id)),
    whey: async () => done(await m.act.whey()), logall: async () => { closeSheet(); return done(await m.act.logAll()); }, wcopy: async () => done(await m.act.copyDay()), wplan: async () => done(await m.act.planDay()),
    'l.pin': async (key) => { const i = key && keyInfo(m, D, key); if (!i || !i.f) return; const r = D.pinned && D.pinned.id === i.f.id ? await m.act.unpin() : await m.act.pin(i.f.id); await refresh(); say(r); },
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
    'c.safe': async () => { const c = D.check; m.clearPending(); if (c && c.level === 'unanswered') return show('allergies'); await show('log'); },
    'c.anyway': async () => { const p = m.pending(); m.clearPending(); if (!p) return closeSheet(); const r = await p.run(); closeSheet(); return done(r); },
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
    's.auto': async (a) => { const [id, md] = a.split('|'); if (MODES.includes(md)) await autos.setMode(id, md); D.autos = await autos.list(); draw(); },
    // allergies (settings and log banner)
    'al.tog': async (k) => { const cur = D.al.items.find((x) => x.key === k); D.al = setAllergy(D.al, k, cur ? null : 'allergy'); await saveAl(); }, 'al.str': async (a) => { const [k, v] = a.split('|'); D.al = setAllergy(D.al, k, v); await saveAl(); },
    'al.none': async () => { D.al = setNone(D.al, !D.al.none); await saveAl(); }, 'al.done': async () => { closeSheet(); await refresh(); },
    'su.why': (k) => { const c = why(k, {}); if (c) { closeSheet(); show('settings'); } },
    // insights
    'train.use': async () => { const x = await autos.accept('AUT-040'); await trainSet(x && x.result); await refresh(); say({ msg: (x && x.label) || 'Done', action: { label: 'Undo', run: async () => { await autos.undo('AUT-040'); if (kv) await kv.set('diet.trainday.' + m.v.date, null); await refresh(); } } }); },
    'train.no': async () => { autos.dismiss('AUT-040'); if (kv) await kv.set('diet.trainday.' + m.v.date, { no: true }); await refresh(); },
    'ins.why': (id) => { D.open.has(id) ? D.open.delete(id) : D.open.add(id); draw(); },
    'ins.do': (a) => { const [id] = a.split('|'); if (id === 'diet.planMeals') return show('plan'); if (id === 'diet.logMeal' || id === 'diet.addProteinSnack') return show('log'); if (id === 'diet.openMeals') return show('day'); },
    ...LG.A, ...AP.A,
    'l.new': (mode) => { LG.A['l.new'](mode); if ((mode === 'photo' || mode === 'label') && D.svc && D.svc.photo) { const f = handle && handle.el.querySelector('[data-file]'); if (f) f.click(); } },
    'plan.budget': () => {},
  };
  async function saveAl() { await m.setAllergies(D.al); draw(); }
  const startSetup = () => { if (setupH) return; closeSheet(); setupH = openSetup({ engine, today, prefill, foods: () => m.S.foods.map((f) => f.name), onDone: async () => { setupH = null; await refresh(); } }); const rm = setupH.root.remove.bind(setupH.root); setupH.root.remove = () => { rm(); setupH = null; }; };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="d."]'); if (!t || setupH) return; if (t.type === 'checkbox' && t.closest('.sheet')) { /* the switch itself is handled below */ }
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1); const f = act[k]; if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A' || (t.type === 'checkbox' && k !== 's.svc' && k !== 'l.psave')) e.preventDefault();
    if (t.getAttribute('aria-disabled') === 'true' || t.disabled) return;
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); });
  }, true);
  // a row that is a div with role=button also opens on Enter and Space
  document.addEventListener('keydown', (e) => { const t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('div.row[data-act^="d."]')) { e.preventDefault(); t.click(); } });
  function onInput(e) { const t = e.target; if (t.matches('[data-ap="rq"],[data-ap="fq"]')) AP.input(t); else if (t.matches('[data-lq]')) LG.input.lq(t); else if (t.matches('[data-code]')) LG.input.code(t); else if (t.matches('[data-aiq]')) LG.input.aiq(t); else if (t.matches('[data-voice]')) LG.input.voice(t); else if (t.matches('[data-hname]')) D.hname = t.value; else if (t.matches('[data-pname]')) LG.input.pname(t); else if (t.matches('[data-note]')) { LG.input.note(t); clearTimeout(onInput.t); onInput.t = setTimeout(() => m.act.note(D.meal.id, D.tags, D.noteText), 400); } else if (t.matches('[data-pbudget]')) { const R = D.range, val = +t.value; D.budget = val >= R.max ? null : val; const out = handle.el.querySelector('[data-out="bud"]'); if (out) out.textContent = D.budget == null ? 'No limit' : '$' + D.budget; clearTimeout(onInput.p); onInput.p = setTimeout(async () => { await planPrep({ keep: true, budget: D.budget }); draw(); }, 200); } }
  // Enter in a field runs its lookup (no extra tap); photo and label open the camera or file chooser straight away
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key !== 'Enter' || !handle || !t.matches || !handle.el.contains(t)) return;
    const a = t.matches('[data-code]') ? 'l.lookup' : t.matches('[data-aiq]') ? 'l.dish' : t.matches('[data-voice]') ? 'l.say' : null; if (a) { e.preventDefault(); act[a](''); } });
  function onChange(e) { const t = e.target; if (t.matches('[data-ap-file]')) AP.file(t); else if (t.matches('[data-file]')) LG.file(t); else if (t.matches('[data-act="d.s.svc|photo"],[data-act^="d.s.svc"]')) { /* routed by the click handler */ } }
  function onSubmit(e) { const f = e.target; if (f.matches('[data-form="num"]')) { e.preventDefault(); LG.submitNum(f); } }
  // the numbers form submits on Enter too
  document.addEventListener('submit', (e) => { if (e.target.matches && e.target.matches('[data-form="num"]') && handle && handle.el.contains(e.target)) { e.preventDefault(); LG.submitNum(e.target); } }, true);

  async function maybeSetup() { const mode = await engine.setup.mode(); if (!mode && !(await engine.targets())) startSetup(); }
  return { refresh, show, open: show, startSetup, maybeSetup, acts: Object.keys(act), autos, get D() { return D; } };
}
