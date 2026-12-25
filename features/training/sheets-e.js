// Library sheets: swap for a like-for-like exercise, browse and search the library, how-to and pictures, equipment profile.
import { demo } from './demos.js';
import { EQUIPMENT, PRESETS } from './library.js';
import { ic, esc, btn } from './html.js';
import { nameOf } from './gyms.js';
import { barFor, platesFor } from './prefs.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const row = (x, lib, act) => `<li><button type="button" class="row" data-act="${act}|${esc(x.id)}"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(lib.label(x))}</span></span><span class="row-trail">${ic('chevron-right')}</span></button></li>`;
export function pick(m, D) {
  const e = m.curEx(), lib = D.lib, cur = e && lib.match(e.name), alt = cur ? lib.alternatives(cur, D.eq) : [];
  const G = D.gyms, at = G && G.list.length > 1 ? `<div class="seg seg--block" role="radiogroup" aria-label="Gym">${G.list.map((g) => `<button type="button" role="radio" aria-checked="${g.id === G.on}" data-act="t.gym|on|${esc(g.id)}">${esc(g.name)}</button>`).join('')}</div>` : '';   // with two gyms or more, the swaps follow the gym picked here
  const b = at + (!e ? '<p class="wsub">Nothing to swap today.</p>' : `<p class="wsub" style="font-size:var(--type-subhead-size)">Instead of <b>${esc(e.name)}</b>. Same sets and reps.</p>` +
    (alt.length ? `<ul class="list grp">${alt.map((x) => row(x, lib, 't.pick.go').replace('t.pick.go|', 't.pick.go|')).join('')}</ul>` : `<p class="wsub">${cur ? 'No like-for-like move fits your equipment. Add equipment or browse the library.' : 'This exercise is not in the library yet. Browse the library to pick one.'}</p>`));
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
  const b = gymsPart(m, D) + `<p class="lh">Equipment</p><p class="wsub" style="font-size:var(--type-subhead-size)">Swaps use only these.</p><div class="wrow2" style="flex-wrap:wrap">${btn('eq.p|gym', 'Full gym', 'btn--neutral')}${btn('eq.p|home', 'Home', 'btn--neutral')}${btn('eq.p|none', 'No equipment', 'btn--neutral')}</div>` +
    `<ul class="list grp">${EQUIPMENT.map(([k, n]) => `<li><label class="row"><span class="row-text"><span class="row-title">${n}</span></span><input type="checkbox" class="toggle" role="switch" ${on(k) ? 'checked ' : ''}data-act="t.eq.t|${esc(k)}" aria-label="${n}"></label></li>`).join('')}</ul>` +
    `<p class="lh">Pictures</p><ul class="list grp"><li><a class="row" href="#settings?p=${encodeURIComponent('app:training')}&row=media"><span class="row-text"><span class="row-title">Exercise pictures</span><span class="row-sub">${D.media ? 'On' : 'Off'} · in Training settings</span></span>${ic('chevron-right', 'icon--s')}</a></li></ul>`;
  return { t: 'My equipment', sub: (D.gyms && D.gyms.list.length > 1 ? nameOf(D.gyms, D.gyms.on) + ' · ' : '') + own.size + ' kinds', b, f: '' };
}

// the gyms (gyms.js): each keeps its own equipment, bar and plates; the one in use is ticked. Add one from a preset; rename or remove the one in use.
function gymsPart(m, D) {
  const G = D.gyms || { on: 'g1', list: [{ id: 'g1', name: 'My gym' }] }, P = (m.prefs && m.prefs()) || null, many = G.list.length > 1, u = D.gu || 'kg';
  const rows = G.list.map((g) => { const cur = g.id === G.on, n = cur ? (D.eq || []).length : (g.eq || PRESETS.gym).length;
    return `<li><button type="button" class="row" role="radio" aria-checked="${cur}" data-act="t.gym|on|${esc(g.id)}"><span class="row-text"><span class="row-title">${esc(g.name)}</span><span class="row-sub">${n} kinds${cur ? ' · in use' : ''}</span></span>${cur ? ic('check', 'icon--s') : ''}</button></li>`; }).join('');
  const add = `<div class="wrow2" style="flex-wrap:wrap" role="group" aria-label="Add a gym">${btn('gym|add|gym', 'Add a full gym', 'btn--neutral', 'plus')}${btn('gym|add|home', 'Add a home gym', 'btn--neutral', 'plus')}</div>`;
  const plates = P ? platesFor(P, u).length + ' plates' : 'Standard plates', bar = P ? barFor(P, u) + ' ' + u + ' bar' : '';
  return `<p class="lh">Gym</p><ul class="list grp" role="radiogroup" aria-label="Gym">${rows}</ul>${add}` +
    `<div class="fld"><label for="gym-n">Name of this gym</label><input class="input" id="gym-n" autocomplete="off" maxlength="40" value="${esc(nameOf(G, G.on))}" data-chg="gym.name"></div>` +
    `<ul class="list grp"><li><a class="row" href="#settings?p=${encodeURIComponent('app:training')}&row=bar"><span class="row-text"><span class="row-title">Bar and plates</span><span class="row-sub">${[bar, plates].filter(Boolean).join(' · ')} · in Training settings</span></span>${ic('chevron-right', 'icon--s')}</a></li></ul>` +
    (many ? `<div class="wrow2">${btn('gym|rm|' + esc(G.on), 'Remove ' + esc(nameOf(G, G.on)), 'btn--plain', 'trash-2')}</div>` : '');
}
