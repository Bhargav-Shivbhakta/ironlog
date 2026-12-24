// The sheets for drinks, friends and the year (sheets.js holds the approved ones). Each returns {t, sub, b, f}.
import { ic, esc, btn, ibtn } from './html.js';
import { fmt, litres } from '../../engines/water/units.js';
import { dshort } from './views-core.js';
import { GROUPS } from '../../engines/water/drinks.js';

const big = (v, ml) => fmt(v.w, ml);
const about = (x) => [x.caf ? `about ${x.caf} mg caffeine` : '', x.kcal ? `${x.kcal} kcal` : '', x.na >= 20 ? `sodium ${x.na} mg` : '', x.k >= 20 ? `potassium ${x.k} mg` : ''].filter(Boolean).join(' · ');
// about 150 drinks: grouped in the picker (own drinks first, then the groups of engines/water/drinks.js)
const optsOf = (v, D) => { const o = (d) => `<option value="${esc(d.id)}"${d.id === D.drink ? ' selected' : ''}>${esc(d.name)}</option>`, own = v.drinks.filter((d) => !d.g); return (own.length ? `<optgroup label="My drinks">${own.map(o).join('')}</optgroup>` : '') + GROUPS.map(([g, l]) => { const ds = v.drinks.filter((d) => d.g === g); return ds.length ? `<optgroup label="${esc(l)}">${ds.map(o).join('')}</optgroup>` : ''; }).join(''); };
// in the Custom amount sheet: the one-tap drinks, and which drink the amount below is
export function drinkPick(v, D) {
  return (v.quick.length ? `<div class="chips" role="group" aria-label="Log a drink now">${v.quick.map((d) => `<button type="button" class="chip" data-act="wt.quick|${esc(d.id)}" aria-label="Log ${esc(d.name)}, ${big(v, d.ml)}">${esc(d.name)} ${big(v, d.ml)}</button>`).join('')}</div>` : '') +
    `<div class="frow"><label class="lab" for="wt-drink">Drink</label><select class="input" id="wt-drink" data-bind="cu.drink">${optsOf(v, D)}</select></div>`;
}
export function drinkNote(v, D) {
  const d = v.drinks.find((x) => x.id === D.drink), ml = +D.cu || 0; if (!d || d.id === 'water' || !ml) return '';
  return [d.pct < 100 ? `Counts as ${big(v, Math.round(ml * d.pct / 100))}` : '', about({ caf: Math.round(d.caf * ml / 100), kcal: Math.round(d.kcal * ml / 100), na: Math.round((d.na || 0) * ml / 100), k: Math.round((d.k || 0) * ml / 100) })].filter(Boolean).join(' · ');
}
const person = (v, r, pokable) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(r.me ? 'You' : r.name)}</span><span class="row-sub">${r.hits} day${r.hits === 1 ? '' : 's'} at goal · ${r.today}% today</span></span>` +
  (pokable && !r.me ? `<button type="button" class="btn btn--secondary btn--s" data-act="wt.poke|${esc(r.uid)}~${esc(r.where === 'home' ? '' : r.where)}" aria-label="Poke ${esc(r.name)}">Poke</button>` : '') + '</div></li>';
export function friends(v, D) {
  const b = D.board;
  if (!b) return { t: 'Friends', sub: '', b: '<p class="wsub">Loading</p>' };
  const home = b.home.length ? `<p class="wsec">Household</p><ul class="list" role="list">${b.home.map((r) => person(v, r, true)).join('')}</ul>` : '';
  const groups = b.groups.map((g) => `<p class="wsec">${esc(g.name)}${g.role === 'owner' ? '' : ` · ${g.target} days a week`}</p><ul class="list" role="list">${g.rows.map((r) => person(v, r, true)).join('')}</ul>` +
    `<div class="wrow2">${g.role === 'owner' ? ibtn(`wt.ftarget|${esc(g.cid)}~${g.target - 1}`, 'minus', `${g.name}: one day fewer`) + `<span class="wsub">Goal: ${g.target} days</span>` + ibtn(`wt.ftarget|${esc(g.cid)}~${g.target + 1}`, 'plus', `${g.name}: one day more`) : ''}${btn('wt.finvite|' + esc(g.cid), 'Invite', 'btn--secondary', 'user-plus', 'Invite someone to ' + g.name)}${btn('wt.fleave|' + esc(g.cid), g.role === 'owner' ? 'Close group' : 'Leave', 'btn--plain', null, (g.role === 'owner' ? 'Close ' : 'Leave ') + g.name)}</div>` +
    (D.code && D.code.cid === g.cid ? `<p class="wsub" role="status">Invite code <b>${esc(D.code.code)}</b></p>` : '')).join('');
  const join = !b.canGroup ? '<p class="wsub">Groups need a connection</p>' :
    `<p class="wsec">Groups</p><p class="wsub">A group sees your name, your percent of goal each day and pokes. Never amounts or drinks.</p>` +
    `<label class="row"><span class="row-text"><span class="row-title">I am 16 or older</span></span><input type="checkbox" class="toggle" role="switch" data-act="wt.fage"${D.age ? ' checked' : ''}></label>` +
    `<div class="frow"><label class="lab" for="wt-gname">New group</label><div class="setname"><input class="input" id="wt-gname" data-bind="f.name" maxlength="40" value="${esc(D.fname || '')}" placeholder="Name">${btn('wt.fcreate', 'Create', 'btn--primary')}</div></div>` +
    `<div class="frow"><label class="lab" for="wt-gcode">Join with a code</label><div class="setname"><input class="input" id="wt-gcode" data-bind="f.code" autocomplete="off" value="${esc(D.fcode || '')}">${btn('wt.fjoin', 'Join', 'btn--secondary')}</div></div>`;
  return { t: 'Friends', sub: `Since Monday ${dshort(b.from)}`, b: home + groups + join };
}
export function year(v, D) {
  const y = D.year; if (!y) return { t: 'This year', sub: '', b: '<p class="wsub">Loading</p>' };
  return { t: String(y.year), sub: 'So far', b: y.logged ? `<div class="stats3"><div><b>${litres(y.ml)} L</b><span>in all</span></div><div><b>${y.hit} / ${y.logged}</b><span>days at goal</span></div><div><b>${y.best}</b><span>best streak</span></div></div>` +
    `<p class="wsec">Drinks</p><ul class="list" role="list">${y.drinks.map((d) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(d.name)}</span></span><span class="row-trail">${big(v, d.vol)}</span></div></li>`).join('')}</ul>` : '<p class="wsub">No drinks logged yet</p>' };
}
// Your drinks and the person's data (the caffeine limit and the days a week are rows of Settings › Water)
export function moreSettings(v, D) {
  const w = v.w, own = w.drinks || [], n = D.own || {};
  const field = (k, label, val, mode = 'numeric') => `<div class="frow"><label class="lab" for="wt-o-${k}">${label}</label><input class="input" id="wt-o-${k}" data-bind="own.${k}" inputmode="${mode}" autocomplete="off" value="${esc(val ?? '')}"></div>`;
  return `<div class="frow"><span class="lab">Your drinks</span></div>` + (own.length ? `<ul class="list" role="list">${own.map((d) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(d.name)}</span><span class="row-sub">${[big(v, d.ml), `counts ${d.pct}%`, about(d)].filter(Boolean).join(' · ')}</span></span>${ibtn('wt.drm|' + esc(d.id), 'trash-2', 'Remove ' + d.name)}</div></li>`).join('')}</ul>` : '') +
    field('name', 'Name of a new drink', n.name, 'text') + field('ml', 'Usual size, ml', n.ml ?? 250) + field('pct', 'Counts as water, %', n.pct ?? 100) + field('caf', 'Caffeine mg in 100 ml', n.caf ?? 0) +
    `<div class="wrow2">${btn('wt.dnew', 'Add drink', 'btn--secondary', 'plus')}</div>` +
    `<div class="frow"><span class="lab">Your data</span></div><div class="wrow2">${btn('wt.export', 'Backup', 'btn--secondary', 'download', 'Save a backup file')}${btn('wt.csv', 'Spreadsheet', 'btn--secondary', 'download', 'Export drinks as a spreadsheet')}` +
    `<label class="btn btn--s btn--secondary" for="wt-imp">${ic('upload', 'icon--s')}Restore</label><input id="wt-imp" class="sr-only" type="file" accept="application/json,.json" data-bind="imp" aria-label="Restore from a backup file"></div>`;
}
