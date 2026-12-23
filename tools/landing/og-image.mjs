#!/usr/bin/env node
// The picture a link to the landing shows when it is shared (Open Graph, 1200 x 630): the mix page's first screen, the real app on
// sample data, taken from the built page. Run after the hero changes:
//   NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/og-image.mjs --base http://127.0.0.1:8941
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/landing/sections/registry.json'), 'utf8'));
const out = path.join(ROOT, 'site', reg.site.ogImage);
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
await p.goto(arg('base', 'http://127.0.0.1:8941') + '/site/landing/mix/', { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
// the hero fills the picture: no sticky bar, the hero's own padding trimmed to fit 630 px
await p.addStyleTag({ content: '.ls-c2-nav{position:static!important} .ls-c2-hero-playground .hero{padding-block:8px 0!important;min-height:0!important}' });
await p.waitForTimeout(600);
await p.screenshot({ path: out, type: 'png' });
await b.close();
console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
