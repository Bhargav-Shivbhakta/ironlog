// The later sheets: drawing and handwriting, voice note, place reminder, an item's price and photo, something shared from another app, and "from a trip or a recipe".
import { ic, esc, btn, seg, chip, row, why } from './html2.js';
import { pathOf, INKS, SMART, money } from '../../engines/notes/smart.js';
import { BRAND } from '../../core/brand.js';

const list = (h) => `<ul class="list" role="list">${h}</ul>`;
const note = (t) => `<p class="nt-foot">${esc(t)}</p>`;
const INK_NAME = { ink: 'Black', red: 'Red', blue: 'Blue', green: 'Green' };
export const PAGE = 320;
export const drawingSvg = (d, label) => (d && d.s ? `<svg class="nt-draw" viewBox="0 0 ${d.w} ${d.h}" role="img" aria-label="${esc(label)}">${d.s.map((k) => `<path class="nt-ink-${k.c}" d="${pathOf(k.p)}" stroke-width="${k.w}"/>`).join('')}</svg>` : '');
export const listening = 'Listening. Speak, then check the words before adding.';

export const SHEETS4 = {
  draw(V, S) { const L = V.by.get(S.id); if (!L) return { t: 'Drawing', b: '' };
    return { t: 'Drawing', b: `<div class="sheet-body nt-drawing"><canvas class="nt-canvas" width="${PAGE}" height="${PAGE}" aria-label="Drawing area. Draw or write with a finger, pen or mouse." role="img"></canvas>
      <div class="chips" role="radiogroup" aria-label="Pen colour">${INKS.map((c) => chip('ink|' + c, `<span class="nt-swatch nt-ink-${c}" aria-hidden="true"></span>${INK_NAME[c]}`, (S.ink || 'ink') === c)).join('')}</div>
      <div class="chips" role="radiogroup" aria-label="Pen size">${chip('pen|3', 'Thin', (S.pen || 3) === 3)}${chip('pen|6', 'Thick', S.pen === 6)}</div>
      <div class="wrow2">${btn('dundo', 'Undo', 'btn--neutral', 'undo-2')}${btn('dredo', 'Redo', 'btn--neutral', 'redo-2')}${btn('dclear', 'Clear', 'btn--plain', 'trash-2')}${btn('dsave|' + L.id, 'Save', 'btn--primary', 'check')}</div>${S.msg ? note(S.msg) : ''}</div>` }; },
  voice(V, S) { const L = V.by.get(S.id); if (!L) return { t: 'Voice note', b: '' }; const h = V.engine.headOf(L.id) || {}, clips = h.voice || [];
    return { t: 'Voice note', b: `<div class="sheet-body">${L.locked ? note('Take the lock off to record.') : S.rec ? `<p class="nt-rec" role="status">${ic('mic')}Recording. Tap Stop when you are done.</p><div class="wrow2">${btn('vstop|' + L.id, 'Stop', 'btn--primary', 'square')}${btn('vcancel', 'Cancel', 'btn--plain')}</div>` : `<div class="wrow2">${btn('vstart|' + L.id, 'Record', 'btn--primary', 'mic')}</div>`}
      ${S.heard ? `<p class="sh-sub">Heard</p><p class="nt-foot">${esc(S.heard)}</p>` : ''}${S.msg ? note(S.msg) : ''}
      ${clips.length ? `<p class="sh-sub">Recordings on this note</p>${list(clips.map((c, i) => `<li><div class="row nt-r2"><span class="row-lead">${ic('mic', 'icon--s')}</span><span class="row-text"><span class="row-title">Recording ${i + 1}, ${Math.floor(c.secs / 60)}:${String(c.secs % 60).padStart(2, '0')}</span><span class="row-sub">Kept on the phone that made it</span></span><div class="wrow2">${btn('vplay|' + L.id + '|' + c.key, 'Play', 'btn--secondary', 'play')}${btn('vdel|' + L.id + '|' + c.key, 'Remove', 'btn--plain')}</div></div></li>`).join(''))}<audio class="nt-audio" controls hidden></audio>` : ''}</div>` }; },
  place(V, S) { const L = V.by.get(S.id); if (!L) return { t: 'Remind me at a place', b: '' }; const h = V.engine.headOf(L.id) || {}, p = L.locked ? (L.rec || {}).place : h.place, on = S.on || (p && p.on) || 'arrive', radius = S.radius || (p && p.radius) || 250;
    return { t: 'Remind me at a place', b: `<div class="sheet-body">${p ? `<p class="nt-foot">${esc((p.on === 'leave' ? 'When you leave ' : 'When you arrive at ') + p.name)} (within ${p.radius} m)</p>` : ''}
      <div class="field"><label class="field-label" for="pl-n">Name of the place</label><input class="input" id="pl-n" data-in="nt.plname" value="${esc(S.name != null ? S.name : p ? p.name : '')}" maxlength="60" autocomplete="off" placeholder="For example: Market"></div>
      <p class="sh-sub">When I</p>${seg('When I', [['arrive', 'Arrive'], ['leave', 'Leave']], on, 'plon')}
      <p class="sh-sub">How close</p>${seg('How close', SMART.radius.map((r) => [String(r), r + ' m']), String(radius), 'plrad')}
      <div class="wrow2">${btn('plhere|' + L.id, p ? 'Move it to where I am' : 'Use where I am now', 'btn--primary', 'map-pin')}${p ? btn('plsave|' + L.id, 'Save changes', 'btn--neutral', 'check') + btn('ploff|' + L.id, 'Turn off', 'btn--plain') : ''}</div>${S.msg ? note(S.msg) : ''}
      ${note(`Works while ${BRAND.name} is open. Alerts with the app closed need the iPhone app.`)}</div>` }; },
  pic(V, S) { const L = V.by.get(S.id), it = L && L.items.find((x) => x.id === S.item); if (!it) return { t: 'Price and photo', b: note('That item is gone.') };
    return { t: 'Price and photo', b: `<div class="sheet-body"><p class="nt-foot" style="margin-top:0">${esc(it.t)}</p>
      <form class="nt-add" data-form="nt.price|${L.id}|${it.id}"><div class="input-wrap"><input class="input" name="q" data-key="price" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="20" aria-label="Price" placeholder="Price" value="${it.price == null ? '' : it.price}"></div><button class="icon-btn icon-btn--filled" type="submit" aria-label="Save the price">${ic('check')}</button></form>
      ${it.pic ? `<img class="nt-pic-big" src="${esc(it.pic)}" alt="Photo of ${esc(it.t)}">` : ''}
      <div class="wrow2"><label class="btn btn--s btn--neutral">${ic('camera', 'icon--s')}${it.pic ? 'Change photo' : 'Add photo'}<input type="file" class="sr-only" data-chg="nt.picfile|${L.id}|${it.id}" accept="image/*"></label>${it.pic ? btn('picdel|' + L.id + '|' + it.id, 'Remove photo', 'btn--plain', 'trash-2') : ''}${btn('sheet|note|' + L.id, 'Back to the list', 'btn--plain')}</div>${S.msg ? note(S.msg) : ''}</div>` }; },
  // text, a link or a picture shared from another app: Notes, Grocery or To-Do (words only), one tap each; the other Notes ways sit under them
  shared(V, S) { const sh = S.share || {}, p = V.engine.readShared(sh), only = !!sh.image && !p.text && !p.url, lists = only ? [] : V.lists.filter((x) => x.kind === 'check' && x.canWrite && !x.locked).slice(0, 4);
    return { t: 'Shared to Wrenna', b: `<div class="sheet-body">${sh.imageUrl ? `<p><img class="nt-pic-big" src="${esc(sh.imageUrl)}" alt="The shared picture"></p>` : ''}<p class="row-title">${esc(p.title)}</p>${p.text ? `<p class="nt-foot nt-quote">${esc(p.text.slice(0, 600))}</p>` : ''}${p.url ? `<p class="nt-foot">${esc(p.url)}</p>` : ''}
      <div class="wrow2">${btn('shsave|note', 'Save to Notes', 'btn--primary', 'notebook-pen')}${btn('shgrocery', 'Add to Grocery', 'btn--secondary', 'package')}${only ? '' : btn('shtodo', 'Add to To-Do', 'btn--secondary', 'circle-check-big')}</div>
      ${p.items.length || p.text || lists.length ? `<p class="sh-sub">More ways in Notes</p>` : ''}
      ${p.items.length || p.text ? `<div class="wrow2">${btn('shsave|list', p.items.length ? p.items.length + ' ingredients to a new list' : 'Lines to a new list', 'btn--neutral', 'list-checks')}</div>` : ''}
      ${lists.length ? `<p class="nt-foot">Add ${p.items.length ? 'the ingredients' : 'it'} to</p><div class="chips">${lists.map((L) => `<button type="button" class="chip" data-act="nt.shsave|into|${L.id}">${ic('plus', 'icon--s')}${esc(L.n)}</button>`).join('')}</div>` : ''}
      ${p.url && !p.text ? why('A page cannot be read from its address alone. Select the recipe text and share that to make a list from it.') : ''}</div>` }; },
  from(V, S) { const L = S.id && V.by.get(S.id), trips = S.trips || [], rs = S.recipes || [];
    let h = '';
    if (S.what === 'recipe' && L) {
      h = S.lines ? `<p class="nt-foot" style="margin-top:0">${esc(S.recipeName)}: ${S.lines.length ? 'check before adding' : 'everything is already on the list'}</p>${list(S.lines.map((x) => `<li><div class="row"><span class="row-text"><span class="row-title">${esc(x)}</span></span></div></li>`).join(''))}<div class="wrow2">${S.lines.length ? btn('rcadd|' + L.id + '|' + S.recipe, 'Add ' + S.lines.length + ' to the list', 'btn--primary', 'plus') : ''}${btn('rcback', 'Back', 'btn--plain')}</div>`
        : rs.length ? list(rs.slice(0, 40).map((r) => row('copy-plus', r.name, '', '', 'rcpick|' + r.id)).join('')) : '<p class="nt-empty">No recipes yet. Recipes you save in Diet show here.</p>';
      return { t: 'Add from a recipe', b: `<div class="sheet-body">${h}</div>` };
    }
    return { t: 'Coming trips', b: `<div class="sheet-body">${trips.length ? list(trips.map((t) => `<li><div class="row"><span class="row-lead">${ic('calendar-days', 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(t.event.title)}</span><span class="row-sub">${esc(t.event.start.date)} · ${t.items.length} things to pack</span></span>${btn('pack|' + t.ref, 'Pack', 'btn--secondary', '', ` aria-label="Make the packing list for ${esc(t.event.title)}"`)}</div></li>`).join('')) : '<p class="nt-empty">No trips in the next 30 days without a list.</p>'}</div>` };
  },
};
export { money };
