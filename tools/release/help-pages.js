#!/usr/bin/env node
'use strict';
/* The help centre (LAUNCH-READINESS SU-1): static pages in app/help/, written from the text below so every page has the same head,
   the door pages' own Content-Security-Policy, the brand name from core/brand.js and the support address in one place.
     node tools/release/help-pages.js          writes app/help/*.html
     node tools/release/help-pages.js --check  exit 1 if a page differs from what this file makes (tools/release/launch-ops.test.js runs it)
   The release build copies app/help/ into dist/ like every page under app/ (and help.css, tools/release/build.js).
   SUPPORT / PRIVACY / SECURITY below are placeholders on the reserved .example domain: the CEO sets the real addresses here (docs/RELEASE.md
   section K), runs this file, and the production deploy refuses to run while "wrenna.example" is still in a page (.github/workflows/deploy.yml). */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'app/help');
const BRAND = /name: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'core/brand.js'), 'utf8'))[1];
const SUPPORT = 'support@wrenna.example', PRIVACY = 'privacy@wrenna.example', SECURITY = 'security@wrenna.example';
const CSP = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8'))[1];
const mail = (a) => `<a href="mailto:${a}">${a}</a>`;
// search and share previews (launch ops 2026-12-23, MK-2/MK-3): the public address and preview image of the landing (site/landing/sections/registry.json site)
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/landing/sections/registry.json'), 'utf8')).site;
const escA = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
// the description: the page's first paragraph, cut at a word before 160 characters
const descOf = (p) => { const t = plain((/<p>([\s\S]*?)<\/p>/.exec(p.body) || [0, p.title])[1]); return t.length <= 160 ? t : t.slice(0, 157).replace(/\s+\S*$/, '') + '…'; };
const B = BRAND;

const PAGES = [
  { file: 'getting-started', title: 'Getting started', body: `
<p>${B} keeps the everyday things of a household in one place: food, training, plans, chores, shopping, money and more. Each app works on its own, and they share what makes sense (a meal you plan in Diet can fill the shopping list in Grocery).</p>
<h2>Open the app</h2>
<ol><li>Open ${B} in your browser on your phone or computer.</li><li>Sign in with your email and a password. Use your own account: each person in a household has their own.</li><li>Choose the apps you want on Today. You can change them at any time in Settings.</li></ol>
<h2>Put it on your home screen</h2>
<ul><li><strong>iPhone or iPad:</strong> in Safari, tap Share, then <em>Add to Home Screen</em>.</li><li><strong>Android:</strong> in Chrome, open the menu, then <em>Install app</em>.</li><li><strong>Computer:</strong> in Chrome or Edge, use the install button in the address bar.</li></ul>
<h2>Works without a connection</h2>
<p>Once an app has opened online, it keeps working offline. What you change offline is saved on the device and sent when you are back online.</p>
<h2>Reminders and notifications</h2>
<p>Reminders ring while ${B} is open. To get them when it is closed, allow notifications when the app asks (it asks the first time you set a reminder, never at first open). On iPhone, notifications need the app on the home screen.</p>
<h2>Larger text and dark mode</h2>
<p>Settings has text size, light or dark, and the look of the app. ${B} also follows your device's text size.</p>` },
  { file: 'sharing', title: 'Sharing and access levels', body: `
<p>Your data is yours. Nothing is shared until you share it, and you can stop at any time.</p>
<h2>Your household</h2>
<ul><li>A household is you and one partner, plus people without an account (for example a child, for chores).</li>
<li>Your partner can <strong>see</strong> your shared apps by default. They can <strong>edit</strong> only the apps where you turn on editing, one switch per app. You can take it back at any time.</li></ul>
<h2>Circles: sharing one app with other people</h2>
<p>A circle shares one app with a few people, for example a training buddy or a family to-do list. Each person has a role:</p>
<ul><li><strong>Can see</strong>: reads what the circle shares.</li><li><strong>Can edit</strong>: adds and changes things in the circle.</li><li><strong>Can set the plan</strong> (coach): may change the plan in that app, nothing else. A coach in ${B} is not a checked professional.</li><li><strong>Owner</strong>: made the circle; adds and removes people and changes roles.</li></ul>
<p>An invite is a link or code you send yourself. It works once, for 72 hours. Before joining, the person sees who invited them, the app, the role and what they will see. We never read your contacts.</p>
<h2>Links for people without an account</h2>
<ul><li><strong>Chores helper link:</strong> a cleaner or a child can tick chores from a link. It shows only the chores you chose and ends when you stop it.</li><li><strong>Skin clinician link:</strong> shares a summary you choose with a clinician for a few days.</li></ul>
<h2>Pause or stop</h2>
<ul><li><strong>Pause sharing</strong> on Today or in Settings stops all sharing for 24 hours, with Undo.</li><li>Settings &rarr; Sharing lists everything you share, with whom and how, each with a Stop button.</li><li>You can report or block a person from their name in a circle.</li></ul>` },
  { file: 'privacy', title: 'Privacy and your data', body: `
<p>This page explains in plain words what ${B} keeps and what you can do about it. The privacy policy is the full legal text.</p>
<!-- CEO: link the lawyer's privacy policy and the health-data page here when they are live (LAUNCH-READINESS LG-2, LG-3). -->
<h2>What we keep</h2>
<ul><li>Your account: email address and sign-in details.</li><li>What you put in the apps you use, saved in your account and on your devices so they work offline.</li><li>For paid plans: the plan and its dates (the payment itself is handled by our payment provider; we never see your card).</li></ul>
<h2>What we do not do</h2>
<ul><li>No ads, no selling of data, no third-party analytics or tracking scripts.</li><li>Error reports from the app hold no name, email, address or record content: only the app version, the screen and the technical error.</li><li>Notifications on the lock screen say little by default (for example "A small reminder"), so others cannot read your health or money there.</li></ul>
<h2>AI features</h2>
<p>AI features are off until you agree to them. When you use one, only what that task needs is sent to our AI provider, and the answer is a suggestion you can change. ${B} is not a doctor, dietitian or financial adviser.</p>
<h2>Download everything</h2>
<p>Settings &rarr; Privacy and data &rarr; <strong>Export all my data</strong>: one file with everything in it. Your export is kept for 7 days; the download link is made fresh each time. You can also write to ${mail(PRIVACY)} from the email of your account.</p>
<h2>Delete your account</h2>
<p>Settings &rarr; Privacy and data &rarr; <strong>Delete account</strong>. We offer you a copy of your data first. Deletion happens after 14 days, so you can change your mind; you can also delete at once after signing in again. If you pay through an app store, cancel the plan in the store too.</p>
<h2>Questions</h2>
<p>Write to ${mail(PRIVACY)}.</p>` },
  { file: 'billing', title: 'Plans, trial and billing', body: `
<p>Today, Clock and Calendar are free. The other apps come in bundles:</p>
<ul><li><strong>Body:</strong> Training, Diet, Water, Skin, Pledge.</li><li><strong>Day:</strong> To-Do, Schedule, and the extras in Clock.</li><li><strong>Home:</strong> Grocery with Cook, Budget, Chores, Notes and lists.</li><li><strong>Everything:</strong> all of them, and the plan covers your household partner too.</li></ul>
<p>Prices are shown in the app, with tax, before you buy.</p>
<!-- CEO: the bundle list and prices are still to be confirmed (docs/security/ENTITLEMENTS.md section 2). Update this page with the final list. -->
<h2>Free trial</h2>
<p>One free trial per person: 14 days of every bundle. You need a verified email to start it.</p>
<h2>Cancel</h2>
<ul><li>Bought on the web: use the <strong>Manage subscription</strong> link in the receipt email from our payment provider, or write to ${mail(SUPPORT)}.</li>
<!-- Eng: name the in-app Plan screen here once it exists (LAUNCH-READINESS BL-4). --><li>Bought in an app store: cancel in the store's subscription settings.</li><li>After you cancel, the plan runs to the end of the period you paid for.</li></ul>
<h2>If a payment fails</h2>
<p>You keep access for a few days while the payment is tried again. Update your payment details from the payment provider's email.</p>
<h2>When a plan ends</h2>
<p>Nothing is deleted. You can still see, download and delete everything you saved; adding new things in a paid app needs the plan again.</p>
<h2>Refunds</h2>
<p>Write to ${mail(SUPPORT)} with the email of your account.</p>
<!-- CEO: link the refund policy when it is written (LAUNCH-READINESS LG-17). -->` },
  { file: 'apps', title: 'The apps, one by one', body: `
<p>The basics of each app. Every app has its own colour, and its widget can sit on Today.</p>
<h2 id="today">Today</h2><p>Your day at a glance: the widgets you chose, what is due, and quick add. Free.</p>
<h2 id="calendar">Calendar</h2><p>Events, birthdays and yearly days for the household. You can bring in other calendars (Google, Microsoft, iCloud). Free.</p>
<h2 id="clock">Clock</h2><p>Reminders, focus sessions, timers, a stopwatch and world clocks. Reminders ring while the app is open, and as notifications if you allow them. Free; focus extras are in Day.</p>
<h2 id="training">Training</h2><p>Log workouts and cardio, follow a plan, and see your progress. The exercise library has instructions for each move.</p>
<h2 id="diet">Diet</h2><p>Log meals, find foods by name or barcode, keep recipes and meal plans. Targets are for adults only, and you can use Diet without targets.</p>
<h2 id="water">Water</h2><p>Log drinks in one tap and set a daily goal.</p>
<h2 id="skin">Skin</h2><p>Your routine, your products and their use-by dates, and check-ins over time. Patch test anything new; ${B} is not a dermatologist.</p>
<h2 id="pledge">Pledge</h2><p>A promise to yourself with a small job if it slips. ${B} never takes money.</p><p>A photo you add to show a day was done is kept for 7 days, then deleted. Photos you added before this change are all kept. Only your referee sees a photo, and only if you switch that on.</p>
<h2 id="todo">To-Do</h2><p>Tasks and lists, repeats, Up next, and reminders by time or by place (place reminders work while the app is open).</p>
<h2 id="schedule">Schedule</h2><p>The blocks of your week, your routines, and ticking them off as you go.</p>
<h2 id="grocery">Grocery</h2><p>The shopping list, the pantry and the week's shop; Cook turns recipes into a list.</p>
<h2 id="budget">Budget</h2><p>Spending by category, bills, debts and accounts, personal or shared with the household. Estimates are from your own numbers, not financial advice.</p>
<h2 id="chores">Chores</h2><p>Who does what and when, with a helper link for people without an account.</p>
<h2 id="notes">Notes and lists</h2><p>Sticky notes and checklists, on their own or shared.</p>` },
  { file: 'contact', title: 'Contact us', body: `
<div class="help-card"><p><strong>Help with the app, your plan or a refund</strong></p><p>${mail(SUPPORT)}</p><p class="help-note">Say which app and device you use. Never send your password: we will never ask for it.</p></div>
<div class="help-card"><p><strong>Privacy and your data</strong></p><p>${mail(PRIVACY)}</p></div>
<div class="help-card"><p><strong>Report a security problem</strong></p><p>${mail(SECURITY)}</p><p class="help-note">Please give us a chance to fix it before you tell others. We do not take legal action against good-faith research that respects people's data.</p></div>
<div class="help-card"><p><strong>Something looks wrong in the app?</strong></p><p>If the app shows <em>Could not start</em>, press <strong>Send report</strong>. It sends the technical error only, nothing about you.</p></div>` },
];
const INDEX = { file: 'index', title: 'Help', body: `
<p>Short answers about ${B}. Can't find yours? ${'<a href="contact.html">Contact us</a>'}.</p>
<ul class="help-list">${PAGES.map((p) => `<li><a href="${p.file}.html">${p.title}</a></li>`).join('')}</ul>` };

function page(p) {
  return `<!doctype html>
<html lang="en" data-look="precision" data-theme="light" data-size="compact">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="only light">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${p.title} · ${B} Help</title>
<meta name="description" content="${escA(descOf(p))}">
<link rel="canonical" href="${SITE.origin}/app/help/${p.file}.html">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${B}">
<meta property="og:title" content="${escA(p.title + ' · ' + B + ' Help')}">
<meta property="og:description" content="${escA(descOf(p))}">
<meta property="og:url" content="${SITE.origin}/app/help/${p.file}.html">
<meta property="og:image" content="${SITE.origin}/${SITE.ogImage}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../design/brand/wrenna/favicon/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../design/kit/index.css">
<link rel="stylesheet" href="help.css">
</head>
<body>
<!-- Written by tools/release/help-pages.js: edit the text there, then run it. -->
<main class="help">
<header class="help-top"><img src="../../design/brand/wrenna/icon-light-small.svg" alt="" width="32" height="32"><a href="index.html">${B} Help</a></header>
<h1>${p.title}</h1>
${p.body.trim()}
<footer class="help-foot">${p.file === 'index' ? '' : '<a href="index.html">All help</a>'}<a href="contact.html">Contact</a><a href="../">Open ${B}</a></footer>
</main>
</body>
</html>
`;
}
const all = () => [INDEX, ...PAGES].map((p) => ({ file: `${p.file}.html`, html: page(p) }));
if (require.main === module) {
  const check = process.argv.includes('--check'); let bad = 0; fs.mkdirSync(OUT, { recursive: true });
  for (const { file, html } of all()) { const f = path.join(OUT, file); if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== html) { console.error('differs: app/help/' + file); bad++; } } else fs.writeFileSync(f, html); }
  console.log(check ? (bad ? `${bad} help pages differ: run node tools/release/help-pages.js` : 'help pages: OK') : `wrote ${all().length} pages to app/help/`); process.exit(bad ? 1 : 0);
}
module.exports = { all, PAGES, SUPPORT, PRIVACY, SECURITY, BRAND };
