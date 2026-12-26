// Account (name, signed-in devices), Sharing (household, invite, join, leave) and Switch person (me, or what my partner shares).
import { ic, esc, say, formSheet, head, list, sw, button, note, info } from './settings-ui.js';
import { isPaused, pauseSharing } from './pause.js';
import { NAMED, avatarColour, readColours } from './settings-colours.js';
import { accountBlock, accountAct } from '../../doors/account.js';

const HOUSEHOLD_MAX = 2;       // functions/config/sharing.js LIMITS.household
const WHY = { 'not-found': 'That code was not found.', 'permission-denied': 'That is not allowed.', 'resource-exhausted': 'Too many tries. Wait a while.', unavailable: 'No connection. Try again when you are online.', 'deadline-exceeded': 'No answer. Try again.', 'failed-precondition': 'That cannot be done right now.', 'invalid-argument': 'Check what you typed.' };
const why = (e) => new Error(WHY[String(e?.code || '').replace('functions/', '')] || 'That did not work. Try again.');

function account(ctx) {
  const me = () => ctx.identity.me() || {};
  let everywhere = false, mine = null, open = null, draft = '';        // open/draft: the change of email or password being typed (doors/account.js)
  const load = async () => { const hub = await ctx.hub(), c = await readColours(hub.store, ctx.identity); mine = c.mine; return hub; };
  // Settings v2 (SPEC §4 Account): the name saves on Done (no Save button); your colour's one home is Appearance › People colours; Sign out is on
  // Profile; Export and Delete account are in Privacy and data (features/settings). Signed-in devices and Sign out everywhere stay here.
  const colourRow = () => `<ul class="list" role="list"><li><button type="button" class="row sv-link" data-act="a.colours"><span class="row-text"><span class="row-title">Your colour</span><span class="row-sub sv-in">${ic('arrow-up-right', 'icon--s')}in Appearance</span></span><span class="sv-v">${esc((NAMED.find((x) => x[1] === mine) || [''])[0].replace(/^./, (c) => c.toUpperCase()))}</span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>`;
  return formSheet('Account', async () => (await load(), '') + `<label class="set-field"><span>Your name</span><input class="input" data-name data-act="a.name" data-enter="a.name" maxlength="40" value="${esc(me().displayName || '')}" autocomplete="name" enterkeyhint="done"></label>` +
    colourRow() + accountBlock({ identity: ctx.identity, sure: everywhere, open, draft }),
  async (k, v, el, s) => {
    if (k.startsWith('acc.')) {
      let r; try { r = await accountAct(k, { identity: ctx.identity, el: s.el, signOut: async (o) => { await s.close(true); await ctx.signOut(o); } }); }
      catch (e) { if (e.keep) ({ open, draft = '' } = e.keep); throw e; }       // a refused change stays open, with the email typed so far
      if (r?.signedOut) return false;
      everywhere = !!r?.sure; if (r && 'open' in r) { open = r.open; draft = r.draft || ''; } if (r?.said) say(r.said);
    }
    else if (k === 'a.name') { const n = s.el.querySelector('[data-name]').value.trim(); if (!n) { say('Type a name first.', null, 'error'); return false; } const was = me().displayName; if (was === n) return false; await ctx.setProfile({ displayName: n }); say('Name saved', was ? async () => { await ctx.setProfile({ displayName: was }); s.draw(); } : null); }
    else if (k === 'a.colours') { await s.close(true); (await import('./settings-colours.js')).coloursSheet(ctx); return false; }
  });
}

// a household cannot be rebuilt by one person, so removing and leaving wait a few seconds, with Undo, before they happen
export const GRACE_MS = 8000;
function later(message, run, s) {
  let off = false;
  const go = async () => { if (off) return; off = true; win.removeEventListener('pagehide', go); try { await run(); } catch (e) { say(why(e).message, null, 'error'); } s.draw(); };
  const win = window, timer = setTimeout(go, GRACE_MS);
  win.addEventListener('pagehide', go);
  say(message, () => { off = true; clearTimeout(timer); win.removeEventListener('pagehide', go); });
}
const DAY = 864e5;

function sharing(ctx) {
  let code = '', sure = '', paused = false, choice = null, each = null, tick = true;
  const id = ctx.identity;
  // my own share records: the store's own space, named only while the other person's day is showing (there "my own" would mean theirs)
  const mineKey = () => (ctx.people?.viewing ? id.me().uid : undefined);
  return formSheet('Sharing', async () => {
    if (id.household()) paused = await ctx.hub().then((hub) => isPaused(hub.store, id.me().uid, hub.now())).catch(() => false);
    const h = id.household(), me = id.me(), other = h?.members.find((m) => m.uid !== me?.uid);
    // loaded with the sheet, not with the app
    const sh = other && await import('./settings-sharing.js'), { readChoice } = sh ? await import('../../data/sharing-choice.js') : {};
    if (sh) { const mine = await ctx.hub().then((hub) => sh.readShares(hub.store, mineKey())); choice = readChoice(mine); tick = sh.tickOn(mine); if (each === null) each = !!Object.keys(choice.apps).length; }
    if (!h) return note('Share with someone you live with.') + `<label class="set-field"><span>Household name</span><input class="input" data-hh data-enter="s.create" maxlength="40" value="Home"></label>` + button('s.create', 'Start a household', 'btn--primary', 'user-plus') +
      head('Have an invite code?') + `<label class="set-field"><span>Invite code</span><input class="input" data-code data-enter="s.join" autocomplete="off" autocapitalize="characters"></label>` + button('s.join', 'Join', 'btn--secondary');
    const others = h.members.filter((m) => m.uid !== me?.uid), full = h.members.length >= HOUSEHOLD_MAX;
    return head(h.name || 'Household') + list(h.members.map((m) => info(m.displayName + (m.uid === me?.uid ? ' (you)' : ''), m.uid === me?.uid ? 'Signed in here' : 'Sees what you share')).join('')) +
      (code && !full ? list(info(code, 'Invite code. Send it to the person joining.', button('s.copy', 'Copy', 'btn--secondary btn--s'))) : '') +
      (sh ? sh.sharingBlock({ other: other.displayName, choice, each, starter: h.createdBy === other.uid, tick }) : '') +
      list(sw('Pause sharing for 24 hours', '', 's.pause', paused)) +
      (full ? note(`Your household is full (${HOUSEHOLD_MAX} people).`) : button('s.invite', 'Invite someone', 'btn--primary', 'user-plus')) +
      others.map((m) => (sure === 'remove' ? button('s.remove', 'Yes, remove ' + m.displayName, 'btn--danger') : button('s.askremove', 'Remove ' + m.displayName, 'btn--neutral'))).join('') +
      (sure === 'leave' ? button('s.leave', 'Yes, leave', 'btn--danger') : button('s.askleave', 'Leave household', 'btn--neutral'));
  }, async (k, v, el, s) => {
    try {
      if (k === 's.create') { await id.createHousehold(s.el.querySelector('[data-hh]').value.trim() || 'Home'); say('Household started'); }
      else if (k === 's.join') { const c = s.el.querySelector('[data-code]').value.trim(); if (!c) { say('Type the invite code first.', null, 'error'); return false; } await id.join(c); say('Joined'); }
      else if (k === 's.invite') { const r = await id.invite(); code = r?.code || ''; if (!code) say('Invites work once you are signed in with your own account.'); }
      else if (k === 's.copy') { await navigator.clipboard?.writeText(code); say('Code copied'); }
      else if (k === 's.each') each = el.checked;
      else if (k === 's.tick') { const hub = await ctx.hub(), uid = mineKey() || hub.store.me(), on = el.checked, { setTick } = await import('./settings-sharing.js'); await setTick(hub.store, uid, on); say(on ? 'They can tick tasks given to them' : 'Ticking follows the level', async () => { await setTick(hub.store, uid, !on); s.draw(); }); }
      else if (k === 's.all' || k === 's.app') { const hub = await ctx.hub(); await (await import('./settings-sharing.js')).change(hub.store, mineKey(), k, v, s); }
      else if (k === 's.askremove') sure = 'remove'; else if (k === 's.askleave') sure = 'leave';
      else if (k === 's.pause') { const hub = await ctx.hub(), uid = id.me().uid, on = el.checked; await pauseSharing(hub.store, uid, on ? hub.now() + DAY : 0); say(on ? 'Sharing paused for 24 hours' : 'Sharing resumed', async () => { await pauseSharing(hub.store, uid, on ? 0 : hub.now() + DAY); s.draw(); }); }
      else if (k === 's.remove') { sure = ''; later('Removing from your household', () => id.removePartner(), s); }
      else if (k === 's.leave') { sure = ''; later('Leaving your household', () => id.leave(), s); }
    } catch (e) { throw why(e); }
  });
}

// only when the household turned Switch person on: the whole of Today changes to the person chosen
function person(ctx) {
  const who = ctx.people, me = who.me(), p = who.partner();
  return formSheet('Switch person', async () => {
    const c = await readColours((await ctx.hub()).store, ctx.identity);
    const row = (act, x, sub, on) => `<li><button type="button" class="row" data-act="${act}"${on ? ' aria-current="true"' : ''}><span class="avatar" aria-hidden="true" style="background:${avatarColour(x, x === me ? c.mine : c.theirs)};color:var(--color-neutral-0)">${esc(x.displayName[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(x.displayName)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>${on ? ic('check', 'icon--s') : ic('chevron-right', 'icon--s chev')}</button></li>`;
    return list(row('sp.me', me || { displayName: 'Me' }, who.viewing ? 'Back to your own day' : 'Showing now', !who.viewing) + (p ? row('sp.them', p, who.viewing ? 'Showing now' : '', who.viewing) : '')) +
      button('sp.account', 'Your account', 'btn--neutral', 'user');
  }, async (k, v, el, s) => {
    await s.close(true);
    if (k === 'sp.account') account(ctx); else await who.show(k === 'sp.them');
    return false;
  });
}
export const open = (name, ctx) => ({ account, sharing, person })[name](ctx);
