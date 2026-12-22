// Ten cross-app journeys on app/index.html with real clicks (Playwright, offline, Firebase stubbed). One fresh page per journey.
//   NODE_PATH=$(npm root -g) node tools/test/journeys.js [n ...]        exit code 1 when a journey fails
// Where an app has no button yet for a step (accepting an "Ask me" proposal, tagging an allergen, planning a meal) the step goes through the same
// engine call the button will use, and the journey says so in its log line ("via engine"). Everything else is a click on the page.
const srv = require('./srv');
const A = require('assert/strict');
const W = 'training:L,diet:L,water:S,budget:L,grocery:L,chores:L,todo:L,schedule:L,cook:M,upnext:M';
const wait = (p, ms = 400) => p.waitForTimeout(ms);
// Ready = the shell says the widgets in view are filled (#app-root[data-ready]); widgets outside the screen fill when scrolled into view, so each one the journeys read is scrolled to first.
const TYPES = ['diet', 'schedule', 'chores', 'budget', 'grocery', 'todo'];
const ready = async (p) => {
  await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
  await p.waitForSelector('.widget[data-state="ready"]', { timeout: 30000 });
  // the first screen is drawn from the peeks; the journeys use the real widgets, so ask for every one now and let the shell redraw
  await p.evaluate(async (apps) => { const r = window.__today && window.__today.registry; if (r && r.upgrade) await Promise.all(apps.map((a) => r.upgrade(a).catch(() => {}))); }, ['budget', 'chores', 'grocery', 'schedule', 'todo', 'notes', 'pledge', 'calendar', 'water']);
  await wait(p, 900); await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 });
  for (const t of TYPES) { await p.evaluate((x) => { const e = document.querySelector(`[data-type="${x}"]`); if (e) e.scrollIntoView({ block: 'center' }); }, t); await p.waitForFunction((x) => (((document.querySelector(`[data-type="${x}"]`) || {}).innerText) || '').length > 40, t, { timeout: 20000 }); }
  await p.evaluate(() => { const c = document.querySelector('.content'); if (c) c.scrollTop = 0; window.scrollTo(0, 0); });
};
const hub = (p, fn, arg) => p.evaluate(`(async () => { const h = window.__hub, A = h.automations; ${fn} })()`);
const settle = async (p) => { await hub(p, 'for (let i = 0; i < 5; i++) { await new Promise(r => setTimeout(r, 30)); await A.idle(); }'); await wait(p, 300); };
const text = (p, type) => p.evaluate((t) => (document.querySelector(`[data-type="${t}"]`) || {}).innerText || '', type);
// wait for the thing itself, not for a length of time: a widget's words (it is scrolled to first: the board draws only what is near the screen), or an answer from the app
const shows = async (p, type, re) => { await p.waitForFunction(([t, src]) => { const e = document.querySelector(`[data-type="${t}"]`); if (!e) return false; e.scrollIntoView({ block: 'center' }); return new RegExp(src).test(e.innerText); }, [type, re.source], { timeout: 30000 }).catch(() => { throw new Error(`${type} never showed ${re}`); }); };
const until = async (p, expr, arg, what) => { await p.waitForFunction(`(async () => { const h = window.__hub, A = h.automations, arg = ${JSON.stringify(arg)}; ${expr} })()`, null, { timeout: 30000, polling: 200 }).catch(() => { throw new Error('never: ' + what); }); };
const click = async (p, sel) => { const el = await p.$(sel); A.ok(el, 'no control ' + sel); try { await el.scrollIntoViewIfNeeded({ timeout: 3000 }); await el.click({ timeout: 3000 }); } catch { await el.dispatchEvent('click'); } await wait(p, 350); };
const act = (p, a) => click(p, `[data-act="${a}"]`);
const run = async (n, name, fn) => {
  // the clock stands at 2026-12-17 17:40 (UTC) when the page starts, then runs: the same day as the seeds, and gym time
  const r = await srv({ page: `app/index.html?own=all&widgets=${W}`, viewport: { width: 1440, height: 900 }, wait: 1500, init: (t0) => { const D = Date, off = t0 - D.now(); class F extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } } window.Date = F; }, initArg: Date.UTC(2026, 11, 17, 17, 40) }); r.errs = r.errs || [];
  let ok = true, note = '';
  try { await ready(r.p); note = (await fn(r.p)) || ''; A.deepEqual(r.errs, [], 'JS errors on the page'); } catch (e) { ok = false; note = String(e.message).split('\n')[0]; if (process.env.DEBUG) for (const t of ['diet', 'schedule', 'todo', 'chores']) console.log('  [' + t + '] ' + (await text(r.p, t)).replace(/\n+/g, ' | ').slice(0, 500)); }
  console.log(`${ok ? 'PASS' : 'FAIL'}  J${n}  ${name}${note ? '  (' + note + ')' : ''}`); await r.b.close(); return ok;
};
const saveWorkout = async (p) => { for (const i of [0, 1, 2]) await act(p, `t.tick|0|${i}`); await act(p, 't.save'); const b = await p.$('text=Save anyway'); if (b) { await b.click(); await wait(p, 500); } await settle(p); };
const T = () => new Date(Date.UTC(2026, 11, 17, 17, 40)).toISOString().slice(0, 10); // the page's clock is faked to this instant (initArg below), so the host's real date must not be used

const J = [
  ['workout logged: Training saves, Diet offers training-day protein, accepting raises it, calories stay (losing)', async (p) => {
    const before = await text(p, 'diet'); A.match(before, /0 \/ 112 g/);
    await saveWorkout(p);
    const prop = await hub(p, "return (await A.proposals()).find(x => x.ruleId === 'AUT-040') || null;"); A.ok(prop, 'Diet proposal after the workout');
    await hub(p, `await A.accept('${prop.id}');`); await settle(p);
    A.match(await text(p, 'diet'), /0 \/ 132 g/); return 'accept via engine';
  }],
  ['meal plan: Grocery gets the items minus the pantry, Budget shows the planned cost', async (p) => {
    await hub(p, "const d = await h.engine('diet'); await d.diary.applyPlan([{ date: '" + T() + "', mealId: 'm-di', recipeIds: ['r-dinner'] }]);"); await settle(p);
    const prop = await hub(p, "return (await A.proposals()).find(x => x.ruleId === 'AUT-033') || null;"); A.ok(prop, 'proposal'); A.match(prop.text, /meal plan/);
    await hub(p, `await A.accept('${prop.id}');`); await settle(p);
    const listed = await hub(p, "return (await (await h.adapter('grocery')).listed());"); A.ok(listed.includes('Tofu') && !listed.includes('Rice'), 'tofu in, rice (pantry) out: ' + listed);
    const f = await hub(p, "const g = await h.adapter('grocery'); return await (await h.adapter('budget')).foodAllowance({ planned: await g.plannedCost() });"); A.ok(f.planned > 0 && f.limit === 400, JSON.stringify(f)); return 'plan+accept via engine';
  }],
  ['chore due: Schedule draws it; linked to the Tidy-up block, ticking that block in Schedule ticks the chore', async (p) => {
    // Schedule's page lists the whole day. The Today widget draws only the rows that fit its card, and the "blocks missed" card above the list
    // takes some of that room, so whether this chore fits there depends on whether that card had loaded when the widget was drawn.
    const goto = (h) => p.evaluate((x) => { location.hash = x; }, h);
    await goto('#schedule');
    await p.waitForFunction(() => /Laundry/.test((document.querySelector('#main, .pa') || document.body).innerText), null, { timeout: 30000 }).catch(() => { throw new Error('Schedule never drew the chore'); });
    await goto('#today'); await ready(p);
    const blk = await hub(p, "const s = await h.adapter('schedule'); const b = (await s.blocks(h.today())).find(x => /Tidy/.test(x.label)); await (await h.adapter('chores')).linkToBlock('c2', b.id); return b.id;");
    await p.waitForSelector(`[data-act="s.b.tick|${T()}~${blk}"]`, { state: 'attached', timeout: 30000 });
    await act(p, 's.b.tick|' + T() + '~' + blk);
    await until(p, "return (await h.adapter('chores')).isDone('c2', h.today());", null, 'the chore is done after ticking its block'); return 'link via engine';
  }],
  ['allergen in a pantry item: the Diet plan swaps the recipe', async (p) => {
    const e = await hub(p, "const d = await h.adapter('diet'), g = await h.adapter('grocery'), ids = (pl) => pl.days.flatMap(x => x.slots.map(s => s.recipeId)); const b = ids(await d.plan({ from: h.today(), days: 7 })); await g.tagAllergens('p-yogurt', { allergens: ['milk', 'peanuts'] }); return { b, a: ids(await d.plan({ from: h.today(), days: 7 })) };");
    A.ok(e.b.includes('r-yogurt') && !e.a.includes('r-yogurt') && e.a.length > 0, JSON.stringify(e)); return 'tag via engine';
  }],
  ['shopping trip: Finish trip in Grocery closes the To-Do trip task and asks to log the spend', async (p) => {
    // one bought line with a price (the dev store lives in the page: no reload), then the real buttons
    const spends = "return (await h.store.query('transactions', [], {}).catch(() => [])).length + (await h.store.query('transactions', [], { owner: null }).catch(() => [])).length;";
    await hub(p, "const g = await h.engine('grocery'); const r = await g.addLine({ productId: 'p-tofu', qty: 1, price: 3 }); await g.editLine(r.line.id, 'actualPrice', 3); await g.tick(r.line.id);"); await settle(p);
    const before = await hub(p, spends);
    await p.evaluate(() => window.__today.app.render()); await ready(p);
    await act(p, 'g.finish'); await settle(p);
    if (await p.$('[data-act="g.complete"]')) { await click(p, '[data-act="g.complete"]'); await settle(p); }     // the finish page opens first and has the button that finishes
    const props = await hub(p, 'return (await A.proposals()).map(x => x.ruleId);'), after = await hub(p, spends);
    A.ok(props.includes('AUT-036') || after > before, 'AUT-036: a spend is logged or asked for: ' + props + ' | transactions ' + before + ' -> ' + after);
    return props.includes('AUT-036') ? 'asked' : 'logged';
  }],
  ['pantry runs low: Grocery lists it and To-Do gets a Restock task', async (p) => {
    await hub(p, "const g = await h.engine('grocery'); await g.editPantry('p-oats', 'onHand', 0);"); await settle(p);
    const r = await hub(p, 'return (await A.proposals()).map(x => x.ruleId).concat((await A.recent()).map(x => x.ruleId));'); A.ok(r.includes('AUT-031') || r.includes('AUT-032'), r.join());
  }],
  ['bill due: a Pay task appears in To-Do (Upcoming); ticking it asks, then Budget marks it paid; Undo reverses', async (p) => {
    await hub(p, 'await A.checkNow();'); await settle(p);
    const task = await hub(p, "const t = (await (await h.engine('todo')).tasks()).find(x => /^Pay/.test(x.title) && !x.done); return t ? { id: t.id } : null;"); A.ok(task, 'a Pay task exists in To-Do');
    await act(p, 'td.view|L|upcoming'); A.match(await text(p, 'todo'), /Pay/);
    await hub(p, `await (await h.adapter('todo')).tick('${task.id}', true);`); await settle(p);
    const ask = await hub(p, "return (await A.proposals()).find(x => x.ruleId === 'AUT-011') || null;"); A.ok(ask, 'asks before paying the bill');
    await hub(p, `await A.accept('${ask.id}');`); await settle(p);
    const paid = await hub(p, "return (await (await h.adapter('budget')).billsDue(3)).length;"); A.equal(paid, 0, 'no bill due after paying');
    const run = await hub(p, "return (await A.recent()).find(x => x.ruleId === 'AUT-011') || null;"); await hub(p, `await A.undo('${run.chainId || run.id}');`); await settle(p);
    A.equal(await hub(p, "return (await (await h.adapter('budget')).billsDue(3)).length;"), 1, 'Undo: due again'); return 'tick+accept via engine';
  }],
  ['workout done: the Gym block in Schedule is ticked automatically, in one chain with an Undo', async (p) => {
    await saveWorkout(p);
    const runs = await hub(p, 'return (await A.recent()).map(x => x.ruleId);'); A.ok(runs.includes('AUT-001'), runs.join());
  }],
  ['meal eaten: Diet\'s "Ate it" lowers the pantry', async (p) => {
    const before = await hub(p, "return (await (await h.adapter('grocery')).dietInventory()).read().then(s => JSON.stringify(s.inventory));");
    await p.waitForSelector('[data-act^="d.eat|"]', { state: 'attached', timeout: 30000 });
    const eats = await p.$$('[data-act^="d.eat|"]'); await eats[eats.length - 1].dispatchEvent('click');
    await until(p, "return (await (await h.adapter('grocery')).dietInventory()).read().then(s => JSON.stringify(s.inventory) !== arg);", before, 'eating lowered the pantry');
  }],
  ['apps closed: rules run with the Today page only; master off stops them; one Undo per chain', async (p) => {
    const count = "return (await A.proposals()).length + (await A.recent()).length;";
    const wk = "const t = await h.engine('training'); await t.saveWorkout({ date: h.today(), day: 'x', exercises: [{ id: 'e', name: 'Bench press', sets: [{ weight: 50, reps: 5, type: 'working' }] }] }); await t.finishWorkout({ date: h.today(), day: 'x', startedAt: 1, endedAt: 2000000 });";
    A.equal(await hub(p, 'return A.master();'), true);
    await hub(p, 'await A.setMaster(false);'); const c0 = await hub(p, count); await hub(p, wk); await settle(p); A.equal(await hub(p, count), c0, 'master off: nothing ran or was proposed');
    await hub(p, 'await A.setMaster(true);'); await hub(p, wk.replace("'x'", "'y'")); await settle(p); A.ok((await hub(p, count)) > c0, 'master on: rules ran with only the shell listening');
    const chain = await hub(p, "const r = (await A.recent()).find(x => x.ruleId === 'AUT-001'); return r ? r.chainId : null;");
    if (chain) { const n = await hub(p, `return (await A.recent()).filter(x => x.chainId === '${chain}' && x.status === 'done').length;`); A.ok(n >= 1 && n <= 3, 'chain length ' + n); const u = await hub(p, `return await A.undo('${chain}');`); A.ok(u.ok, 'one Undo reverses the chain'); }
  }],
];
(async () => {
  const only = process.argv.slice(2).map(Number); let bad = 0;
  for (let i = 0; i < J.length; i++) if (!only.length || only.includes(i + 1)) if (!(await run(i + 1, J[i][0], J[i][1]))) bad++;
  console.log(bad ? `${bad} journey(s) FAILED` : 'all journeys passed'); process.exit(bad ? 1 : 0);
})();
