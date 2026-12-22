#!/usr/bin/env node
'use strict';
// The server checks a published landing config with the landing page's own rules. A functions deploy uploads only functions/, so copies of
// site/landing/config.js and registry.js live in functions/admin/site/. Run after either changes:  node tools/admin/sync-landing.js
// (functions/test/admin.test.js fails while a copy differs.)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const PAIRS = [['site/landing/config.js', 'functions/admin/site/config.mjs'], ['site/landing/registry.js', 'functions/admin/site/registry.mjs']];
if (require.main === module) { fs.mkdirSync(path.join(ROOT, 'functions/admin/site'), { recursive: true }); for (const [from, to] of PAIRS) fs.copyFileSync(path.join(ROOT, from), path.join(ROOT, to)); console.log('landing rules copied to functions/admin/site/'); }
module.exports = { PAIRS };
