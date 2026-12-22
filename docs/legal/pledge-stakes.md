# Pledge money stakes: legal and compliance notes

Status: built, **switched off, not approved, not reviewed by a lawyer, never run against Stripe**. No money can move today.
Code: `functions/pledge/stakes.js` (tests `functions/test/pledge-outside.test.js`).

## What it does
The person puts an amount (5, 10 or 25) on one day-by-day pledge. Stripe keeps the card. If the pledge ends with more misses than it allows,
the server charges the card once and sends the money to a charity's connected Stripe account. The app never gets the card or any key.

## The locks (all needed)
1. `flags.adapters.stripe.enabled = true`, with `returnUrl` (https) and at least one charity (`id`, `name`, `account` = `acct_...`).
2. Secret `STRIPE_SECRET_KEY`. A test key moves no real money.
3. A live key also needs `flags.adapters.stripe.liveApproved = true`. **Only the CEO's approval may set this.**

## To settle before approval (a lawyer, in each country we sell in)
- Is a forfeit to charity gambling, a penalty charge or a donation? Unfair-terms rules on penalties.
- Who collects the donation: we as a platform (Connect), or the charity? Charity fundraising registration, "commercial participator" rules (UK), tax receipts (who is the donor), VAT.
- Charity agreement and checks; what happens if the charity or its account closes.
- Stripe: restricted-business list, Connect onboarding, platform fees (we take none), disputes and refunds (who pays a chargeback).
- Strong Customer Authentication: an off-session charge can be refused and ask for the person again. Today it is recorded as `chargeFailed` and never retried.
- Consent text and record at the moment of setting a stake (amount, rule, date, charity, cancel rule). **The current screen has one plain sentence; no terms box.**
- Age limit (18+). Nothing checks age today.
- Vulnerable people: stakes on weight, food or exercise pledges can push harmful behaviour. Decide which pledge kinds may carry a stake.
- App store rules: Apple and Google treat charity giving and real-money features separately; check before the native apps show it.
- Privacy notice: card held by Stripe, payment records kept for the legal period (account deletion removes our records today: check retention law).

## Known limits of the rule (chosen to favour the person)
- Days are judged in UTC with three days' grace for syncing. Rest days and pauses are never misses.
- The person writes their own ticks, so a stake is on their honour (as on stickK without a referee).
- Deleting the pledge or the account releases the stake. Back-dated pauses also get round it. A referee step would close this.
- A stake can be removed in its first day, or while nothing has been missed.
