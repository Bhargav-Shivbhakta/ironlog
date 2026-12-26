// Quick capture (design/grocery-10.html p4, p5): the eight ways in, then "Check what we read", then Add N. Nothing is added before that. Phone sheets; a laptop
// draws its own Add page (laptop-more.js). Everything the old Add sheet did is still here (search, your products, something new, running low, you often buy).
import { ic, esc, btn, note, list, sec, blockBtn, info } from './html.js';
import { addResults } from './sheets-a.js';
import { errorBox } from './sheets-b.js';
import { parseList, recipeItems, planCapture, pickChoice, addCapture } from '../../engines/grocery/shop-capture.js';
import { sectionOf } from '../../engines/grocery/aisle.js';
import { speechCtor, shrinkImage } from './camera.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { useStyle } from './shop-style.js';
import { readImport, LIMITS as IMPORT_LIMITS, TOO_BIG } from '../../engines/grocery/import-apps.js';
import { packPaste } from '../../engines/diet/recipe-import.js';

const tile = (act, icn, t, extra = '') => `<button type="button" class="cap-tile" data-act="${act}"${extra}>${ic(icn)}<span>${t}</span></button>`;
function addSheet(m, X) {
  useStyle();
  const D = m.D, svc = Object.fromEntries(D.svc.map((r) => [r.name, r])), voice = !!speechCtor(typeof window === 'undefined' ? {} : window);
  const tiles = tile('g.captype', 'pencil', 'Type') + tile('g.cappaste', 'list-checks', 'Paste') + tile('g.capphoto|list', 'camera', 'Photo of a list') + tile('g.capphoto|shot', 'upload', 'Screenshot') +
    tile('g.caprecipe', 'link', 'Recipe') + (svc.barcode && svc.barcode.on ? tile('g.scan', 'scan-barcode', 'Barcode') : '') + tile('g.receipt', 'receipt', 'Receipt') + tile('g.capimport', 'download', 'From another app') +
    (voice ? tile('g.capvoice', 'mic', X.listening ? 'Listening…' : 'Say it', ` aria-pressed="${!!X.listening}"`) : '') + (svc.ai && svc.ai.enabled ? tile('g.voice', 'wand-sparkles', 'Assistant') : '');
  return { t: 'Add to ' + D.cur.label.toLowerCase(), sub: D.cur.dates,
    b: `<form data-form="g.addq" class="input-wrap" autocomplete="off">${ic('search', 'icon--s lead')}<input class="input" id="ga-q" name="q" type="text" placeholder="What do you need?" aria-label="What do you need? For example milk, eggs 2, onions" value="${esc(m.ui.q)}" autofocus enterkeyhint="done"></form><div class="cap-tiles" role="group" aria-label="Ways to add">${tiles}</div><div id="ga-res" class="ga-res">${addResults(m, X)}</div>`,
    f: X.back === 'shop' ? blockBtn('g.shopback', 'Back to shopping', 'btn--neutral') : blockBtn('sheet.close', 'Done', 'btn--neutral') };
}
const aiOn = (m) => !!(m.D.svc.find((r) => r.name === 'ai') || {}).enabled;
function pasteSheet(m, X) {
  const recipe = X.paste === 'recipe', label = recipe ? 'A link, a video’s caption or the ingredients' : 'Your list, one item a line';
  if (X.busy) return { t: 'From a recipe', b: `<div class="busy" role="status">${ic('refresh-cw')}<p>Reading the recipe…</p></div>` };
  const about = !recipe ? '' : aiOn(m) ? info('Privacy', 'A link is opened by our server. The assistant reads only that page or your caption.')
    : note('Assistant is off: recipe links still work; a caption is read line by line.') + `<div class="inline-actions">${btn('g.sheet|settings', 'Turn it on', 'btn--plain', 'settings')}</div>`;
  return { t: recipe ? 'From a recipe' : 'Paste a list', sub: recipe ? 'Paste a link or a caption' : 'One item a line',
    b: `<textarea class="input cap-ta" id="cap-text" aria-label="${label}" placeholder="${recipe ? 'https://…&#10;or 200 g lentils&#10;2 onions' : 'Milk&#10;2 dozen eggs&#10;500 g chicken'}">${esc(X.text || '')}</textarea>` + (X.capErr ? `<p class="note warn" role="alert">${esc(X.capErr)}</p>` : '') + about,
    f: blockBtn('g.capread', recipe ? 'Read the recipe' : 'Check the list', 'btn--primary', 'list-checks') };
}
function photoSheet(m, X) {
  const shot = X.shot, svc = m.D.svc.find((r) => r.name === 'ai');
  const t = shot ? 'A screenshot of a list' : 'A photo of a list';
  if (X.busy) return { t, b: `<div class="busy" role="status">${ic('refresh-cw')}<p>Reading the list…</p></div>` };
  const ready = svc && svc.enabled;
  return { t, b: (X.sharedPic ? `<p><img src="${esc(X.sharedPic)}" alt="The shared picture" width="160"></p>` : '') + (X.capErr ? errorBox(X.capErr) : '') + (ready ? info('Privacy', 'The photo is read once, then deleted.') + `<label class="btn btn--primary btn--block filebtn">${ic(shot ? 'upload' : 'camera', 'icon--s')}${shot ? 'Choose a screenshot' : 'Take or choose a photo'}<input type="file" id="cap-file" accept="image/*"${shot ? '' : ' capture="environment"'} hidden></label>`
    : note(svc && svc.on ? 'Reading photos is not available yet.' : 'Reading photos is switched off. Turn on Assistant list in Settings.') + `<div class="inline-actions">${btn('g.sheet|settings', 'Settings', 'btn--neutral', 'settings')}</div>`) +
    `<div class="inline-actions">${btn('g.cappaste', 'Paste the text instead', 'btn--plain', 'list-checks')}</div>` };
}
// from AnyList or Paprika (engines/grocery/import-apps.js): a list file or Paprika's recipe export, read on this device; recipes are picked, then checked like any list
function importSheet(m, X) {
  const R = X.impRecipes, pick = X.impPick || new Set();
  if (X.busy) return { t: 'From another app', b: `<div class="busy" role="status">${ic('refresh-cw')}<p>Reading the file…</p></div>` };
  if (R) return { t: 'Recipes from Paprika', sub: R.length + (R.length === 1 ? ' recipe' : ' recipes'), b: list(R.slice(0, 300).map((r, i) => `<div class="row cap-row"><button type="button" class="tick" data-act="g.impt|${i}" aria-pressed="${pick.has(i)}" aria-label="Shop for ${esc(r.name)}"><span>${ic('check')}</span></button><span class="row-text"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${r.ingredients.length} ${r.ingredients.length === 1 ? 'ingredient' : 'ingredients'}</span></span></div>`)),
    f: pick.size ? blockBtn('g.impcheck', 'Shop for ' + pick.size + (pick.size === 1 ? ' recipe' : ' recipes'), 'btn--primary', 'list-checks') + blockBtn('g.impdiet', 'Save to my recipes in Diet', 'btn--neutral', 'book-open') : blockBtn('g.capimport', 'Choose another file', 'btn--neutral', 'download') };
  return { t: 'From another app', sub: 'AnyList or Paprika', b: (X.capErr ? `<p class="note warn" role="alert">${esc(X.capErr)}</p>` : '') + `<label class="btn btn--primary btn--block filebtn">${ic('download')}Choose the file<input type="file" id="imp-file" accept=".txt,.text,.csv,.html,.htm,.paprikarecipes,.paprikarecipe,text/plain,text/html" hidden></label>` +
    note('A list shared as text, or Paprika’s recipe export. It is read on this device.') + `<div class="inline-actions">${btn('g.cappaste', 'Paste the list instead', 'btn--plain', 'list-checks')}</div>` };
}
function checkSheet(m, X) {
  useStyle();
  const rows = X.cap || [], n = rows.filter((r) => r.picked).length;
  const why = (r) => [r.qty > 1 || r.note ? r.qty + (r.note ? ' · ' + r.note : '') : '1', r.productId ? sectionOf((m.D.products.find((p) => p.id === r.productId) || {}).section || (m.D.products.find((p) => p.id === r.productId) || {}).category) : 'New', r.warn, r.have ? 'You have plenty' : '', r.onList ? 'On the list already' : '', (r.have || r.onList) && !r.picked ? 'skipped' : ''].filter(Boolean).join(' · ');
  const li = rows.map((r) => `<div class="row cap-row"><button type="button" class="tick" data-act="g.capt|${r.i}" aria-pressed="${r.picked}" aria-label="Add ${esc(r.name)}"><span>${ic('check')}</span></button><span class="row-text"><span class="row-title">${esc(r.choices.length ? r.asked + ': which one?' : r.name)}</span><span class="row-sub">${r.choices.length ? esc(r.name) + ' · ' : ''}${esc(why(r))}</span></span>` +
    (r.choices.length ? `<div class="chips" role="group" aria-label="Which ${esc(r.asked)}">${r.choices.map((c) => `<button type="button" class="chip" data-act="g.capc|${r.i}~${esc(c.id)}" aria-pressed="${c.id === r.productId}">${esc(c.name)}</button>`).join('')}</div>` : '') + '</div>');
  return { t: 'Check what we read', sub: 'Nothing is added until you say so', b: note(rows.length + (rows.length === 1 ? ' line read' : ' lines read')) + list(li),
    f: n ? blockBtn('g.capadd', 'Add ' + n, 'btn--primary', 'plus') : blockBtn('sheet.close', 'Add nothing', 'btn--neutral') };
}

const context = (m) => ({ products: m.D.products, pantry: m.D.pantry, people: m.D.people, lines: m.D.items });
let bound = null;
// read the list from a picture (chosen here, or shared from another app), then "Check what we read"
export async function readPhotoFile(api, file) {
  const X = () => api.X, { m } = api;
  X().capErr = null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { X().capErr = { message: 'You are offline.', fallback: 'manual' }; return api.redraw(); }
  X().busy = true; api.redraw(); let r;
  try { r = await m.services.listPhoto({ image: await shrinkImage(file) }); } catch { r = { ok: false, message: 'Could not open that photo.', fallback: 'retry' }; }
  X().busy = false;
  if (!r.ok) { X().capErr = r; return api.redraw(); }
  const items = r.lines.flatMap((l) => parseList(l).slice(0, 1));
  if (!items.length) { X().capErr = { message: 'Could not read that.', fallback: 'manual' }; return api.redraw(); }
  X().cap = planCapture(items, context(m)); await api.show('capcheck');
}
function actions(api) {
  const { m } = api, X = () => api.X;
  const check = async (items) => { X().cap = planCapture(items, context(m)); await api.show('capcheck'); };
  const q = (e) => (e.target && e.target.id === 'ga-q' && e.target.closest('.sheet') ? e.target : null);
  const onInput = (e) => { const t = q(e); if (!t) return; const items = parseList(t.value), many = items.length > 1 || (items[0] && items[0].qty > 1);
    t.form.dataset.form = many ? 'g.capq' : 'g.addq';
    if (many) { const r = document.getElementById('ga-res'); if (r) r.innerHTML = `<div class="inline-actions">${btn('g.capline', 'Check ' + items.length + (items.length === 1 ? ' item' : ' items'), 'btn--primary', 'list-checks')}</div>` + note(esc(items.map((x) => (x.qty > 1 ? x.qty + ' × ' : '') + x.name).join(', '))); } };
  const onSubmit = (e) => { const f = e.target.closest && e.target.closest('[data-form="g.capq"]'); if (!f) return; e.preventDefault(); const items = parseList(new FormData(f).get('q')); if (items.length) check(items); };
  const onChange = (e) => { const t = e.target; if (t && t.id === 'cap-file' && t.files && t.files[0]) readPhotoFile(api, t.files[0]); if (t && t.id === 'imp-file' && t.files && t.files[0]) readFile(t.files[0]); };
  const readFile = async (file) => { X().capErr = null; X().busy = true; api.redraw();
    // a file over the limit is never read into memory (review L3)
    let r; try { r = file.size > IMPORT_LIMITS.fileBytes ? { kind: 'none', why: TOO_BIG } : await readImport({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }); } catch { r = { kind: 'none', why: 'That file could not be read.' }; } X().busy = false;
    if (r.kind === 'list') return check(parseList(r.lines.join('\n')));
    if (r.kind === 'recipes') { X().impRecipes = r.recipes; X().impPick = new Set(); return api.show('capimport'); }
    X().capErr = r.why; return api.redraw(); };
  // pasting a list goes straight to "Check what we read" (the field would drop the line breaks; the box needs no second tap)
  const onPaste = (e) => { const t = e.target; if (!t || (t.id !== 'cap-text' && !q(e)) || (t.id === 'cap-text' && X().paste === 'recipe')) return; const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
    if (!/\n/.test(text.trim())) return; const items = parseList(text); if (!items.length) return; e.preventDefault(); X().capErr = null; X().text = text; check(items); };
  if (typeof document !== 'undefined') { if (bound) for (const [n, f] of bound) document.removeEventListener(n, f); bound = [['paste', onPaste], ['input', onInput], ['submit', onSubmit], ['change', onChange]]; for (const [n, f] of bound) document.addEventListener(n, f); }
  const stop = (why) => { X().busy = false; X().capErr = why; return api.redraw(); };
  // a recipe: a link is read by the server (ingredients as published); a caption goes to the assistant when it is on, else line by line
  const readRecipe = async (v) => {
    X().capErr = null; X().busy = true; api.redraw();
    let text = v;
    if (/^https?:\/\/\S+$/i.test(v)) {
      const r = await m.services.recipeLink(v.replace(/^http:/i, 'https:'));
      if (!r.ok) return stop('Could not open that link. Copy the ingredients or caption here instead.');
      if (r.ingredients.length) { X().busy = false; return check(recipeItems(r.ingredients)); }
      if (!r.text) return stop('No ingredients found on that page. Copy them here instead.');
      text = r.text;
    }
    let items = null;
    if (aiOn(m)) { const r = await m.services.listFromText(text, { useAi: true, known: m.D.products.map((p) => p.name) }); if (r.ok && r.source === 'ai') items = r.lines; }
    items = items || parseList(text);
    X().busy = false;
    return items.length ? check(items) : stop('No ingredients found. Copy them here, one a line.');
  };
  let rec = null;
  return {
    'g.captype': () => { const i = document.getElementById('ga-q'); if (i) i.focus(); },
    'g.cappaste': () => { X().busy = false; X().paste = 'list'; X().capErr = null; X().text = ''; return api.show('cappaste'); },
    'g.caprecipe': () => { X().busy = false; X().paste = 'recipe'; X().capErr = null; X().text = ''; return api.show('cappaste'); },
    'g.capphoto': (k) => { X().sharedPic = null; X().shot = k === 'shot'; X().capErr = null; X().busy = false; return api.show('capphoto'); },
    'g.capline': () => check(parseList((document.getElementById('ga-q') || {}).value)),
    'g.capread': () => { const v = (document.getElementById('cap-text') || {}).value || '', recipe = X().paste === 'recipe', items = parseList(v); X().text = v;
      if (recipe && v.trim()) return readRecipe(v.trim()); X().capErr = items.length ? null : 'Type or paste at least one item.'; return items.length ? check(items) : api.redraw(); },
    'g.capvoice': () => { const S = speechCtor(window); if (!S) return; if (rec) { rec.stop(); return; }
      rec = new S(); rec.lang = navigator.language || 'en-US'; rec.interimResults = false; X().listening = true; api.redraw();
      let heard = '';
      rec.onresult = (e) => { heard = [...e.results].map((r) => r[0].transcript).join(', '); };
      rec.onerror = (e) => { toast({ message: e.error === 'not-allowed' ? 'The microphone is blocked. Type instead.' : 'Could not hear that. Type instead.', kind: 'error' }); placeToast(); };
      rec.onend = () => { rec = null; X().listening = false; const items = parseList(heard); if (items.length) check(items); else api.redraw(); };
      try { rec.start(); } catch { rec = null; X().listening = false; api.redraw(); } },
    'g.capimport': () => { X().busy = false; X().capErr = null; X().impRecipes = null; X().impPick = null; return api.show('capimport'); },
    'g.impt': (i) => { const p = X().impPick || (X().impPick = new Set()); if (p.has(+i)) p.delete(+i); else p.add(+i); api.redraw(); },
    // to Diet's recipe box: each picked recipe opens in Diet's Import a recipe, one after another, where its ingredients are matched and it is saved (nothing is saved unseen)
    'g.impdiet': () => { const R = X().impRecipes || [], picked = [...(X().impPick || [])].map((i) => R[i]).filter(Boolean); if (!picked.length) return; const packs = picked.map(packPaste);
      try { sessionStorage.setItem('diet.handed', JSON.stringify(packs.slice(1))); } catch { /* one at a time then */ } X().impRecipes = null; api.close(); location.hash = '#diet-recipes?' + 'paste=' + packs[0]; },
    'g.impcheck': () => { const R = X().impRecipes || [], lines = [...(X().impPick || [])].flatMap((i) => (R[i] ? R[i].ingredients : [])); X().impRecipes = null; return check(recipeItems(lines)); },
    'g.capt': (i) => { const r = X().cap[+i]; r.picked = !r.picked; api.redraw(); },
    'g.capc': (a) => { const [i, id] = a.split('~'); X().cap[+i] = pickChoice(X().cap[+i], id, context(m)); api.redraw(); },
    'g.capadd': async () => { const rows = X().cap || []; X().cap = null; const r = await addCapture(m.g, rows, { week: m.D.active }); if (r.error) return api.done(r); m.ui.q = '';
      if (X().back === 'shop') { X().back = null; await api.show('shop'); } else api.close(); await api.done(r); },
  };
}

export default { sheets: { add: addSheet, cappaste: pasteSheet, capphoto: photoSheet, capcheck: checkSheet, capimport: importSheet }, large: ['add', 'cappaste', 'capphoto', 'capcheck', 'capimport'], actions };
