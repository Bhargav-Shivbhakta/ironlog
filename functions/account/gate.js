'use strict';
// Sign-up gate (CEO 2026-12-25: Wrenna is "coming soon"; for some days only the two owners use it). New accounts and new households are
// closed until the owner turns on config/flags.signupsOpen in the admin site (functions/admin/flags.js "Open sign-up"). A missing flag
// means closed. The kill switch killSwitch.signups still wins (refuses even when open).
//   open(ctx)        -> true only when signupsOpen === true and the kill switch is off
//   requireOpen(ctx) -> throws 'feature.off' (kill switch) or 'account.signupClosed' (not opened yet)
// Someone who is already in a household is never refused by these checks (completeSignup asks member() first), so the owners keep
// working. firestore.rules applies the same rule to a person's own records ("joinedOrOpen").
const { fail } = require('../lib/errors');

const flagsOf = async (ctx) => (await ctx.flags().catch(() => ({}))) || {};
async function open(ctx) {
  const f = await flagsOf(ctx);
  return f.signupsOpen === true && !(f.killSwitch && f.killSwitch.signups);
}
async function requireOpen(ctx) {
  const f = await flagsOf(ctx);
  if (f.killSwitch && f.killSwitch.signups) fail('feature.off');
  if (f.signupsOpen !== true) fail('account.signupClosed');
}
// in a household already (users/{uid}.householdId set by the join or create function)
const member = (user) => !!(user && typeof user.householdId === 'string' && user.householdId);
module.exports = { open, requireOpen, member };
