// Library sheets: swap for a like-for-like exercise, browse and search the library, how-to and pictures, equipment profile.
import { demo } from './demos.js';
import { EQUIPMENT, PRESETS } from './library.js';
import { ic, esc, btn } from './html.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const row = (x, lib, act) => `<li><button type="button" class="row" data-act="${act}|${esc(x.id)}"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(lib.label(x))}</span></span><span class="row-trail">${ic('chevron-right')}</span></button></li>`;
export function pick(m, D) {
  const e = m.curEx(), lib = D.lib, cur = e && lib.match(e.name), alt = cur ? lib.alternatives(cur, D.eq) : [];
  const b = !e ? '<p class="wsub">Nothing to swap today.</p>' : `<p class="wsub" style="font-size:var(--type-subhead-size)">Instead of <b>${esc(e.name)}</b>. Same sets and reps.</p>` +
    (alt.length ? `<ul class="list grp">${alt.map((x) => row(x, lib, 't.pick.go').replace('t.pick.go|', 't.pick.go|')).join('')}</ul>` : `<p class="wsub">${cur ? 'No like-for-like move fits your equipment. Add equipment or browse the library.' : 'This exercise is not in the library yet. Browse the library to pick one.'}</p>`);
  return { t: 'Swap exercise', sub: e ? e.name : '', b, f: btn('sheet|library', 'Browse all exercises', 'btn--neutral btn--block', 'search') + btn('sheet|equipment', 'My equipment', 'btn--plain btn--block', 'dumbbell') };
}
export function library(m, D) {
  const lib = D.lib, res = lib.search(D.lq || '', { muscle: D.lmu || null, equipment: D.lmine ? D.eq : null });
  const chips = lib.muscles.map((x) => `<button type="button" class="chip" role="radio" aria-checked="${D.lmu === x}" data-act="t.lib.mu|${esc(x)}">${esc(cap(x))}</button>`).join('');
  const b = `<div class="fld"><label for="lb-q">Search ${lib.size} exercises</label><div class="input-wrap"><input class="input" id="lb-q" type="search" autocomplete="off" value="${esc(D.lq || '')}" placeholder="Name or muscle" data-chg="lib|q"></div></div>` +
    `<div class="chips" role="radiogroup" aria-label="Muscle">${chips}</div><div class="wrow2" style="flex-wrap:wrap">${btn('lib.go', 'Search', 'btn--primary', 'search')}${btn('lib.mine', D.lmine ? 'Showing my equipment' : 'Only my equipment', D.lmine ? 'btn--neutral' : 'btn--plain', 'dumbbell')}</div>` +
    `<p class="lh"><span>Results</span><span>${res.length}${res.length === 30 ? '+' : ''}</span></p>` + (res.length ? `<ul class="list grp">${res.map((x) => row(x, lib, 't.lib.open')).join('')}</ul>` : '<p class="wsub">Nothing matches. Try one word, or clear the muscle.</p>');
  return { t: 'Exercise library', sub: 'How to do it, and what to swap in', b, f: '' };
}
export function exinfo(m, D) {
  const lib = D.lib, x = lib.get(D.lsel), e = m.curEx(); if (!x) return { t: 'Exercise', sub: '', b: '<p class="wsub">Not found.</p>', f: '' };
  const imgs = lib.imageUrls(x, D.media);
  const pics = imgs.length ? `<div class="exfig">${imgs.map((u, i) => `<img src="${esc(u)}" alt="${esc(x.name)}, position ${i + 1}" loading="lazy" referrerpolicy="no-referrer" width="160" height="160">`).join('')}</div>`
    : `<p class="tip" style="padding:0">${ic('image')}<span>Pictures are off.</span></p><a class="btn btn--neutral" href="#settings?p=${encodeURIComponent('app:training')}&row=media">${ic('settings', 'icon--s')}Picture settings</a>`;      // one home for the switch (A16)
  const fig = demo(x.name, 180) || (e && x.id === (lib.match(e.name) || {}).id ? demo(e.name, 180) : '');      // our own moving figure (demos.js), before any web picture
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">${esc(lib.label(x))} · ${esc(cap(x.level))}${x.mechanic ? ' · ' + esc(x.mechanic) : ''}</p>${fig ? `<div class="trdemo-box">${fig}</div>` : ''}${pics}` +
    `<p class="lh">How to</p><p class="how">${esc(x.how)}</p>` + (x.secondary.length ? `<p class="wsub">Also works: ${esc(x.secondary.map(cap).join(', '))}</p>` : '');
  return { t: x.name, sub: lib.label(x), b, f: (e ? btn('pick.go|' + x.id, 'Swap in for ' + esc(e.name), 'btn--primary btn--block', 'arrow-left-right') : '') + btn('lib.add|' + x.id, 'Add to today', 'btn--neutral btn--block', 'plus') };
}
export function equipment(m, D) {
  const own = new Set(D.eq), on = (k) => own.has(k);
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">Swaps use only these.</p><div class="wrow2" style="flex-wrap:wrap">${btn('eq.p|gym', 'Full gym', 'btn--neutral')}${btn('eq.p|home', 'Home', 'btn--neutral')}${btn('eq.p|none', 'No equipment', 'btn--neutral')}</div>` +
    `<ul class="list grp">${EQUIPMENT.map(([k, n]) => `<li><label class="row"><span class="row-text"><span class="row-title">${n}</span></span><input type="checkbox" class="toggle" role="switch" ${on(k) ? 'checked ' : ''}data-act="t.eq.t|${esc(k)}" aria-label="${n}"></label></li>`).join('')}</ul>` +
    `<p class="lh">Pictures</p><ul class="list grp"><li><a class="row" href="#settings?p=${encodeURIComponent('app:training')}&row=media"><span class="row-text"><span class="row-title">Exercise pictures</span><span class="row-sub">${D.media ? 'On' : 'Off'} · in Training settings</span></span>${ic('chevron-right', 'icon--s')}</a></li></ul>`;
  return { t: 'My equipment', sub: own.size + ' kinds', b, f: '' };
}
