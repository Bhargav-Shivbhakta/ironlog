// Person colours (HUB-055 palettes, "Profile colors"): one household record per person, `settings/colour-<uid>` {color}, so both
// see the same. Your own always; the other person's only when they gave you edit (R-9: their Today share, `shares/dailyScores`),
// which firestore.rules checks too. The same switch for them is here ("Let Sam change my colour").
import { ic, esc, say, formSheet, head, list, sw, button, note } from './settings-ui.js';
import * as P from './settings-prefs.js';
import { PAIRS, isHex, onLight } from './settings-look.js';

export const NAMED = [['blue', '#2862d9'], ['green', '#1f7a44'], ['orange', '#a35605'], ['pink', '#c93b76'], ['purple', '#7b52c9'], ['teal', '#0b7474']];
const hexOf = (c, fallback = NAMED[0][1]) => (isHex(c) ? c.toLowerCase() : (NAMED.find((n) => n[0] === c) || [0, fallback])[1]);
const SHARE = { kind: 'shares', id: 'dailyScores' };

// -> {mine, theirs, me, partner} from the household records, else the profile's colour
export async function readColours(store, identity) {
  const me = identity.me(), partner = identity.partner();
  const one = async (p, fallback) => { if (!p) return null; const r = await store.get({ kind: 'settings', id: 'colour-' + p.uid, owner: null }).catch(() => null); return r && !r.deleted && isHex(r.color) ? r.color.toLowerCase() : hexOf(p.color, fallback); };
  return { me, partner, mine: await one(me, NAMED[0][1]), theirs: await one(partner, NAMED[1][1]) };
}
export const writeColour = (store, uid, color) => store.create('settings', { color }, { id: 'colour-' + uid, owner: null });
// keeps this device's copy (the look stylesheet reads it). viewing: the screen shows the other person, so theirs leads
export function keepColours(c, viewing = false) {
  const v = viewing ? { mine: c.theirs, theirs: c.mine } : { mine: c.mine, theirs: c.theirs };
  const before = P.get('colours'), next = JSON.stringify(v);
  if (before !== next) { P.set('colours', next); P.applyLook(); }
}
export async function canColour(store, partnerUid) {
  if (!partnerUid) return false;
  return new Promise((ok) => {
    let off = null, done = false; const end = (v) => { if (done) return; done = true; ok(v); queueMicrotask(() => off?.()); };
    try { off = store.system.watchShares(partnerUid, (docs) => end(docs.some((d) => (d.kind || d.id) === 'dailyScores' && d.level === 'edit')), () => end(false)); } catch { end(false); }
    setTimeout(() => end(false), 4000);
  });
}
export const iLetThem = async (store) => (await store.get(SHARE).catch(() => null))?.level === 'edit';
export async function letThem(store, on) {
  const level = on ? 'edit' : 'view';
  if (await store.get(SHARE).catch(() => null)) await store.update(SHARE, { level }); else await store.create('shares', { level }, { id: 'dailyScores' });
}

export function coloursSheet(ctx) {
  const save = async (store, c, who, color) => {
    await writeColour(store, who === 'mine' ? c.me.uid : c.partner.uid, color);
    if (who === 'mine') await ctx.setProfile({ color }).catch(() => {});
  };
  const state = async () => { const hub = await ctx.hub(), c = await readColours(hub.store, ctx.identity), may = await canColour(hub.store, c.partner?.uid), mineShared = c.partner && !ctx.people?.viewing ? await iLetThem(hub.store) : false; return { store: hub.store, c, may, mineShared }; };
  const dot = (v) => `<span class="set-dot" aria-hidden="true" style="background:${v}"></span>`;
  const picker = (who, label, value, disabled) => `<div class="set-field"><span>${esc(label)}</span><div class="chips" role="radiogroup" aria-label="${esc(label)}">${NAMED.map(([n, h]) => `<button type="button" class="chip" role="radio" aria-checked="${value === h}" data-act="c.set|${who}|${h}"${disabled ? ' disabled' : ''}>${dot(h)}${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div><div class="set-two"><input class="input set-colour" type="color" aria-label="${esc(label)}, pick any colour" value="${value}" data-act="c.pick|${who}"${disabled ? ' disabled' : ''}><input class="input" aria-label="${esc(label)}, as hex" value="${value}" maxlength="7" spellcheck="false" autocomplete="off" data-act="c.hex|${who}"${disabled ? ' disabled' : ''}></div></div>`;
  return formSheet('Colours', async () => {
    const { c, may, mineShared } = await state(), name = c.partner?.displayName;
    if (!c.me) return note('Sign in to choose colours.');
    return picker('mine', 'Your colour', c.mine) + (c.partner ? picker('theirs', `${name}’s colour`, c.theirs, !may) + (may ? '' : note(`Only ${name} can change this, until ${name} turns on “Let ${c.me.displayName} change my colour”.`)) +
      list(sw(`Let ${name} change my colour`, 'Also lets them change your Today’s records', 'c.let', mineShared, !!ctx.people?.viewing)) : '') +
      head('Or start from a matched pair') + list(PAIRS.map(([n, a, b]) => `<li><button type="button" class="row" data-act="c.pair|${n}"><span class="set-pair">${dot(a)}${dot(b)}</span><span class="row-text"><span class="row-title">${esc(n)}</span>${c.partner && !may ? '<span class="row-sub">Changes your colour only</span>' : ''}</span>${c.mine === a && (!c.partner || c.theirs === b) ? ic('check', 'icon--s') : ''}</button></li>`).join(''));
  }, async (k, v, el) => {
    const { store, c, may } = await state();
    if (k === 'c.let') await letThem(store, el.checked);
    else if (k === 'c.pair') { const [, a, b] = PAIRS.find((p) => p[0] === v); await save(store, c, 'mine', a); if (c.partner && may) await save(store, c, 'theirs', b); say('Colours saved'); }
    else {
      const [who, chip] = v.split('|'), color = (chip || el.value || '').trim().toLowerCase();
      if (who === 'theirs' && !may) { say('You can’t change their colour.', null, 'error'); return true; }
      if (!isHex(color)) { say('Type a colour like #2862d9.', null, 'error'); return true; }
      await save(store, c, who, color); say('Colour saved');
    }
    keepColours(await readColours(store, ctx.identity), !!ctx.people?.viewing); ctx.render();
  });
}
export const avatarColour = (p, mine) => onLight(hexOf((mine ?? null) || p?.color));
