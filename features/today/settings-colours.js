// Person colours (HUB-055 palettes, "Profile colors"): one household record per person, `settings/colour-<uid>` {color, partnerMay},
// so both see the same. Your own always; the other person's colour only while they switched `partnerMay` on ("Let Sam change my
// colour"). firestore.rules enforces both: the switch never opens any other record.
import { ic, esc, say, formSheet, head, list, sw, button, note } from './settings-ui.js';
import * as P from './settings-prefs.js';
import { PAIRS, isHex, onLight } from './settings-look.js';
import { NAMED } from '../../design/themes.js';

export { NAMED };
const hexOf = (c, fallback = NAMED[0][1]) => (isHex(c) ? c.toLowerCase() : (NAMED.find((n) => n[0] === c) || [0, fallback])[1]);

// -> {mine, theirs, me, partner} from the household records, else the profile's colour
export async function readColours(store, identity) {
  const me = identity.me(), partner = identity.partner();
  const one = async (p, fallback) => { if (!p) return null; const r = await record(store, p.uid); return isHex(r?.color) ? r.color.toLowerCase() : hexOf(p.color, fallback); };
  return { me, partner, mine: await one(me, NAMED[0][1]), theirs: await one(partner, NAMED[1][1]) };
}
const ref = (uid) => ({ kind: 'settings', id: 'colour-' + uid, owner: null });
const record = async (store, uid) => { const r = await store.get(ref(uid)).catch(() => null); return r && !r.deleted ? r : null; };
// writes the colour only: the other fields of the record (my switch for them) stay, and the rules let the partner change nothing else
export async function writeColour(store, uid, color) {
  if (await record(store, uid)) await store.update(ref(uid), { color }); else await store.create('settings', { color }, { id: ref(uid).id, owner: null });
}
// keeps this device's copy (the look stylesheet reads it). viewing: the screen shows the other person, so theirs leads
export function keepColours(c, viewing = false) {
  const v = viewing ? { mine: c.theirs, theirs: c.mine } : { mine: c.mine, theirs: c.theirs };
  const before = P.get('colours'), next = JSON.stringify(v);
  if (before !== next) { P.set('colours', next); P.applyLook(); }
}
// "Let Sam change my colour" is `partnerMay` on my own colour record: it opens that one colour, and nothing of anyone's Today
export const canColour = async (store, partnerUid) => !!partnerUid && (await record(store, partnerUid))?.partnerMay === true;
export const iLetThem = async (store, uid) => (await record(store, uid))?.partnerMay === true;
export async function letThem(store, uid, color, on) {
  if (await record(store, uid)) await store.update(ref(uid), { partnerMay: !!on }); else await store.create('settings', { color, partnerMay: !!on }, { id: ref(uid).id, owner: null });
}

export function coloursSheet(ctx) {
  const save = async (store, c, who, color) => {
    await writeColour(store, who === 'mine' ? c.me.uid : c.partner.uid, color);
    if (who === 'mine') await ctx.setProfile({ color }).catch(() => {});
  };
  const state = async () => { const hub = await ctx.hub(), c = await readColours(hub.store, ctx.identity), may = await canColour(hub.store, c.partner?.uid), mineShared = c.partner && !ctx.people?.viewing ? await iLetThem(hub.store, c.me.uid) : false; return { store: hub.store, c, may, mineShared }; };
  const dot = (v) => `<span class="set-dot" aria-hidden="true" style="background:${v}"></span>`;
  const picker = (who, label, value, disabled) => `<div class="set-field"><span>${esc(label)}</span><div class="chips" role="radiogroup" aria-label="${esc(label)}">${NAMED.map(([n, h]) => `<button type="button" class="chip" role="radio" aria-checked="${value === h}" data-act="c.set|${who}|${h}"${disabled ? ' disabled' : ''}>${dot(h)}${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div><div class="set-two"><input class="input set-colour" type="color" aria-label="${esc(label)}, pick any colour" value="${value}" data-act="c.pick|${who}"${disabled ? ' disabled' : ''}><input class="input" aria-label="${esc(label)}, as hex" value="${value}" maxlength="7" spellcheck="false" autocomplete="off" data-act="c.hex|${who}"${disabled ? ' disabled' : ''}></div></div>`;
  return formSheet('Colours', async () => {
    const { c, may, mineShared } = await state(), name = c.partner?.displayName;
    if (!c.me) return note('Sign in to choose colours.');
    // Settings v2: no greyed choices. When only they may change their colour, it shows as it is, without chips
    return picker('mine', 'Your colour', c.mine) + (c.partner ? (may ? picker('theirs', `${name}’s colour`, c.theirs) : list(`<li><div class="row row--static">${dot(c.theirs)}<span class="row-text"><span class="row-title">${esc(name)}’s colour</span></span><span class="sv-v">${esc((NAMED.find((x) => x[1] === c.theirs) || [''])[0].replace(/^./, (x) => x.toUpperCase()))}</span></div></li>`)) +
      list(sw(`Let ${name} change my colour`, '', 'c.let', mineShared, !!ctx.people?.viewing)) : '') +
      head('Or start from a matched pair') + list(PAIRS.map(([n, a, b]) => `<li><button type="button" class="row" data-act="c.pair|${n}"><span class="set-pair">${dot(a)}${dot(b)}</span><span class="row-text"><span class="row-title">${esc(n)}</span>${c.partner && !may ? '<span class="row-sub">Changes your colour only</span>' : ''}</span>${c.mine === a && (!c.partner || c.theirs === b) ? ic('check', 'icon--s') : ''}</button></li>`).join(''));
  }, async (k, v, el, s) => {
    const { store, c, may } = await state();
    if (k === 'c.let') await letThem(store, c.me.uid, c.mine, el.checked);
    else if (k === 'c.pair') { const [, a, b] = PAIRS.find((p) => p[0] === v); await save(store, c, 'mine', a); if (c.partner && may) await save(store, c, 'theirs', b); say('Colours saved', async () => { await save(store, c, 'mine', c.mine); if (c.partner && may) await save(store, c, 'theirs', c.theirs); keepColours(await readColours(store, ctx.identity), !!ctx.people?.viewing); ctx.render(); s.draw(); }); }
    else {
      const [who, chip] = v.split('|'), color = (chip || el.value || '').trim().toLowerCase();
      if (who === 'theirs' && !may) { say('You can’t change their colour.', null, 'error'); return true; }
      if (!isHex(color)) { say(`Type a colour like ${NAMED[0][1]}.`, null, 'error'); return true; }
      await save(store, c, who, color); say('Colour saved');
    }
    keepColours(await readColours(store, ctx.identity), !!ctx.people?.viewing); ctx.render();
  });
}
export const avatarColour = (p, mine) => onLight(hexOf((mine ?? null) || p?.color));
