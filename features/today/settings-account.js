// Account (name, colour, sign out), Sharing (household, invite, join, leave) and Switch person (me, or what my partner shares).
import { ic, esc, say, formSheet, head, list, sw, button, note, info } from './settings-ui.js';
import { isPaused, pauseSharing } from './pause.js';
import { NAMED, avatarColour, readColours, writeColour, keepColours } from './settings-colours.js';
import { BRAND } from '../../core/brand.js';
import { accountBlock, accountAct } from '../../doors/account.js';
import { createDataRights } from './data-rights.js';

const COLOURS = NAMED;
const HOUSEHOLD_MAX = 2;       // functions/config/sharing.js LIMITS.household
const WHY = { 'not-found': 'That code was not found.', 'permission-denied': 'That is not allowed.', 'resource-exhausted': 'Too many tries. Wait a while.', unavailable: 'No connection. Try again when you are online.', 'deadline-exceeded': 'No answer. Try again.', 'failed-precondition': 'That cannot be done right now.', 'invalid-argument': 'Check what you typed.' };
const why = (e) => new Error(WHY[String(e?.code || '').replace('functions/', '')] || 'That did not work. Try again.');

// only the person can cancel a plan bought in Apple's or Google's store (functions/data-rights/deletion.js storeSubscription)
const STORE_PLAN = 'A plan bought in the App Store or Google Play is not cancelled by deleting. Cancel it in your store account under Subscriptions.';

function account(ctx) {
  const me = () => ctx.identity.me() || {};
  let sure = false, everywhere = false, mine = null, deleting = false, runAt = null, storeSub = false;
  const rights = createDataRights(ctx);
  const load = async () => { const hub = await ctx.hub(), c = await readColours(hub.store, ctx.identity); mine = c.mine;
    if (runAt === null) { const r = await hub.store.system?.getDoc(`users/${me().uid}/account/deletion`).catch(() => null); runAt = r && r.status === 'pending' ? r.runAt : 0; }
    await rights.load(hub);
    return hub; };
  return formSheet('Account', async () => (await load(), '') + `<label class="set-field"><span>Your name</span><input class="input" data-name data-enter="a.name" maxlength="40" value="${esc(me().displayName || '')}" autocomplete="name"></label>` +
    button('a.name', 'Save name') + head('Your colour') +
    `<div class="chips" role="radiogroup" aria-label="Your colour">${COLOURS.map(([n, c]) => `<button type="button" class="chip" role="radio" aria-checked="${mine === c}" data-act="a.colour|${n}"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;background:${c};display:inline-block"></span>${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>` +
    (sure ? note(`Sign out of ${BRAND.name} on this device?`) + button('a.signout', 'Yes, sign out', 'btn--danger') + button('a.no', 'Stay signed in', 'btn--neutral') : button('a.ask', 'Sign out', 'btn--danger')) +
    accountBlock({ identity: ctx.identity, sure: everywhere }) + rights.exportBlock() +
    head('Delete account') + (runAt ? (storeSub ? note(STORE_PLAN) : '') + note(`Your account and its data are deleted on ${new Date(runAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.`) + button('a.undelete', 'Keep my account', 'btn--primary')
      : deleting ? note('Everything of yours is deleted after 14 days. You can stop it until then.') + note(STORE_PLAN) + button('a.delete', 'Yes, delete my account', 'btn--danger') + button('a.keepaccount', 'Keep it', 'btn--neutral') : button('a.askdelete', 'Delete account', 'btn--neutral')),
  async (k, v, el, s) => {
    if (k.startsWith('acc.')) {
      const r = await accountAct(k, { identity: ctx.identity, signOut: async () => { await s.close(true); await ctx.signOut(); } });
      if (r?.signedOut) return false;
      everywhere = !!r?.sure; if (r?.said) say(r.said);
    }
    else if (k === 'a.export') await rights.requestExport();
    else if (k === 'a.name') { const n = s.el.querySelector('[data-name]').value.trim(); if (!n) { say('Type a name first.', null, 'error'); return false; } const was = me().displayName; await ctx.setProfile({ displayName: n }); say('Name saved', was && was !== n ? async () => { await ctx.setProfile({ displayName: was }); s.draw(); } : null); }
    else if (k === 'a.colour') { const hub = await load(), was = mine, wasName = me().color;
      const put = async (hex, name) => { await writeColour(hub.store, me().uid, hex); await ctx.setProfile({ color: name }); keepColours(await readColours(hub.store, ctx.identity), !!ctx.people?.viewing); };
      await put(NAMED.find((x) => x[0] === v)[1], v); say('Colour saved', async () => { await put(was, wasName || NAMED.find((x) => x[1] === was)?.[0] || 'blue'); s.draw(); }); }
    else if (k === 'a.ask') sure = true; else if (k === 'a.no') sure = false;
    else if (k === 'a.askdelete') deleting = true; else if (k === 'a.keepaccount') deleting = false;
    else if (k === 'a.delete' || k === 'a.undelete') {
      try {
        if (k === 'a.delete') { const r = await ctx.identity.requestDeletion(); runAt = r?.runAt || 0; storeSub = !!r?.storeSubscription; say(storeSub ? 'Cancel your store plan too' : 'Account set to delete'); }
        else { await ctx.identity.cancelDeletion(); runAt = 0; say('Your account stays'); }
      } catch (e) { throw /oldHubInUse/.test(String(e?.code || e?.message)) ? new Error('This sign-in still holds your old Hub. It cannot be deleted until the old Hub is retired.') : why(e); }
      deleting = false;
    }
    else if (k === 'a.signout') { await s.close(true); await ctx.signOut(); return false; }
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
    const row = (act, x, sub, on) => `<li><button type="button" class="row" data-act="${act}"${on ? ' aria-current="true"' : ''}><span class="avatar" aria-hidden="true" style="background:${avatarColour(x, x === me ? c.mine : c.theirs)};color:var(--color-neutral-0)">${esc(x.displayName[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(x.displayName)}</span><span class="row-sub">${esc(sub)}</span></span>${on ? ic('check', 'icon--s') : ic('chevron-right', 'icon--s chev')}</button></li>`;
    return list(row('sp.me', me || { displayName: 'Me' }, who.viewing ? 'Back to your own day' : 'Showing now', !who.viewing) + (p ? row('sp.them', p, who.viewing ? 'Showing now' : 'Their Today, as far as they share it', who.viewing) : '')) +
      button('sp.account', 'Your account', 'btn--neutral', 'user');
  }, async (k, v, el, s) => {
    await s.close(true);
    if (k === 'sp.account') account(ctx); else await who.show(k === 'sp.them');
    return false;
  });
}
export const open = (name, ctx) => ({ account, sharing, person })[name](ctx);
