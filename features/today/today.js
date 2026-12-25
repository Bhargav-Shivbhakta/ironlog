// The Today screen: state (saved layout per size class, edit mode, page), rendering and every edit action.
// createToday(deps) -> {view(), after(), act(name, arg, el), ...}. The shell (features/app.js) draws it and routes clicks here.
// deps: {store, registry, owned, time, identity, notify(msg, {undo}), render(), openers}  (all injected, so tests can fake them)
import * as M from './layout-model.js';
import { cleanLayout } from './store.js';
import { boardHTML, panelHTML, panelTypes, drawnSize, STARTER } from './board.js';
import { paginate } from './paginate.js';
import { bindSwipe } from './swipe.js';
import { bindEdit } from './edit-drag.js';
import { fillBodies } from './frames.js';
import { bandOf, skyHTML, skyKeyOf, stackList, tools as topTools } from './units.js';
import { timeBand } from './catalog.js';
import { yieldToMain, yieldFrame } from '../../core/ui/yield.js';
import { sizeClass, gridColumns } from '../../core/ui/size.js';
import { estimateGridWidth } from './grid-cols.js';
import { sizesFor } from '../../core/widgets/layout.js';
import { settingsSheet, gallerySheet, presetsSheet, bannerSheet } from './sheets.js';
import * as weather from './weather.js';
import { getHub } from '../hub-ref.js';

export function createToday(deps) {
  const { store, registry, owned, time, identity, notify, render } = deps;
  const S = { key: 'compact', layout: [], xpages: 0, page: 0, edit: false, pages: true, panel: true, stack: 0, stackCache: {}, map: [], auto: 0, added: [], count: 1, loaded: false, cards: [] };
  let cards = null, cardsP = null;
  // the day's cards load after the first screen; a change in what they show redraws once
  const ensureCards = () => cardsP || (cardsP = import('./day-cards.js').then((m) => (cards = m.createCards({ hub: getHub, owned, partner: () => identity.partner(), viewing: deps.viewing, clock: () => clock(), redraw: () => refreshCards(true), open: (app) => deps.open?.(app) }))));
  const dedupe = (root) => { if (S.cards.length && !S.edit) ensureCards().then(() => import('./day-cards.js')).then((m) => m.dedupeScreen(root)).catch(() => {}); };
  async function refreshCards(now) {
    try {
      const c = await ensureCards(), next = now ? c.html() : await c.refresh();
      if (next.join('') !== S.cards.join('')) { S.cards = next; if (!(await patchCards())) render(); }
    } catch { /* the cards keep what they showed */ }
  }
  // A laptop board whose cards sit under the widgets (no side panel): new cards go into their row in place. A whole new board laid the widget grid out
  // again and filled every widget a second time (LAUNCH A10: the long tasks of a laptop open). Anything else that the cards change (the side panel, the
  // grid's width, the header's tools) draws the board again as before.
  async function patchCards() {
    const root = typeof document !== 'undefined' && document.getElementById('app-root'), prev = S.drawn;
    if (!root || !prev || prev.paged || prev.edit || prev.week || prev.panelOn || isPaged() || S.edit || S.view === 'week') return false;
    const c = ctx(); if (c.panelOn !== prev.panelOn || c.cols !== prev.cols || c.lap !== prev.lap) return false;
    const box = root.querySelector('.board .day-cards'); if (!box) return false;
    if (c.big !== prev.big) {        // the side panel's button comes or goes: the banner's tools and the top bar's, drawn as a new board would draw them
      const { toolbarHTML } = await import('../chrome-tools.js'), bar = document.querySelector('.topbar .toolbar');
      if (bar) bar.outerHTML = toolbarHTML({ edit: false, paged: false, big: c.big, panelOn: c.panelOn, canUndo: hist.canUndo(), canRedo: hist.canRedo() });
      root.querySelectorAll('.board .top-tools').forEach((el) => { el.outerHTML = topTools({ big: c.big, panelOn: c.panelOn }); });
    }
    S.drawn = c; box.innerHTML = S.cards.join('');
    const t = root.querySelector('.td-ah [data-act="panel.toggle"]'); if (t) t.setAttribute('aria-label', `Show side panel${S.cards.length ? `, ${S.cards.length} cards` : ''}`);
    if (S.cards.length) { watchDupes(root); dedupe(root); }
    return true;
  }
  // the widgets redraw themselves (a tick, a new task): the day's cards are thinned again
  let dupes = null, dupeWait = 0;
  const watchDupes = (root) => {
    dupes?.disconnect();
    dupes = new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1))) { clearTimeout(dupeWait); dupeWait = setTimeout(() => dedupe(root), 80); } });
    dupes.observe(root, { childList: true, subtree: true });
  };
  // a laptop: a block of "Your day" opens in the side panel (detail.js), not in a sheet
  let through = false, pressRoot = null;      // on window: the Schedule widget listens on document in the capture phase
  const blockPress = (e) => {
    const b = !through && !S.edit && window.innerWidth >= 701 && e.target.closest?.('.board .widget[data-type="schedule"] [data-act^="s.b.open|"]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); const root = pressRoot;
    import('./detail.js').then((m) => m.openDetail(b.dataset.act.slice(9), { hub: getHub, root, render, open: (app) => deps.open?.(app),
      openSheet: (ref) => { const el = root.querySelector(`[data-act="s.b.open|${CSS.escape(ref)}"]`); if (!el) return deps.open?.('schedule'); through = true; el.click(); through = false; } })).catch(() => notify('That did not open. Try again.'));
  };
  const dayAct = (name) => (arg, el) => ensureCards().then((c) => c.act(name, arg, el)).catch((e) => notify(e?.message || 'That did not work. Try again.'));
  const hist = M.createHistory(50);
  let swipe = null, unbindEdit = null, sheet = null, saving = Promise.resolve(), redo = false, fillGen = 0;
  const defer = !deps.waitBodies;      // the app draws the frames and returns; bodies arrive one task each (frames.js). Tests pass waitBodies to wait for them.
  // an idle period with at least 12 ms left (after 1 s of a busy page, the next one whatever is left)
  const quiet = () => new Promise((ok) => {
    const ask = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback((d) => (d.didTimeout || d.timeRemaining() >= 12 ? ok() : ask()), { timeout: 1000 }) : setTimeout(ok, 50));
    ask();
  });
  // the Smart Stack's visible widget: shown from the last body if there is one, then refreshed
  // widgets outside the screen: one IntersectionObserver; each fills (alone, in its own task) when it is within a screen of the viewport
  let io = null;
  function watchRest(root, rest, opts, gen) {
    if (io) io.disconnect(); io = null; if (!rest.length) return;
    const byId = new Map(rest.map((it) => [it.id, it]));
    const done = new Set(), go = (it) => { if (done.has(it.id)) return Promise.resolve(); done.add(it.id); io && io.unobserve(root.querySelector(`.widget[data-id="${CSS.escape(it.id)}"]`) || document.body); return fillBodies(root, [it], opts); };      // (watchDupes thins the day's cards in a task of its own)
    if (typeof IntersectionObserver !== 'function') { rest.forEach(go); return; }
    io = new IntersectionObserver((es) => { for (const e of es) { if (!e.isIntersecting) continue; const it = byId.get(e.target.dataset.id); io && io.unobserve(e.target); if (it && gen === fillGen) go(it); } }, { root: null, rootMargin: '100% 60% 100% 60%' });
    for (const it of rest) { const el = root.querySelector(`.widget[data-id="${CSS.escape(it.id)}"]`); if (el) io.observe(el); }
    // then every other one fills while the phone is idle, one at a time, nearest page first: nothing stays on "loading" because nobody scrolled to it
    // (the observer above cannot see into the page scrollers, and the day's cards can put every widget below the first screens)
    const pageOf = (it) => { const pg = root.querySelector(`.widget[data-id="${CSS.escape(it.id)}"]`)?.closest('.tpage'); return pg ? +pg.dataset.pg : 0; };
    const order = rest.map((it) => [Math.abs(pageOf(it) - S.page), it]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    // one widget per idle period with time left in it, then a frame: each fill is its own short task and a tap or a scroll goes first
    (async () => {
      for (const it of order) {
        await quiet(); if (gen !== fillGen) return;
        await Promise.race([go(it), new Promise((r) => setTimeout(r, 1500))]);      // one slow app never holds the others back
        await Promise.race([yieldFrame(), new Promise((r) => setTimeout(r, 120))]);
      }
    })().catch(() => {});
  }
  async function fillStack(root, c, current) {
    const list = stackList(c.band, new Set(S.layout.map((w) => w.type))), type = list[((c.stackIdx % list.length) + list.length) % list.length];
    if (!type) return;
    try {
      const r = await registry.load(type, 'M'), body = typeof r === 'string' ? r : r.body; S.stackCache[type] = body; await yieldToMain(); if (!current()) return;
      const el = root.querySelector(`.widget[data-id="stack-${type}"]`); if (!el) return;
      el.querySelector('.widget-body').innerHTML = body; el.dataset.state = 'ready'; el.removeAttribute('aria-busy');
    } catch { /* the stack keeps its loading look; the widget's own screen shows the error */ }
  }
  const snap = () => ({ layout: S.layout, xpages: S.xpages });
  const cls = () => sizeClass(window.innerWidth);
  const isPaged = () => S.pages && (cls() === 'compact' || cls() === 'medium');
  const phoneBar = () => S.edit && isPaged() && cls() === 'compact';
  const find = (id) => S.layout.find((w) => w.id === id);
  const save = () => { saving = store.save(S.key, snap()); return saving; };

  async function load() {
    S.key = M.layoutKey(cls());
    const [l, pages, panel, tw] = await Promise.all([store.load(S.key), store.pref('pages', true), store.pref('panel', false), store.pref('view', 'day')]);
    Object.assign(S, { layout: l.layout, xpages: l.xpages, pages, panel, view: tw === 'week' ? 'week' : 'day', loaded: true, page: 0 }); hist.clear();
    if (!l.saved) adoptLayout(S.key).catch(() => {});
  }
  // the old Hub's widgets, copied by the migration (src/migration/convert-today.js), become this device's first layout
  async function adoptLayout(key) {
    const h = await getHub(), r = await h.store.get({ kind: 'layouts', id: 'today' }), list = r && !r.deleted && cleanLayout(r.layout);
    if (list && list.length && S.key === key && !(await store.load(key)).saved) { S.layout = list; await save(); render(); }
  }
  // a layout change: one undo step, saved on the device, redrawn
  function commit(layout, { xpages = S.xpages, msg = '', page } = {}) {
    hist.push(snap()); S.layout = layout; S.xpages = xpages; if (page != null) S.page = page; save();
    if (msg) notify(msg, { undo: true }); render();
  }
  const restore = (s) => { if (!s) return; S.layout = s.layout; S.xpages = s.xpages; save(); render(); };

  const api = {
    registry, item: find, layout: () => S.layout, paged: isPaged, band: () => timeBand(clock().hour), pageMap: () => S.map.slice(0, Math.max(S.map.length, 1)),
    sizes: () => sizesFor(S.cols || 4),
    notify,
    resize: (id, size) => commit(M.resize(S.layout, id, size)),
    move: (id, d) => commit(M.move(S.layout, id, d)),
    remove(id) { const w = find(id); commit(M.remove(S.layout, id), { msg: 'Widget removed' }); return w; },
    add(type, size) { const r = M.add(S.layout, type, size); commit(r.layout, { msg: `${registry.get(type)?.title || type} widget added`, page: 0 }); },
    setting: (id, label, v) => commit(M.setSettings(S.layout, id, { [label]: v })),
    preset(id) { commit(M.applyPreset(S.layout, id), { xpages: 0, page: 0 }); setTimeout(() => notify(`${M.PRESETS.find((p) => p.id === id).name}${S.count ? ` · ${S.count} pages` : ''}`), 80); },
    toPage(id, n) {
      const r = M.moveToPage(S.layout, id, n, S.map); if (r.pos < 0) return;
      let xp = S.xpages; if ((n >= S.auto || S.added.includes(n)) && xp) xp--;
      commit(r.layout, { xpages: xp, page: n }); notify(`Moved to page ${n + 1}`);
    },
    pagesPref: () => S.pages, setPages(on) { S.pages = on; store.setPref('pages', on); S.page = 0; render(); },
  };
  const clock = () => { const t = time.toZone(time.now()); return { hour: t.hour, minutes: t.hour * 60 + t.minute, date: t.date, weekday: t.weekday }; };

  const acts = {
    ...Object.fromEntries(['confirm', 'drop', 'done', 'today', 'move', 'tomorrow', 'close', 'skip', 'onboard', 'focus', 'menu', 'plan'].map((n) => ['day.' + n, dayAct(n)])),
    // Day / Week (week-view.js): kept on the device; Edit always shows the Day board
    'today.view'(v) { const w = v === 'week' ? 'week' : 'day'; if (w === S.view) return; S.view = w; store.setPref('view', w); S.page = 0; render(); },
    'lay.edit'() { S.edit = true; render(); },
    'lay.done'() { S.edit = false; sheet?.close(true); render(); },
    'lay.undo'() { restore(hist.undo(snap())); }, 'lay.redo'() { restore(hist.redo(snap())); },
    'lay.rm'(id) { api.remove(id); },
    'lay.set'(id) { sheet = settingsSheet(api, id); },
    'lay.add'() { sheet = gallerySheet(api); },
    'lay.quickadd'(type) { api.add(type, 'M'); },
    'lay.starter'() { commit([...STARTER].reverse().reduce((l, [type, size]) => M.add(l, type, size).layout, S.layout), { msg: 'Starter board added' }); },     // add() puts a widget first, so in reverse
    'lay.presets'() { sheet = presetsSheet(api); },
    'lay.addpage'() { commit(S.layout, { xpages: S.xpages + 1, page: 'new', msg: 'Page added' }); },
    'lay.rmpage'() { commit(S.layout, { xpages: Math.max(0, S.xpages - 1), page: Math.max(0, S.page - 1) }); },
    'panel.toggle'() { S.panel = !S.panel; store.setPref('panel', S.panel); render(); },
    'banner.menu'() { sheet = bannerSheet(api); },
    'stack.go'(i) { S.stack = +i; render(); },
    'person.menu'() {},        // the shell opens Switch person (features/app.js)
    'weather.open'() { sheet = weather.weatherSheet(); },
  };

  function ctx() {
    const t = clock(), me = identity.me(), p = identity.partner(), band = timeBand(t.hour);
    const big = cls() === 'large' || cls() === 'expanded';
    const cols = gridColumns(estimateGridWidth(window.innerWidth, { panelOn: big && ((S.panel && !S.edit && (panelTypes(S.layout).length + S.cards.length) > 0) || (S.edit && !isPaged())) }));
    return { look: document.documentElement.dataset.look || 'precision', name: me?.displayName || 'there', partnerName: p?.displayName || '', minutes: t.minutes, date: t.date, weekday: t.weekday,
      band, lap: !isPaged() && window.innerWidth >= 701, wx: weather.lineHTML, sun: weather.sunFor(t.date), big: (cls() === 'large' || cls() === 'expanded') && (panelTypes(S.layout).length + S.cards.length) > 0, panelOn: (cls() === 'large' || cls() === 'expanded') && S.panel && !S.edit && (panelTypes(S.layout).length + S.cards.length) > 0, edit: S.edit, paged: isPaged(), cols, layout: S.layout, registry, owned, stackIdx: S.stack, stackBodies: {}, dayCards: S.cards };
  }

  return {
    state: S, api, acts, load, phoneBar, isPaged, saved: () => saving, title: 'Today',
    async view() {
      if (!S.loaded || M.layoutKey(cls()) !== S.key) await load();
      if (S.view === 'week' && !S.edit) {          // the week on one page: drawn from the apps after the shell is in (after())
        const c = { ...ctx(), week: true, paged: false, panelOn: false }, { weekShell } = await import('./week-view.js');
        return { main: weekShell(), sky: skyHTML(skyKeyOf(bandOf(c.minutes).scene)), paged: false, panel: '', ctx: c, tools: { edit: false, paged: false, big: c.big, panelOn: false, canUndo: hist.canUndo(), canRedo: hist.canRedo(), name: c.name }, phoneEditBar: '' };
      }
      const c = ctx(); c.stackBodies = { ...S.stackCache }; S.drawn = c;            // the Smart Stack shows what it already has and fills the rest after the first paint (after())
      const big = c.big;
      return { main: boardHTML(c), sky: skyHTML(skyKeyOf(bandOf(c.minutes).scene)), paged: c.paged, panel: c.panelOn ? panelHTML(c) : '', ctx: c,
        tools: { edit: S.edit, paged: c.paged, big, panelOn: c.panelOn, canUndo: hist.canUndo(), canRedo: hist.canRedo(), name: c.name }, phoneEditBar: phoneBar() };
    },
    // after the shell is in the page: deal the pages, wire swipe and drag, load the widget bodies
    async after(root, c) {
      if (c && c.week) {
        swipe?.unbind(); unbindEdit?.(); swipe = null; unbindEdit = null; S.map = []; S.count = 1;
        const V = await import('./week-view.js'); V.cssOnce();
        const W = await V.readWeek(await getHub(), owned), box = root.querySelector('.tw'); if (!box || !box.isConnected || S.view !== 'week') return;
        box.outerHTML = V.weekHTML(W, { lap: window.innerWidth >= 701 }); root.setAttribute('data-ready', '1'); return;
      }
      if (!root.__tdWired) {          // the laptop edit screen's size menus and widget search
        root.__tdWired = true;
        root.addEventListener('change', (e) => { const s = e.target.closest?.('select[data-size-of]'); if (s) api.resize(s.dataset.sizeOf, s.value); });
        root.addEventListener('input', (e) => { if (!e.target.matches?.('[data-td-q]')) return; const q = e.target.value.trim().toLowerCase(); root.querySelectorAll('.td-gal li').forEach((li) => { li.hidden = !!q && !li.dataset.name.includes(q); }); });
      }
      if (!c.paged) { pressRoot = root; window.addEventListener('click', blockPress, true); }     // added once: the same function
      if (S.cards.length) watchDupes(root);
      weather.watch(root);             // the line is already there (same height); the reading arrives when it arrives
      swipe?.unbind(); unbindEdit?.(); swipe = null; unbindEdit = null;
      if (c.paged) {
        const box = root.querySelector('.tpages');
        const empty = () => `<div class="tp-empty"><p class="t-subhead">Empty page</p><p class="wsub">${S.edit ? 'Drag a widget to the edge of the screen, or add one.' : 'Press and hold a widget to move it here, or add one.'}</p><div class="wrow2" style="justify-content:center"><button type="button" class="btn btn--secondary btn--s" data-act="lay.add">Add a widget</button>${S.edit ? '<button type="button" class="btn btn--neutral btn--s" data-act="lay.rmpage">Remove page</button>' : ''}</div></div>`;
        const r = await paginate(box, { xpages: S.xpages, page: S.page, tabletEditBar: S.edit && !phoneBar(), emptyHTML: empty });
        if (!box.isConnected) return;                 // drawn again while the pages were being dealt
        S.map = r.map; S.auto = r.auto; S.added = r.added || []; S.count = r.count; S.page = r.current;
        swipe = bindSwipe(root, { onPage: (i) => { S.page = i; }, isEdit: () => S.edit }); swipe.sync();
      } else { S.map = []; S.count = 1; }
      await yieldToMain();                        // pages are dealt; wiring and bodies are the next task
      unbindEdit = bindEdit(root, { isEdit: () => S.edit, enter: () => { acts['lay.edit'](); notify('Edit mode: drag, resize or remove'); }, paged: isPaged,
        drop: (id, to) => commit(M.moveOnto(S.layout, id, to)), dropOnPage: (id, n) => api.toPage(id, n), turnPage: (d) => swipe?.go(S.page + d, true), stackStep: (d) => { S.stack = (S.stack + d + 3) % 3; render(); }, pageOf: (id) => S.map.findIndex((p) => p.includes(id)) });
      const frame = () => Promise.race([yieldFrame(), new Promise((r) => setTimeout(r, 120))]);   // a hidden tab has no frames, so the timer ends the wait
      if (!c.paged) {                                // laptop: the top is laid out in one frame, the widget grid and the rest in the next (a first layout is one long task otherwise)
        for (const part of ['.board-top', '.wgrid-wrap', '.board-rest']) { await frame(); if (!root.isConnected) return; root.querySelectorAll('.board ' + part + '.stage').forEach((el) => el.classList.remove('stage')); }   // one part a frame
      }
      await frame();   // let the browser lay the board out in its own frame: reading the width below then costs nothing (a hidden tab has no frames, so the timer ends the wait)
      if (!root.isConnected) return;
      const real = root.querySelector('.wgrid'), cols = real ? gridColumns(real.clientWidth) : c.cols; S.cols = cols;
      if (cols !== c.cols && !redo) { redo = true; render(); return; }                // the estimate was wrong: draw once more with the real width
      redo = false;
      const items = S.layout.map((it) => ({ ...it, size: drawnSize(it, cols) }));
      const extra = c.panelOn ? panelTypes(S.layout).map((type) => ({ id: 'panel-' + type, type, size: 'L' })) : [];
      const gen = ++fillGen, current = () => gen === fillGen, all = [...items, ...extra];
      // first screen first: widgets in view fill now (their app code loads now). The others fill when they come into view (a scroll or a swipe brings them within
      // one screen), not when the phone is idle: a first visit does not download every app's code.
      const inView = (it) => { const el = root.querySelector(`.widget[data-id="${CSS.escape(it.id)}"]`); if (!el) return true; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth; };
      const first = all.filter(inView), rest = all.filter((it) => !first.includes(it)), opts = { registry, owned, edit: S.edit, current };
      const tp = root.querySelector('.tpages'); if (tp) tp.classList.toggle('tp-dealt', !S.edit);   // off-screen pages skip style/layout until swiped to (not while editing: drags measure them)
      const stack = fillStack(root, c, current), now = fillBodies(root, first, opts);
      watchRest(root, rest, opts, gen);
      Promise.all([now, stack]).then(() => { if (current()) { root.setAttribute('data-ready', '1'); dedupe(root); } });       // "ready": every widget in view has its body; the others fill when scrolled into view
      if (!defer) await Promise.all([stack, now, ...rest.map((it) => fillBodies(root, [it], opts))]);       // tests ask for the old behaviour (every body in when draw returns); the app does not wait
    },
    weather: (root) => { if (!weather.lineHTML()) root.querySelectorAll('.wxline').forEach((e) => e.remove()); return weather.watch(root); },          // a redraw that kept the screen (features/app.js): the weather line catches up in place
    swipeGo: (i, smooth) => swipe?.go(i, smooth),
    refreshCards: () => refreshCards(),
    // an app's full widget code arrived: redraw its widgets where they are (a full redraw here would cut off a swipe or a tap in progress)
    refill(types) {
      const root = document.getElementById('app-root'); if (!root) return;
      const items = [...root.querySelectorAll('.wgrid .widget[data-id]:not([data-state="loading"])')].map((el) => S.layout.find((w) => w.id === el.dataset.id) && { ...S.layout.find((w) => w.id === el.dataset.id), size: el.dataset.size }).concat([...root.querySelectorAll('.panel .widget[data-id]')].map((el) => ({ id: el.dataset.id, type: el.dataset.type, size: el.dataset.size }))).filter((it) => it && types.includes(it.type));
      const stack = root.querySelector('.sstack .widget');
      if (stack && types.includes(stack.dataset.type)) { const list = stackList(timeBand(clock().hour), new Set(S.layout.map((w) => w.type))); fillStack(root, { band: timeBand(clock().hour), stackIdx: list.indexOf(stack.dataset.type) }, () => true); }
      return fillBodies(root, items, { registry, owned, edit: S.edit }).then(() => dedupe(root));
    },
    destroy() { window.removeEventListener('click', blockPress, true); dupes?.disconnect(); swipe?.unbind(); unbindEdit?.(); io && io.disconnect(); },
  };
}
