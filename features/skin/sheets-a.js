// The widget's sheets, from the approved mockup (design/widgets/skin.html): step, routine (any of the last 7 days), tonight's check-in, weekly check-in, products.
// Each returns {t: title, sub, b: body html, f: footer html}. Same words and controls as the mockup; the data is the model's.
import { ic, esc, btn, tk, seg, stepper, mmss, plural } from './html.js';
import { stepRow, feelSeg, reactChips, weeklyMoment, prodLine } from './widget-views.js';
import { map56 } from './progress-views.js';
import { longDate, dayWord } from './model-core.js';
import { BRAND } from '../../core/brand.js';

const FREQ = { daily: 'Every day', alt: 'Alternate nights', every: 'Every few days', weekdays: 'Some days a week', cycle: 'A repeating cycle', dates: 'On set dates' };
export function step(m, D) {
  const f = m.find(D.step); if (!f) return { t: 'Step', b: '<p class="prose">This step is no longer in the routine.</p>' };
  const x = f.step, sec = f.sec, p = x.product ? m.prodOf(x.product) : null, on = x.done, t = m.S.timer, mine = t && t.prev === x.id;
  const tim = x.wait ? `<div class="sgroup"><h4>Wait before the next step</h4><div class="timer"><span class="tbig"${mine ? ' data-tleft' : ''}>${mine ? mmss(m.tleft()) : mmss(x.wait * 60)}</span><div class="btnrow">${mine ? btn('timer|' + t.id, t.run ? 'Pause' : 'Resume', 'btn--secondary', t.run ? 'pause' : 'play') + btn('treset|' + x.id, 'Reset', 'btn--neutral', 'refresh-cw') : btn('timer|' + x.id, 'Start ' + x.wait + '-min wait', 'btn--secondary', 'timer')}</div></div><p class="prose-2">Starts by itself when you tick this step. Keep ${BRAND.name} open, or you’ll get a reminder.</p></div>` : '';
  const prod = p ? `<div class="sgroup"><h4>Product</h4><div class="sbox" style="padding:12px 14px">${prodLine(m, p).replace('class="prod"', 'class="prod prod--flat"')}${p.pct <= 30 ? '' : `<div class="btnrow" style="margin-top:8px">${btn('refill|' + p.id, 'Refilled', 'btn--neutral', 'refresh-cw')}</div>`}</div></div>` : '';
  return { t: esc(x.name), sub: esc(sec.name) + (x.amount ? ' · ' + esc(x.amount) : '') + (x.optional ? ' · optional' : ''),
    b: (x.how ? `<p class="prose">${esc(x.how)}</p>` : '') + `<div class="kv" style="--n:3"><div><small>Amount</small><b class="kv-t">${esc(x.amount || '—')}</b></div><div><small>How often</small><b class="kv-t">${esc(x.freqLabel || FREQ[(x.freq || {}).t || 'daily'])}</b></div><div><small>Today</small><b class="kv-t">${x.due ? (on ? 'Done' : 'Due') : 'Not due'}</b></div></div>` + (x.note ? `<p class="prose-2">${esc(x.note)}.</p>` : '') + tim + prod,
    f: x.due ? (on ? `<button type="button" class="btn btn--neutral btn--block" data-act="k.tick|${esc(x.id)}~0">${ic('check', 'icon--s')}<span>Done · tap to untick</span></button>` : `<button type="button" class="btn btn--primary btn--block" data-act="k.tick|${esc(x.id)}~0">${ic('check', 'icon--s')}<span>Mark done</span></button>`) : `<p class="prose-2">Not due today. ${esc(x.note || '')}.</p>` };
}
// rating gap 5: the steps of this routine, out of the usual layering, can be put in order with one tap (Undo puts them back)
function layerLine(m, sec) {
  const o = m.E.layerOf ? m.E.layerOf(sec.key) : null; if (!o || !o.changed) return '';
  return `<div class="notice-row sk-layer">${ic('list-ordered')}<span class="grow">Usual order: thinnest first, sunscreen last</span>${btn('xlayer|' + sec.key, 'Put in order', 'btn--secondary')}</div>`;
}
export function routine(m) {
  const S = m.S, off = S.off, day = S.days[off] || S.days[0], sec = day.sections.find((s) => s.key === S.rsec) || day.sections[0], date = m.dateOf(off), c = day.completion, comp = c.total > 0 && c.done === c.total;
  // any date: the arrows, the date field, and Today to come back (the live day picker)
  const nav = `<div class="daynav"><button type="button" class="icon-btn icon-btn--tinted" data-act="k.day|-1" aria-label="Previous day">${ic('chevron-left')}</button><div class="dn-t"><b>${dayWord(date)}</b><small>${esc(longDate(date).replace(/^\w+ /, ''))}${comp ? ' · complete' : ''}</small></div><button type="button" class="icon-btn icon-btn--tinted" data-act="k.day|1" aria-label="Next day">${ic('chevron-right')}</button></div>` +
    `<div class="sk-jump"><label for="sk-day">Go to date</label><input class="input" type="date" id="sk-day" value="${date}" data-chg="goto">${off !== 0 ? '<button type="button" class="btn btn--secondary btn--s" data-act="k.day|0">Today</button>' : ''}</div>`;
  if (!sec) return { t: 'Routine', sub: longDate(date), b: nav + '<p class="prose">Nothing is planned on this day.</p>' };
  const r = m.req(sec), dn = m.doneN(sec), due = sec.steps.filter((x) => x.due), all = due.length && due.every((x) => x.done);
  return { t: 'Routine', sub: (off === 0 ? 'Today, ' : '') + longDate(date),
    b: nav + seg('rsec', day.sections.map((s) => [s.key, s.name]), sec.key, 'Routine section', 'seg--fill') +
    `<div class="sgroup"><div class="wrow"><h4 class="grow">${esc(sec.name)} · ${dn} of ${r.length} done</h4>${btn('all|' + sec.key + '~' + off, all ? 'Untick all' : 'Tick all', 'btn--plain', 'list-checks', ' style="margin:-8px -12px"')}</div><div class="sbox">${sec.steps.map((x) => stepRow(m, x, off, { notes: true })).join('')}</div>${layerLine(m, sec)}</div>` +
    `<div class="kv" style="--n:2"><div><small>Streak</small><b>${plural(S.stats.streakShown, 'day')}</b></div><div><small>Days complete, last 90</small><b>${S.stats.days90}</b></div></div>` + map56(S.stats.heat) };
}
export function tonight(m) {
  const n = m.S.night;
  return { t: 'Tonight’s check-in', sub: esc(longDate(m.today())) + ' · saves as you go',
    b: `<div class="sgroup"><h4>How does your skin feel?</h4>${feelSeg(m)}</div><div class="wrow"><div class="grow"><p class="wq">Spots today</p>${n.carried ? '<p class="wsub">Same as your last count</p>' : ''}</div>${stepper('pim', n.spots, 'Spots today')}</div>` +
    `<div class="sgroup"><h4>Reaction <small>· pick any</small></h4>${reactChips(m)}</div>` + (m.concerning ? `<div class="notice notice--warn" role="status">${ic('triangle-alert')}<div class="notice-text"><p>Burning, redness, peeling or anything else new: stop the new product and ask a doctor or pharmacist. Not a dermatologist. General guidance, not medical advice.</p></div></div>` : '') +
    `<div class="sgroup"><h4><label for="sk-note">One observation</label></h4><textarea class="input" id="sk-note" data-chg="note" placeholder="For example: less tight after the new moisturiser">${esc(n.note)}</textarea></div>` +
    `<label class="toggle-row"><span>Face photos taken today<small class="wsub" style="display:block">Same light, same place each time</small></span><input type="checkbox" class="toggle" role="switch" data-chg="photos"${n.photos ? ' checked' : ''}></label>` + weeklyMoment(m),
    f: '<button type="button" class="btn btn--primary btn--block" data-act="k.close">Done</button>' };
}
export function weekly(m) {
  const d = m.S.wdraft, w = m.S.weekly, t = m.S.wtext || {}, spots = d.spots || 0;
  return { t: 'Weekly check-in', sub: 'Same conditions each Sunday',
    b: `<div class="kv" style="--n:3"><div><small>Routine</small><b>${d.done} of ${d.planned}</b><small>days complete</small></div><div><small>Skin felt</small><b>${d.better} better</b><small>of ${d.nights} nights</small></div><div><small>Weight</small><b>${d.weight != null ? esc(d.weight) + ' kg' : '—'}</b><small>${d.weight != null ? 'from Training' : 'not logged'}</small></div></div>` +
    `<div class="wrow"><div class="grow"><p class="wq">Active spots</p>${d.lastSpots != null ? `<p class="wsub">Last week: ${d.lastSpots}</p>` : ''}</div>${stepper('wpim', spots, 'Active spots')}</div>` +
    `<div class="sgroup"><h4><label for="sk-imp">What improved?</label></h4><textarea class="input" id="sk-imp" data-chg="wtext|improved" placeholder="Texture, redness, how it feels in the morning">${esc(t.improved != null ? t.improved : w ? w.improved : '')}</textarea></div>` +
    `<div class="sgroup"><h4><label for="sk-unc">What got uncomfortable?</label></h4><textarea class="input" id="sk-unc" data-chg="wtext|unc" placeholder="Dryness, stinging, a product to pause">${esc(t.unc != null ? t.unc : w ? w.unc : '')}</textarea></div>`,
    f: `<button type="button" class="btn ${w ? 'btn--neutral' : 'btn--primary'} btn--block" data-act="k.wsave">${ic('check', 'icon--s')}<span>${w ? 'Saved · tap to save again' : 'Save check-in'}</span></button>` };
}
export function products(m) {
  const low = m.low(), uns = low.filter((p) => !p.sentToGrocery), ps = m.S.shelf.slice().sort((a, b) => a.pct - b.pct);
  return { t: 'Products', sub: low.length ? low.length + ' running low' : 'Everything is stocked',
    b: (uns.length ? `<div class="moment">${ic('shopping-basket')}<span class="mt"><b>${uns.length} to buy</b><small>${uns.map((p) => esc(p.name)).join(', ')}</small></span>${btn('sendall', 'Send all', 'btn--primary')}</div>` : '') +
    (ps.length ? `<div class="sgroup"><h4>By what’s left</h4><div class="sbox prods">${ps.map((p) => prodLine(m, p)).join('')}</div></div><p class="prose-2">Stock goes down a little each time you tick a step, and goes back up when you untick it.</p>` : '<p class="prose">No products yet. Add one from the Shelf.</p>') };
}
export function start(m) {
  return { t: 'Start a routine', sub: 'Pick one. You can change every step.',
    b: `<div class="sgroup">${m.goals.map((g) => `<button type="button" class="btn btn--secondary btn--block" data-act="k.begin|${g.id}" style="justify-content:flex-start;height:auto;min-height:56px;padding:10px 16px;flex-direction:column;align-items:flex-start"><b>${esc(g.name)}</b><small>${esc(g.line)}</small></button>`).join('')}</div><p class="prose-2">Not a dermatologist. General guidance, not medical advice. Patch test anything new on your inner arm first.</p>` };
}
