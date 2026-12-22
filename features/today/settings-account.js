// Account (name, colour, sign out), Sharing (household, invite, join, leave) and Switch person (me, or what my partner shares).
import { ic, esc, say, formSheet, head, list, button, note, info } from './settings-ui.js';
import { NAMED, avatarColour, readColours, writeColour, keepColours } from './settings-colours.js';

const COLOURS = NAMED;
const HOUSEHOLD_MAX = 2;       // functions/config/sharing.js LIMITS.household
const WHY = { 'not-found': 'That code was not found.', 'permission-denied': 'That is not allowed.', 'resource-exhausted': 'Too many tries. Wait a while.', unavailable: 'No connection. Try again when you are online.', 'deadline-exceeded': 'No answer. Try again.', 'failed-precondition': 'That cannot be done right now.', 'invalid-argument': 'Check what you typed.' };
const why = (e) => new Error(WHY[String(e?.code || '').replace('functions/', '')] || 'That did not work. Try again.');

function account(ctx) {
  const me = () => ctx.identity.me() || {};
  let sure = false, mine = null;
  const load = async () => { const hub = await ctx.hub(), c = await readColours(hub.store, ctx.identity); mine = c.mine; return hub; };
  return formSheet('Account', async () => (await load(), '') + `<label class="set-field"><span>Your name</span><input class="input" data-name data-enter="a.name" maxlength="40" value="${esc(me().displayName || '')}" autocomplete="name"></label>` +
    button('a.name', 'Save name') + head('Your colour') +
    `<div class="chips" role="radiogroup" aria-label="Your colour">${COLOURS.map(([n, c]) => `<button type="button" class="chip" role="radio" aria-checked="${mine === c}" data-act="a.colour|${n}"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;background:${c};display:inline-block"></span>${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>` +
    (sure ? note('Sign out of Home Hub on this device?') + button('a.signout', 'Yes, sign out', 'btn--danger') + button('a.no', 'Stay signed in', 'btn--neutral') : button('a.ask', 'Sign out', 'btn--danger')),
  async (k, v, el, s) => {
    if (k === 'a.name') { const n = s.el.querySelector('[data-name]').value.trim(); if (!n) { say('Type a name first.', null, 'error'); return false; } await ctx.setProfile({ displayName: n }); say('Name saved'); }
    else if (k === 'a.colour') { const hub = await load(); await writeColour(hub.store, me().uid, NAMED.find((x) => x[0] === v)[1]); await ctx.setProfile({ color: v }); keepColours(await readColours(hub.store, ctx.identity), !!ctx.people?.viewing); say('Colour saved'); }
    else if (k === 'a.ask') sure = true; else if (k === 'a.no') sure = false;
    else if (k === 'a.signout') { await s.close(true); await ctx.signOut(); return false; }
  });
}

function sharing(ctx) {
  let code = '', sure = '';
  const id = ctx.identity;
  return formSheet('Sharing', () => {
    const h = id.household(), me = id.me();
    if (!h) return note('Share with someone you live with.') + `<label class="set-field"><span>Household name</span><input class="input" data-hh data-enter="s.create" maxlength="40" value="Home"></label>` + button('s.create', 'Start a household', 'btn--primary', 'user-plus') +
      head('Have an invite code?') + `<label class="set-field"><span>Invite code</span><input class="input" data-code data-enter="s.join" autocomplete="off" autocapitalize="characters"></label>` + button('s.join', 'Join', 'btn--secondary');
    const others = h.members.filter((m) => m.uid !== me?.uid), full = h.members.length >= HOUSEHOLD_MAX;
    return head(h.name || 'Household') + list(h.members.map((m) => info(m.displayName + (m.uid === me?.uid ? ' (you)' : ''), m.uid === me?.uid ? 'Signed in here' : 'Sees what you share')).join('')) +
      (code && !full ? list(info(code, 'Invite code. Send it to the person joining.', button('s.copy', 'Copy', 'btn--secondary btn--s'))) : '') +
      (full ? note(`Your household is full (${HOUSEHOLD_MAX} people).`) : button('s.invite', 'Invite someone', 'btn--primary', 'user-plus')) +
      others.map((m) => (sure === 'remove' ? button('s.remove', 'Yes, remove ' + m.displayName, 'btn--danger') : button('s.askremove', 'Remove ' + m.displayName, 'btn--neutral'))).join('') +
      (sure === 'leave' ? button('s.leave', 'Yes, leave', 'btn--danger') : button('s.askleave', 'Leave household', 'btn--neutral'));
  }, async (k, v, el, s) => {
    try {
      if (k === 's.create') { await id.createHousehold(s.el.querySelector('[data-hh]').value.trim() || 'Home'); say('Household started'); }
      else if (k === 's.join') { const c = s.el.querySelector('[data-code]').value.trim(); if (!c) { say('Type the invite code first.', null, 'error'); return false; } await id.join(c); say('Joined'); }
      else if (k === 's.invite') { const r = await id.invite(); code = r?.code || ''; if (!code) say('Invites work once you are signed in with your own account.'); }
      else if (k === 's.copy') { await navigator.clipboard?.writeText(code); say('Code copied'); }
      else if (k === 's.askremove') sure = 'remove'; else if (k === 's.askleave') sure = 'leave';
      else if (k === 's.remove') { await id.removePartner(); sure = ''; say('Removed'); }
      else if (k === 's.leave') { await id.leave(); sure = ''; say('You left the household'); }
    } catch (e) { throw why(e); }
  });
}

// only when the household turned Switch person on: the whole of Today changes to the person chosen
function person(ctx) {
  const who = ctx.people, me = who.me(), p = who.partner();
  return formSheet('Switch person', async () => {
    const c = await readColours((await ctx.hub()).store, ctx.identity);
    const row = (act, x, sub, on) => `<li><button type="button" class="row" data-act="${act}"${on ? ' aria-current="true"' : ''}><span class="avatar" aria-hidden="true" style="background:${avatarColour(x, x === me ? c.mine : c.theirs)};color:#fff">${esc(x.displayName[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(x.displayName)}</span><span class="row-sub">${esc(sub)}</span></span>${on ? ic('check', 'icon--s') : ic('chevron-right', 'icon--s chev')}</button></li>`;
    return list(row('p.me', me || { displayName: 'Me' }, who.viewing ? 'Back to your own day' : 'Showing now', !who.viewing) + (p ? row('p.them', p, who.viewing ? 'Showing now' : 'Their Today, as far as they share it', who.viewing) : '')) +
      button('p.account', 'Your account', 'btn--neutral', 'user');
  }, async (k, v, el, s) => {
    await s.close(true);
    if (k === 'p.account') account(ctx); else await who.show(k === 'p.them');
    return false;
  });
}
export const open = (name, ctx) => ({ account, sharing, person })[name](ctx);
