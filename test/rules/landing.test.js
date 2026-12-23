// The landing page's documents (firestore.rules, "The public landing page"): site/landing readable by anyone, written by no client
// (the admin functions only); siteStats read by admins only, written by no client; waitlist closed to every client.
'use strict';
const { test } = require('node:test');
const { assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { useRules, as, getEnv } = require('./helpers');

const ADMIN = { admin: true }, FAKE = { admin: 'true' }, NOT = { admin: false };
const cfg = (extra) => Object.assign({ variant: 'mix', signup: 'open', copy: { 'c2-hero-playground': { headline: 'Say “milk”. It’s on the list.' } }, prices: { all: { amount: '$7.99', note: 'a month' } } }, extra);
useRules('demo-hub-landing', async (db) => {
  await db.doc('site/landing').set(cfg());
  await db.doc('site/other').set({ x: 1 });
  await db.doc('siteStats/landing').set({ variants: { mix: { view: 12, signup: 1 } } });
  await db.doc('featureStats/2026-12-23_0').set({ day: '2026-12-23', shard: 0, counts: { 'open.today': 3 } });
  await db.doc('waitlist/abc').set({ email: 'someone@example.test', variant: 'mix' });
});

test('anyone reads the config, signed out included; nobody lists site or reads another site doc', async () => {
  await assertSucceeds(as(null).doc('site/landing').get());
  await assertSucceeds(as('A').doc('site/landing').get());
  await assertSucceeds(as('A', ADMIN).doc('site/landing').get());
  await assertFails(as(null).doc('site/other').get());
  await assertFails(as(null).collection('site').get());
  await assertFails(as('A', ADMIN).collection('site').get());
});
test('no client writes the config, the admin claim included: publishing goes through the admin functions', async () => {
  for (const who of [as(null), as('A'), as('A', NOT), as('A', FAKE), as('Z', ADMIN)]) {
    await assertFails(who.doc('site/landing').set(cfg({ variant: 'c2' })));
    await assertFails(who.doc('site/landing').update({ signup: 'waitlist' }));
    await assertFails(who.doc('site/landing').delete());
    await assertFails(who.doc('site/landing2').set(cfg()));
  }
});
test('the counters: admins read them; no client writes them, admin or not', async () => {
  await assertSucceeds(as('Z', ADMIN).doc('siteStats/landing').get());
  await assertSucceeds(as('Z', ADMIN).collection('siteStats').get());
  for (const who of [as(null), as('A'), as('A', FAKE)]) { await assertFails(who.doc('siteStats/landing').get()); await assertFails(who.collection('siteStats').get()); }
  for (const who of [as(null), as('A'), as('Z', ADMIN)]) {
    await assertFails(who.doc('siteStats/landing').set({ variants: { mix: { view: 1e9 } } }));
    await assertFails(who.doc('siteStats/landing').delete());
  }
});
test('the screen counts (featureStats, MK-5): admins read them; no client writes them, admin or not', async () => {
  await assertSucceeds(as('Z', ADMIN).doc('featureStats/2026-12-23_0').get());
  await assertSucceeds(as('Z', ADMIN).collection('featureStats').get());
  for (const who of [as(null), as('A'), as('A', FAKE)]) { await assertFails(who.doc('featureStats/2026-12-23_0').get()); await assertFails(who.collection('featureStats').get()); }
  for (const who of [as(null), as('A'), as('Z', ADMIN)]) {
    await assertFails(who.doc('featureStats/2026-12-23_0').set({ counts: { 'open.today': 1e9 } }));
    await assertFails(who.doc('featureStats/2026-12-23_0').delete());
  }
});
test('the waitlist is closed to every client, admins too: no get, list, query, create, update or delete', async () => {
  for (const who of [as(null), as('A'), as('Z', ADMIN)]) {
    await assertFails(who.doc('waitlist/abc').get());
    await assertFails(who.collection('waitlist').get());
    await assertFails(who.doc('waitlist/new').set({ email: 'x@example.test' }));
    await assertFails(who.doc('waitlist/abc').update({ email: 'x@example.test' }));
    await assertFails(who.doc('waitlist/abc').delete());   // a data-rights delete goes through waitlistDelete (functions/admin/waitlist.js)
    await assertFails(who.collection('waitlist').where('variant', '==', 'mix').get());
  }
  await getEnv().withSecurityRulesDisabled(async (ctx) => { const s = await ctx.firestore().doc('waitlist/abc').get(); if (!s.exists) throw new Error('seed missing'); });
});
test('the landing history and the admin log stay closed to admins too: restore and Undo go through the functions', async () => {
  await getEnv().withSecurityRulesDisabled(async (ctx) => { const db = ctx.firestore(); await db.doc('siteVersions/00000001').set({ version: 1, config: cfg() }); await db.doc('adminLog/1_a').set({ action: 'waitlistDelete' }); });
  for (const who of [as(null), as('A'), as('A', FAKE), as('Z', ADMIN)]) {
    await assertFails(who.doc('siteVersions/00000001').get()); await assertFails(who.collection('siteVersions').get());
    await assertFails(who.doc('siteVersions/00000002').set({ version: 2, config: cfg() })); await assertFails(who.doc('siteVersions/00000001').delete());
    await assertFails(who.doc('adminLog/1_a').delete()); await assertFails(who.doc('adminLog/1_a').update({ action: 'x' }));
  }
});
