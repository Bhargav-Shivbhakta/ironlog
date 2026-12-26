// Sheets: Log food (recent, saved, my plan, numbers, search, plate), the allergen check, and New food (barcode, label, restaurant dish, photo, voice).
// Markup from design/widgets/diet.html (shLog, logList, shNew) and design/diet-setup.html (allergen check a to d).
import { ic, esc, fmt, fmtQ, amt, btn } from './html.js';
import { timeText } from '../../core/ui/time-text.js';
import { dayShort, dayLong } from './widget-views.js';
import { sum, recents as _r } from '../../engines/diet/index.js';

const TABS = [['recent', 'Recent'], ['saved', 'Saved'], ['plan', 'My plan'], ['num', 'Numbers']];
export const stepFood = (f, q, d) => { const u = f.unit; if (['piece', 'serving', 'scoop'].includes(u)) return Math.max(0.5, q + d * (q < 1 ? 0.5 : 1)); const st = u === 'ml' ? 25 : q >= 200 ? 25 : q >= 50 ? 10 : 5; return Math.max(st, q + d * st); };
const nOf = (m, f, q) => sum(m.S, [{ foodId: f.id, qty: q, unit: f.unit }]);
const foodSub = (m, f) => `${amt(f, f.defaultQty || f.basis)} · ${fmt(nOf(m, f, f.defaultQty || f.basis).calories)} kcal`;
const infoOf = (m, D, key) => {
  const [k, id] = key.split(':'), L = D.log;
  if (k === 'f') { const f = m.food(id); if (!f) return null; const q = L.open === key && L.amt != null ? L.amt : f.defaultQty || f.basis; return { title: f.name, f, q, n: nOf(m, f, q), amt: amt(f, q) }; }
  if (k === 's') { const r = m.S.recipes.find((x) => x.id === id); if (!r) return null; const sv = L.open === key && L.amt != null ? L.amt : 1, n = sum(m.S, r.items.map((i) => ({ ...i, qty: i.qty * sv }))); return { title: r.name, r, q: sv, n, amt: fmtQ(sv) + (sv === 1 ? ' serving' : ' servings'), saved: true }; }
  if (k === 'q') return { title: id + ' kcal', quick: +id, n: { calories: +id, protein: 0 }, amt: '', q: 1 };
  return null;
};
export const keyInfo = infoOf;
const amtPanel = (m, D, key) => { const i = infoOf(m, D, key); if (!i || i.quick) return '';
  return `<div class="dw-amt"><div class="dw-amtrow"><span class="wsub">${fmt(i.n.calories)} kcal · ${fmt(i.n.protein)} g protein</span><div class="stepper" role="group" aria-label="Amount"><button type="button" data-act="d.l.amt|-1" aria-label="Less">${ic('minus')}</button><output aria-live="polite">${i.amt}</output><button type="button" data-act="d.l.amt|1" aria-label="More">${ic('plus')}</button></div></div><div class="wrow2">${i.saved ? btn('l.custom|' + key, 'Customise', 'btn--neutral', 'pencil', 'Customise ' + i.title) : btn('l.plate|' + key, 'Add to plate', 'btn--neutral', 'plus')}${i.f ? btn('l.pin|' + key, D.pinned && D.pinned.id === i.f.id ? 'Unpin' : 'Pin to Today', 'btn--plain', 'pin', (D.pinned && D.pinned.id === i.f.id ? 'Unpin ' : 'Pin to Today: ') + i.title) : ''}${btn('l.log|' + key, 'Log', 'btn--primary', 'check', 'Log ' + i.title)}</div></div>`; };
const foodRow = (m, D, key, title, subt) => { const open = D.log.open === key; return `<li><div class="row" data-act="d.l.open|${key}" role="button" tabindex="0" aria-expanded="${open}"><span class="row-text"><span class="row-title">${esc(title)}</span><span class="row-sub">${subt}</span></span><button type="button" class="icon-btn icon-btn--tinted" data-act="d.l.log|${key}" aria-label="Log ${esc(title)}, ${esc(subt.replace(/<[^>]+>/g, ''))}">${ic('plus')}</button></div>${open ? amtPanel(m, D, key) : ''}</li>`; };
const NEW = [['wren', 'sparkles', 'Ask Wren', 'Wren estimates it, you check it'], ['own', 'pencil', 'Add it yourself', 'Name, calories and macros'], ['scan', 'scan-barcode', 'Scan a barcode', 'Packaged food'], ['label', 'camera', 'Photo of a label', 'Reads the nutrition table'], ['dish', 'sparkles', 'Restaurant dish', 'Café or restaurant food'], ['photo', 'image', 'Photo of your meal', 'Estimate from a plate'], ['voice', 'mic', 'Say what you ate', 'Speak or type, then confirm']];
// a way in shows only when its service works here (fix 4: no greyed "switched off" rows; Diet settings lists them in its Coming soon line)
const FLAG = { scan: 'barcode', label: 'photo', photo: 'photo', voice: 'voice', dish: 'voice' };
const works = (D, k) => (k === 'wren' ? wrenOk(D) : k === 'own' || !(D && D.svc && D.svc[FLAG[k]] === false && !(k === 'scan' && (D.svc.fooddb || D.svc.offbarcode))));
// Ask Wren needs Wren on (the server has AI and the switch is on) and no refusal this visit (no plan, allowance used up); else one plain line says why
export const wrenOk = (D) => !!(D && D.svc && D.svc.estimate === true && !D.wrenWhy);
export const wrenWhy = (D) => (wrenOk(D) ? '' : (D && D.wrenWhy) || 'Wren is off, so add it yourself.');
const newRows = (D) => { const rows = NEW.filter((x) => works(D, x[0])); return rows.length ? `<p class="list-head">Not in the list?</p><ul class="list" role="list">${rows.map((x) => `<li><button type="button" class="row" data-act="d.l.new|${x[0]}"><span class="row-lead">${ic(x[1], 'icon--s')}</span><span class="row-text"><span class="row-title">${x[2]}</span><span class="row-sub">${x[3]}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('')}</ul>` : ''; };

export function logList(m, D) {
  const L = D.log, q = (L.q || '').trim().toLowerCase(); let out = '';
  if (q) {
    const num = q.match(/^(\d{2,4})\s*(kcal|cal)?$/); if (num) out += `<p class="list-head">Quick numbers</p><ul class="list" role="list">${foodRow(m, D, 'q:' + num[1], num[1] + ' kcal', 'No name · add protein in Numbers')}</ul>`;
    const fs = m.S.foods.filter((f) => f.name.toLowerCase().includes(q)), ss = D.saved.filter((r) => r.name.toLowerCase().includes(q));
    if (ss.length) out += `<p class="list-head">Saved meals</p><ul class="list" role="list">${ss.map((r) => foodRow(m, D, 's:' + r.id, r.name, '1 serving · ' + fmt(infoOf(m, D, 's:' + r.id).n.calories) + ' kcal')).join('')}</ul>`;
    if (fs.length) out += `<p class="list-head">Foods</p><ul class="list" role="list">${fs.slice(0, 8).map((f) => foodRow(m, D, 'f:' + f.id, f.name, foodSub(m, f))).join('')}</ul>`;
    if (L.remote && L.remote.length) out += `<p class="list-head">From the food database</p><ul class="list" role="list">${L.remote.map((f, i) => `<li><button type="button" class="row" data-act="d.l.remote|${i}"><span class="row-text"><span class="row-title">${esc(f.name)}</span><span class="row-sub">${fmt(f.calories)} kcal per ${f.basis} ${f.unit}${f.via ? ' · ' + esc(f.via) : ''}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('')}</ul>`;
    if (D.svc && D.svc.fooddb && q.length > 1 && !num) out += `<div class="wrow2">${btn('l.db', L.dbBusy ? 'Searching…' : 'Search food databases', 'btn--neutral', 'search', 'Search Open Food Facts and USDA for ' + L.q)}</div>`;
    if (L.notice) out += `<p class="dw-note" role="status">${esc(L.notice)}</p>`;
    const none = !num && !fs.length && !ss.length && !(L.remote || []).length;
    if (none) out += `<p class="dw-note"${wrenOk(D) ? '' : ' data-wren-why'}>Nothing called “${esc(L.q)}” yet. ${wrenOk(D) ? 'Add it as a new food:' : esc(wrenWhy(D))}</p>`;
    else if (!wrenOk(D)) out += `<p class="dw-note" data-wren-why>${esc(wrenWhy(D))}</p>`;
    return out + newRows(D);
  }
  if (L.tab === 'recent') return `<ul class="list" role="list">${D.recent.slice(0, 6).map((id) => m.food(id)).filter(Boolean).map((f) => foodRow(m, D, 'f:' + f.id, f.name, foodSub(m, f))).join('') || '<li><p class="dw-note">Foods you log will show here.</p></li>'}</ul>` + newRows(D);
  if (L.tab === 'saved') return `<ul class="list" role="list">${D.saved.map((r) => foodRow(m, D, 's:' + r.id, r.name, '1 serving · ' + fmt(infoOf(m, D, 's:' + r.id).n.calories) + ' kcal')).join('')}</ul><p class="dw-note">Saved meals are your recipes. Customise puts one on the plate so you can change it first.</p>`;
  if (L.tab === 'plan') { const miss = D.planMissing; return `<p class="dw-note">Meals from your plan that aren’t on ${dayShort(m.v.date, m.v.off).toLowerCase()} yet.</p><ul class="list" role="list">${miss.map((x) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${x.slot} · ${esc(timeText(x.time) || x.time)}</span><span class="row-sub">${esc(x.detail)} · ${fmt(x.kcal)} kcal</span></span>${btn('l.planadd|' + x.id, 'Add', 'btn--secondary', 'plus', 'Add ' + x.slot.toLowerCase() + ' to ' + dayShort(m.v.date, m.v.off).toLowerCase())}</div></li>`).join('') || '<li><p class="dw-note">Everything on your plan is already here.</p></li>'}</ul>`; }
  const v = L.numv || {}, fld = (n, lab, u, mode) => `<label class="field"><span class="field-label">${lab}</span><span class="input-wrap"><input class="input" name="${n}" inputmode="${mode}" value="${esc(v[n] || '')}" placeholder="0"><span class="affix">${u}</span></span></label>`;
  return `<form data-form="num" class="dw-fields"><label class="field full"><span class="field-label">Name (optional)</span><input class="input" name="n" value="${esc(v.n || '')}" placeholder="Cake at work" autocomplete="off"></label>${fld('k', 'Calories', 'kcal', 'numeric')}${fld('p', 'Protein', 'g', 'decimal')}${fld('sf', 'Saturated fat', 'g', 'decimal')}${fld('su', 'Sugar', 'g', 'decimal')}<div class="chips full" role="group" aria-label="Quick calories">${[100, 200, 300, 500].map((k) => `<button type="button" class="chip" data-act="d.l.preset|${k}">${k} kcal</button>`).join('')}</div><button type="submit" class="btn btn--primary full">${ic('check', 'icon--s')}Log it</button></form>`;
}
export function plateTray(m, D) {
  if (!D.plate.length) return ''; const n = sum(m.S, D.plate.map((p) => ({ foodId: p.foodId, qty: p.qty, unit: m.food(p.foodId).unit })));
  return `<div class="dw-tray"><div class="t"><b>Plate · ${D.plate.length} item${D.plate.length > 1 ? 's' : ''}</b><span>${fmt(n.calories)} kcal · ${fmt(n.protein)} g protein</span></div><p class="wsub">${D.plate.map((p) => esc(m.food(p.foodId).name) + ' ' + amt(m.food(p.foodId), p.qty)).join(' · ')}</p><label class="toggle-row"><span>Also save as a meal</span><input type="checkbox" class="toggle" role="switch" data-act="d.l.psave"${D.plateSave ? ' checked' : ''}></label>${D.plateSave ? `<input class="input mini-input" data-pname aria-label="Meal name" placeholder="Name, for example Lunch bowl" value="${esc(D.plateName)}">` : ''}<div class="wrow2">${btn('l.pclear', 'Clear', 'btn--neutral')}${btn('l.plog', 'Log plate', 'btn--primary', 'check', 'Log the plate, ' + fmt(n.calories) + ' kcal')}</div></div>`;
}
export function log(m, D) {
  const L = D.log; if (L.view === 'new') return neu(m, D);
  const tgt = L.target && m.entryOf(L.target), row = tgt && m.v.rows.find((r) => r.id === tgt.id), nm = row ? (row.extra ? row.name : row.slot) : '';
  const title = L.mode === 'replace' ? 'Instead of ' + nm.toLowerCase() : L.mode === 'add' ? 'Add to ' + nm.toLowerCase() : 'Log food', sub = L.mode === 'replace' ? nm + ' will be marked replaced' : L.mode === 'add' ? esc(row ? row.name : '') : dayLong(m.v.date);
  const fr = L.mode === 'log' ? `<div class="chips" role="radiogroup" aria-label="Log as">${['Extra'].concat(m.v.planned.map((e) => e.slot)).map((x) => `<button type="button" class="chip" role="radio" aria-checked="${L.slot === x}" data-act="d.l.for|${x}" aria-label="${x === 'Extra' ? 'Log as an extra snack' : 'Log with ' + x.toLowerCase()}">${x}</button>`).join('')}</div>` : '';
  const b = fr + `<div class="input-wrap"><svg class="icon icon--s lead" aria-hidden="true"><use href="#i-search"/></svg><input class="input" data-lq autocomplete="off" aria-label="Search foods and meals" placeholder="Search, or type 250 kcal" value="${esc(L.q || '')}"></div>` +
    (L.q ? '' : `<div class="seg seg--block" role="radiogroup" aria-label="Lists">${TABS.filter((t) => (L.mode === 'log' || t[0] !== 'plan') && !(L.mode === 'add' && t[0] === 'num')).map((t) => `<button type="button" role="radio" aria-checked="${L.tab === t[0]}" data-act="d.l.tab|${t[0]}">${t[1]}</button>`).join('')}</div>`) + `<div data-lregion>${logList(m, D)}</div>`;
  return { t: title, sub, b, f: plateTray(m, D), detent: 'large', back: L.mode === 'log' ? null : 'l.back', allergyBanner: !m.v.allergensAnswered };
}
export function check(m, D) {
  const c = D.check, red = c.level === 'red' || c.level === 'unanswered', main = c.level === 'unanswered' ? [{ bold: 'Your allergies are not set.', rest: 'Answer the allergy question so we can check this.' }] : c.lines;
  const b = `<div class="sheet-body su-acb"></div>`.replace('<div class="sheet-body su-acb"></div>', '') + `<div class="su-acb"><div class="su-prod"><b>${esc(c.product)}</b></div>${main.map((l) => `<div class="su-al su-al--${l.level === 'amber' ? 'amber' : 'red'}" role="alert">${ic(l.level === 'amber' ? 'triangle-alert' : 'circle-alert')}<span><b>${esc(l.bold)}</b> ${esc(l.rest)}</span></div>`).join('')}${c.hint ? `<p class="su-hint su-hint--red"><span>${esc(c.hint)}</span></p>` : ''}${c.source ? `<p class="su-src">${ic('info', 'icon--s')}<span>${esc(c.source)}</span></p>` : ''}</div>`;
  return { t: 'Before you eat', sub: red ? '' : 'Check this first', b, f: `<button type="button" class="btn btn--primary" data-act="d.c.safe">${esc(c.primary)}</button><button type="button" class="btn btn--secondary" data-act="d.c.anyway">${esc(c.secondary)}</button>` };
}
// ---------- New food ----------
const finder = (txt, tall) => `<div class="dw-finder" aria-label="Camera"><div class="fr"${tall ? ' style="height:64%;width:52%"' : ''}><span class="ln"></span></div><p>${txt}</p></div>`;
const errBox = (e) => `<div class="su-al su-al--amber" role="alert">${ic('triangle-alert')}<span><b>${esc(e.say)}</b>${e.fallback === 'manual' ? ' You can add it by hand.' : ''}</span></div><div class="wrow2">${e.retry ? btn('l.retry', 'Try again', 'btn--neutral', 'refresh-cw') : ''}${btn('l.manual', 'Add by numbers', 'btn--neutral', 'pencil')}</div>`;
// Add it yourself (launch check 2026-12-26: never a dead end when search finds nothing or is off): a name, per 100 g or per serving, calories and macros;
// saved to your foods (engine foods.save, source manual), then logged if you like. The name starts as what was typed in search.
const OWN = [['k', 'Calories', 'kcal', 'numeric'], ['p', 'Protein', 'g', 'decimal'], ['c', 'Carbs', 'g', 'decimal'], ['f', 'Fat', 'g', 'decimal']];
function ownFood(L) {
  const o = L.own || {}, per = o.per === 'serving' ? 'serving' : '100';
  const fld = ([k, lab, u, mode]) => `<label class="field"><span class="field-label">${lab}</span><span class="input-wrap"><input class="input" data-own="${k}" inputmode="${mode}" value="${esc(o[k] || '')}" placeholder="0"><span class="affix">${u}</span></span></label>`;
  const b = `<form data-form="own" class="dw-fields"><label class="field full"><span class="field-label">Name</span><input class="input" data-own="n" value="${esc(o.n || '')}" placeholder="Banana bread" autocomplete="off"></label>` +
    (o.wren ? `<p class="dw-note full"><span class="dw-ai">${ic('sparkles')}Wren’s estimate</span>${o.via ? ' · ' + esc(o.via) : ''} · check it</p>` : '') +
    `<div class="seg seg--block full" role="radiogroup" aria-label="Amounts per">${[['100', 'Per 100 g'], ['serving', 'Per serving']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${per === k}" data-act="d.l.oper|${k}">${l}</button>`).join('')}</div>` +
    OWN.map(fld).join('') + (L.notice ? `<p class="dw-note full" role="status">${esc(L.notice)}</p>` : '') + '</form>';
  return { t: o.wren ? 'Ask Wren' : 'Add it yourself', sub: 'New food · saved to your foods', b, f: btn('l.osave|0', 'Save only', 'btn--neutral') + btn('l.osave|1', 'Save and log', 'btn--primary', 'check'), back: 'l.nback', detent: 'large' };
}
export const ownOf = (o = {}) => { const n = (v) => Math.max(0, parseFloat(String(v || '').replace(',', '.')) || 0), name = String(o.n || '').trim().slice(0, 80), serv = o.per === 'serving';
  if (!name) return { error: 'Add a name' }; if (String(o.k || '').trim() === '' || !Number.isFinite(parseFloat(String(o.k).replace(',', '.')))) return { error: 'Add the calories' };
  return { food: { name, unit: serv ? 'serving' : 'g', basis: serv ? 1 : 100, defaultQty: serv ? 1 : 100, calories: n(o.k), protein: n(o.p), carbs: n(o.c), fat: n(o.f), source: o.wren ? 'estimate' : 'manual' } }; };
export function neu(m, D) {
  const L = D.log, mode = L.nf, items = L.found, titles = { wren: 'Ask Wren', own: 'Add it yourself', scan: 'Scan a barcode', label: 'Photo of a label', dish: 'Restaurant dish', photo: 'Photo of your meal', voice: 'Say what you ate', search: 'Food from the database' }; let body = '', foot = '';
  const off = (k) => (D.svc && D.svc[k] === false && !(k === 'barcode' && (D.svc.fooddb || D.svc.offbarcode)) ? `<p class="dw-note" role="status">This is switched off. It turns on in Outside services when the server has its key.</p><div class="wrow2">${btn('l.manual', 'Add by numbers', 'btn--neutral', 'pencil')}${btn('sheet|services', 'Outside services', 'btn--neutral', 'settings')}</div>` : '');
  if (mode === 'own' && !items) return ownFood(L);
  if (!items) {
    if (L.busy) body = `<p class="dw-note" role="status">${ic('refresh-cw', 'icon--s')} Working on it…</p>`;
    else if (L.err) body = errBox(L.err);
    else if (mode === 'scan') body = off('barcode') || `${finder('Hold the barcode inside the frame')}${L.camMsg ? `<p class="dw-note" role="status">${esc(L.camMsg)}</p>` : ''}<p class="dw-note">Or type the number from under the bars.</p><input class="input" data-code aria-label="Barcode number" inputmode="numeric" placeholder="Barcode number" value="${esc(L.code || '')}">`, foot = off('barcode') ? '' : btn('l.lookup', 'Look up', 'btn--primary', 'search');
    else if (mode === 'label') body = off('photo') || `${finder('Fit the nutrition table in the frame', 1)}<label class="btn btn--neutral">${ic('camera')}Take or choose a photo<input type="file" accept="image/*" capture="environment" data-file hidden></label>`;
    else if (mode === 'photo') body = off('photo') || `${finder('Put the whole plate in the frame', 1)}<label class="btn btn--primary">${ic('camera')}Take or choose a photo<input type="file" accept="image/*" capture="environment" data-file hidden></label><p class="dw-note">Photos give an estimate. We cannot see allergens in a photo.</p>`;
    else if (mode === 'dish') body = `<label class="field"><span class="field-label">What did you eat, and where?</span><input class="input" data-aiq value="${esc(L.aiq || '')}" placeholder="Pad thai at a Thai restaurant" autocomplete="off"></label><p class="dw-note"><span class="dw-ai">${ic('sparkles')}AI from your Diet app</span> · an estimate you can change before saving. Allergens are unknown for restaurant food.</p>${off('voice') || btn('l.dish', 'Estimate', 'btn--primary', 'sparkles')}`;
    else if (mode === 'voice') body = off('voice') || `<label class="field"><span class="field-label">Say it, or type it</span><input class="input" data-voice value="${esc(L.said || '')}" placeholder="Two eggs on toast and a coffee" autocomplete="off"></label><div class="wrow2">${D.canSpeak ? btn('l.speak', L.listening ? 'Listening…' : 'Speak', 'btn--neutral', 'mic') : '<span class="wsub">Your keyboard’s microphone also works here.</span>'}${btn('l.say', 'Find the foods', 'btn--primary', 'search')}</div>`;
  } else {
    const one = items.length === 1, f = items[0], q = L.amt != null ? L.amt : f.defaultQty || f.basis, k = f.basis ? q / f.basis : 1, fm = (x) => fmt(x * k);
    body = one ? `<div class="dw-result"><div><h4>${esc(f.name)}</h4><p class="wsub">${esc(f.via || '')}${f.source === 'photo' || f.source === 'restaurant' ? ' · check it if you can' : ''}</p></div><div class="dw-vals">${[['calories', 'kcal'], ['protein', 'protein g'], ['carbs', 'carbs g'], ['fat', 'fat g'], ['satFat', 'sat fat g'], ['sugar', 'sugar g']].map((x) => `<div><b>${fm(f[x[0]])}</b><span>${x[1]}</span></div>`).join('')}</div><div class="dw-amtrow"><span class="wsub">Amount</span><div class="stepper" role="group" aria-label="Amount"><button type="button" data-act="d.l.namt|-1" aria-label="Less">${ic('minus')}</button><output>${amt(f, q)}</output><button type="button" data-act="d.l.namt|1" aria-label="More">${ic('plus')}</button></div></div></div>`
      : `<p class="list-head">${items.length} items${L.heard ? ' · heard “' + esc(L.heard) + '”' : ''}</p><ul class="list">${items.map((x, i) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${fmt(x.calories * (x.defaultQty || x.basis) / x.basis)} kcal${(x.mayContain || []).length ? ' · may contain ' + esc(x.mayContain.join(', ')) : ''}</span></span><span class="stepper" role="group" aria-label="Amount of ${esc(x.name)}"><button type="button" data-act="d.l.iamt|${i}|-1" aria-label="Less ${esc(x.name)}">${ic('minus')}</button><output>${amt(x, x.defaultQty || x.basis)}</output><button type="button" data-act="d.l.iamt|${i}|1" aria-label="More ${esc(x.name)}">${ic('plus')}</button></span><button type="button" class="icon-btn" data-act="d.l.nrm|${i}" aria-label="Remove ${esc(x.name)}">${ic('x')}</button></div></li>`).join('')}</ul><p class="dw-note">These are estimates. Set each amount, remove what is wrong, then save. Nothing is saved until you do.</p>`;
    foot = btn('l.nsave|0', 'Save only', 'btn--neutral') + btn('l.nsave|1', 'Save and log', 'btn--primary', 'check');
  }
  return { t: titles[mode], sub: 'New food · saved to your foods', b: body, f: foot, back: 'l.nback', detent: 'large' };
}
