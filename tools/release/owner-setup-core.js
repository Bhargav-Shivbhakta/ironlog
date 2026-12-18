'use strict';
// One-time owner setup for the release (DATA-MODEL 4.1 step 5), run by tools/release/owner-setup.js with the admin SDK.
// It calls the SAME Cloud Function modules the app calls (functions/sharing/household.js, functions/billing/entitlements.js), so the
// records are exactly what production writes: the person's users/{uid} doc (accounts made before the auth trigger existed never got one),
// one household with both owners, their share docs, the per-app partner EDIT switches (CEO 2026-12-18: an existing two-owner household
// keeps what it has today), the founders' owner grant (every app, entitlements + claims + household `ent`) and people without a login.
// Safe to run again: each step looks first and only does what is missing. plan() only reads; apply() does the plan.
// Output holds no personal values: uids are shown as "owner"/"partner", names as counts.
const hh = require('../../functions/sharing/household');
const ent = require('../../functions/billing/entitlements');
const { PARTNER_APPS } = require('../../functions/config/sharing');
const { get } = require('../../functions/lib/store');

// A request as the callable would see it for this person. The script runs as the project owner (admin), so App Check and the
// sign-in token are vouched for here; `verified` is the account's real emailVerified from Auth (the caller passes it).
const asReq = (ctx, uid, data, verified) => ({ auth: { uid, token: { email_verified: verified === true, iat: Math.floor(ctx.now() / 1000) } }, app: { appId: 'release-owner-setup' }, data: data || {} });

async function state(ctx, { owner, partner, people = [] }) {
  const uo = await get(ctx.db, `users/${owner}`), up = await get(ctx.db, `users/${partner}`);
  const hid = (uo && uo.householdId) || '', hidP = (up && up.householdId) || '';
  const members = hid ? (await ctx.db.collection(`households/${hid}/members`).get()).docs.map((d) => d.id) : [];
  const havePeople = hid ? (await ctx.db.collection(`households/${hid}/people`).get()).docs.map((d) => String(d.data().name || '').toLowerCase()) : [];
  const e = {}; for (const [k, u] of [['owner', owner], ['partner', partner]]) e[k] = await get(ctx.db, `entitlements/${u}`);
  const shares = {}; for (const [k, u] of [['owner', owner], ['partner', partner]]) {
    shares[k] = {}; for (const app of Object.keys(PARTNER_APPS)) { const levels = []; for (const kind of PARTNER_APPS[app]) { const s = await get(ctx.db, `users/${u}/shares/${kind}`); levels.push(s ? s.level : 'missing'); } shares[k][app] = levels.every((l) => l === 'edit'); }
  }
  return { uo, up, hid, hidP, members, havePeople, ent: e, shares, missingPeople: people.filter((n) => !havePeople.includes(String(n).toLowerCase())) };
}

async function plan(ctx, o) {
  const { owner, partner, untilMs, partnerEdit = true } = o;
  if (!owner || !partner || owner === partner) throw new Error('give two different accounts: --owner and --partner');
  const s = await state(ctx, o), steps = [];
  if (!s.uo) steps.push({ do: 'userDoc', who: 'owner' });
  if (!s.up) steps.push({ do: 'userDoc', who: 'partner' });
  if (s.hid && s.hidP && s.hid !== s.hidP) throw new Error('the two accounts are in DIFFERENT households: stop, nothing changed (leave one first)');
  if (!s.hid && s.hidP) throw new Error('only the partner has a household: run again with --owner and --partner swapped');
  if (!s.hid) steps.push({ do: 'createHousehold', who: 'owner' });
  if (!s.hid || !s.members.includes(partner)) steps.push({ do: 'joinHousehold', who: 'partner' });
  for (const [who, uid] of [['owner', owner], ['partner', partner]]) {
    const g = s.ent[who] && s.ent[who].grants && s.ent[who].grants.owner;
    if (!g || ['b', 'd', 'h'].some((b) => (g[b] || 0) < untilMs)) steps.push({ do: 'ownerGrant', who });
    else steps.push({ do: 'householdSync', who });                          // refreshes households/{hid}.ent from the grant (cheap, idempotent)
    if (partnerEdit) for (const app of Object.keys(PARTNER_APPS)) if (!s.shares[who][app]) steps.push({ do: 'partnerEdit', who, app });
    void uid;
  }
  if (s.missingPeople.length) steps.push({ do: 'addPeople', who: 'owner', count: s.missingPeople.length });
  return { steps, household: s.hid ? 'exists' : 'new', members: s.members.length, peopleMissing: s.missingPeople.length };
}

async function apply(ctx, o) {
  const { owner, partner, untilMs, people = [], verified = {}, names = {} } = o;
  const p = await plan(ctx, o), uid = (who) => (who === 'owner' ? owner : partner), done = [];
  for (const st of p.steps) {
    const u = uid(st.who), req = (data) => asReq(ctx, u, data, verified[st.who]);
    if (st.do === 'userDoc') await hh.onUserCreated(ctx, { uid: u, displayName: names[st.who] || '' });
    else if (st.do === 'createHousehold') await hh.createHousehold(ctx, req());
    else if (st.do === 'joinHousehold') { const { code } = await hh.createInvite(ctx, asReq(ctx, owner, {}, verified.owner)); await hh.joinHousehold(ctx, req({ code })); }
    else if (st.do === 'ownerGrant') await ent.setOwnerGrant(ctx, u, untilMs);
    else if (st.do === 'householdSync') await ent.syncHousehold(ctx, u);
    else if (st.do === 'partnerEdit') await hh.setPartnerEdit(ctx, req({ app: st.app, on: true }));
    else if (st.do === 'addPeople') { const s = await state(ctx, o); for (const name of s.missingPeople) await hh.addPerson(ctx, req({ name })); }
    done.push(st.do + (st.app ? ':' + st.app : '') + ' (' + st.who + ')');
  }
  const after = await plan(ctx, o);
  const left = after.steps.filter((x) => x.do !== 'householdSync');
  return { done, left, ok: left.length === 0 };
}
module.exports = { plan, apply, state, asReq };
