// Real-click checks for the Round 2 screens: tag folders, links and backlinks, Summarise and Tidy up (behind the AI toggle), Report and Block, and the suggestion chips (tag for a note, person for an item).
// Run: NODE_PATH=$(npm root -g) node features/notes/test/screens.js
const srv = require('../../../tools/test/srv'); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  for (const W of [390, 1440]) {
    const { b, p, errs } = await srv({ page: 'features/notes/dev.html?widgets=notes:L&keys=1', viewport: { width: W, height: 900 }, touch: W < 701 }); await p.waitForFunction(() => window.__notes && window.__notes.engine.heads().length > 0, null, { timeout: 30000 }); const S = '.sheet ', T = (s) => p.waitForTimeout(s || 350);
    const tag = (t) => `${W}: ${t}`, E = (f, a) => p.evaluate(f, a), noClip = async (n) => ok(await E(() => { const s = document.querySelector('.sheet .sheet-body'); return !s || s.scrollWidth <= s.clientWidth + 1; }), tag('no sideways overflow in ' + n));
    const ideas = await E(() => window.__notes.engine.heads().find((h) => h.title === 'Ideas').id);
    // folders: from the Tags sheet
    await E(() => window.__notes.widget.show('tags', {})); await T(); await p.click(S + '[data-act="nt.sheet|folders"]'); await T(); ok(await p.locator(S + '.nt-fold').count() >= 2, tag('folders lists every tag as a folder')); await noClip('folders');
    const first = await p.locator(S + '.nt-fold [data-act^="nt.folder|"]').nth(1); await first.click(); await T(); ok(await p.locator(S + '.nt-fold [aria-expanded="true"]').count() === 1, tag('one folder opens at a time')); 
    await p.click(S + '.nt-fold [aria-expanded="true"] ~ ul [data-act^="nt.pick|"]'); await T(); ok(await p.locator(S + '.nt-title').count() === 1, tag('a note in a folder opens'));
    // links: Ideas links to a note that does not exist, and another note links back
    await E(async (id) => { const e = window.__notes.engine; await e.setHtml(id, '<div>See [[Weekly reset]] and [[Trip ideas]].</div>'); const g = e.heads().find((h) => h.title === 'Gift ideas'); void g; }, ideas); 
    await E(async () => { const e = window.__notes.engine; await e.newList({ title: 'Index', type: 'note', html: '<div>Back to [[Ideas]]</div>' }); }); await T();
    await E((id) => window.__notes.widget.show('links', { id }), ideas); await T(); ok(/Index/.test(await p.innerText(S + '.sheet-body')), tag('backlinks name the note that links here'));
    ok(await p.locator(S + '[data-act^="nt.mklink|"]').count() === 1, tag('a link to a missing note offers to make it')); await noClip('links');
    await p.click(S + '[data-act^="nt.mklink|"]'); await T(500); ok(await E(() => window.__notes.engine.heads().some((h) => h.title === 'Trip ideas')), tag('the missing note is made'));
    // AI helper: rows only when the helper is on
    await E((id) => window.__notes.widget.show('more', { id }), ideas); await T(); ok(await p.locator(S + '[data-act^="nt.summarise|"]').count() === 0, tag('no Summarise row while the AI helper is off'));
    await E(async () => { await window.__notes.engine.setService('ai', true); }); await E((id) => window.__notes.widget.show('more', { id }), ideas); await T();
    ok(await p.locator(S + '[data-act^="nt.summarise|"]').count() === 1, tag('Summarise shows when the helper is on')); await p.click(S + '[data-act^="nt.summarise|"]'); await p.waitForFunction(() => /Two things/.test(document.querySelector('.sheet').innerText), null, { timeout: 4000 }).catch(() => {}); 
    ok(/Two things to do/.test(await p.innerText(S + '.sheet-body')), tag('the summary is shown')); await noClip('summary'); await p.click(S + '[data-act="nt.sumadd"]'); await T(500); ok(await E((id) => /Summary:/.test(window.__notes.engine.head(id).html), ideas), tag('Add to the top of the note writes it')); 
    await E((id) => window.__notes.widget.show('more', { id }), ideas); await T(); await p.click(S + '[data-act^="nt.structure|"]'); await p.waitForFunction(() => /Check it before/.test(document.querySelector('.sheet').innerText), null, { timeout: 4000 }).catch(() => {});
    ok(await p.locator(S + '[data-act^="nt.aikeep|"]').count() === 2, tag('Tidy up lists what it found to tick or untick')); await p.locator(S + '[data-act="nt.aikeep|1"]').click(); await p.click(S + '[data-act="nt.aiaccept"]'); await T(700);
    ok(await E(() => { const h = window.__notes.engine.heads().find((x) => x.title === 'Friday plan'); return !!h && window.__notes.engine.itemsOf(h.id).length === 1; }), tag('only the kept line becomes an item in a new checklist'));
    // suggestion chips: tag (Ask me)
    const gardenId = await E(async () => { const r = await window.__notes.engine.newList({ title: 'Pasta recipe', type: 'note', html: '<div>Dinner: cook the pasta, then the sauce ingredients.</div>' }); return r.ids.find((x) => window.__notes.engine.head(x)); });
    await E((id) => window.__notes.widget.show('note', { id }), gardenId); await T(); const chips = await p.locator(S + '[data-act^="nt.tagsug|"]').count(); ok(chips > 0, tag('Ask me: tag suggestion chips show on a note (' + chips + ')')); if (chips) { await p.locator(S + '[data-act^="nt.tagsug|"]').first().click(); await T(); ok(await E((id) => window.__notes.engine.head(id).tags.length === 1, gardenId), tag('a suggested tag is added with one tap')); }
    // suggestion chips: who (a shared list; Sam usually does it)
    const house = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'House jobs', items: [], space: 'household' }), id = r.ids.find((x) => e.head(x)); for (let k = 0; k < 2; k++) await e.addItems(id, 'Take out bins', { assignee: 'sam' }); return id; });
    await E((id) => window.__notes.widget.show('note', { id }), house); await T(); await p.fill(S + '[data-key="add"]', 'Take out bins'); await p.press(S + '[data-key="add"]', 'Enter'); await T(600);
    ok(await p.locator(S + '[data-act^="nt.whogive|"]').count() === 1, tag('a shared list suggests who does the item')); await noClip('the who chip'); await p.click(S + '[data-act^="nt.whogive|"]'); await T(500);
    ok(await E((id) => window.__notes.engine.itemsOf(id).filter((i) => i.assignee === 'sam').length === 3, house), tag('one tap gives the item to them'));
    // report / block: a list from someone else in a group
    const cid = await E(async () => { const e = window.__notes.engine, r = await e.newList({ title: 'Reading club' }), id = r.ids.find((x) => e.head(x)), rec = e.state().recs.get(id); e.state().circles = [{ cid: 'c1', name: 'Book club', role: 'editor' }]; rec.space = 'circle:c1'; rec.createdBy = 'sam'; return id; });
    await E((id) => window.__notes.widget.show('more', { id }), cid); await T(); ok(await p.locator(S + '[data-act^="nt.sheet|report|"]').count() === 1, tag('More offers Report or block for a list from someone else'));
    await p.click(S + '[data-act^="nt.sheet|report|"]'); await T(); ok(/made by Sam in Book club/.test(await p.innerText(S + '.sheet-body')), tag('the report screen says who made it and where')); await noClip('report');
    await p.locator(S + '[data-act^="nt.reportwhy|"]').nth(1).click(); await T(); ok(await p.locator(S + '[data-act^="nt.reportwhy|"]').nth(1).getAttribute('aria-checked') === 'true', tag('a reason can be picked'));
    await p.click(S + 'button[type=submit]'); await T(500); ok(/needs a connection|Thank you/.test(await p.innerText(S + '.sheet-body')), tag('Send report answers in plain words (no connection in the dev page)'));
    ok(await p.locator(S + '[data-act^="nt.blockgo|"]').count() === 1, tag('Block is one tap away'));
    ok(errs.length === 0, tag('no JS errors ' + errs.join(' | '))); await b.close();
  }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
