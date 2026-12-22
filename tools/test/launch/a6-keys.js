#!/usr/bin/env node
// A6 "Accessible", the keyboard and label part (buttons.js covers the pixel contrast of every control). On the app's door at 390 and 1440:
//   labels   every visible control has an accessible name (aria-label / labelledby / text / title / alt / <label>)
//   tab      Tab walks the controls and never drops focus onto <body>
//   enter    Enter on the first action control keeps focus on a control after the redraw (not <body>)
//   escape   a sheet opened from the page closes on Escape and focus goes back to a control
//   motion   with reduced motion on, no animation longer than 1 ms runs after a tap
//   node tools/test/launch/a6-keys.js <app> [page]          exit 1 on any FAIL
const srv = require('../srv'), A = require('./apps');
const app = process.argv[2], page = process.argv[3] || (app && A.door(app)); if (!A.APPS.includes(app)) { console.log('usage: a6-keys.js <app> [page]'); process.exit(2); }
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const CTRL = 'button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],[role=checkbox],[role=slider],[data-act]';
const active = (p) => p.evaluate(() => { const e = document.activeElement; return !e || e === document.body || e === document.documentElement ? '' : (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40); });
(async () => {
  for (const w of [390, 1440]) {
    const tag = ` (${app}, ${w})`, { b, p } = await srv({ page, viewport: { width: w, height: 900 }, touch: w <= 700, wait: 6000 });
    try {
      const unnamed = await p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"],[inert]')).filter((e) => {
        const lab = e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || '').join('') || e.innerText || e.title || e.getAttribute('placeholder') || (e.querySelector('img[alt]') || {}).alt || (e.id && (document.querySelector(`label[for="${e.id}"]`) || {}).textContent) || (e.closest('label') || {}).textContent || e.value;
        return !String(lab || '').trim(); }).map((e) => (e.dataset.act || e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : '')).slice(0, 40)), CTRL);
      say(!unnamed.length, `labels: every control has a name${tag}` + (unnamed.length ? ' | ' + [...new Set(unnamed)].slice(0, 8).join(' ') : ''));
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      const seen = new Set(); let lost = 0;
      for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const a = await active(p); if (!a) lost++; else seen.add(a); }
      const wraps = Math.ceil(40 / Math.max(seen.size, 1)) + 1;   // each lap past the last control passes the page once
      say(seen.size >= 3 && lost <= wraps, `tab: Tab reaches the controls (${seen.size} distinct) and only leaves them when it wraps (${lost} of 40 on <body>, ${wraps} allowed)${tag}`);
      // Enter on the first action control that stays on the page
      const acts = await p.evaluate(() => [...document.querySelectorAll('[data-act]')].filter((e) => e.getClientRects().length && !/^(open\||nav\||view\.back|stack\.|lay\.|set\.|sheet\.close)/.test(e.dataset.act)).map((e) => e.dataset.act).slice(0, 25));
      if (acts.length) {
        await p.evaluate((a) => { const e = [...document.querySelectorAll('[data-act]')].find((x) => x.dataset.act === a); e.setAttribute('tabindex', e.getAttribute('tabindex') || '0'); e.focus(); }, acts[0]);
        await p.keyboard.press('Enter'); await p.waitForTimeout(900);
        const sheet = await p.locator('.sheet,[role=dialog]').count();
        say(!!(await active(p)), `enter: focus stays on a control after Enter on ${acts[0]}${sheet ? ' (it opened a sheet)' : ''}${tag}`);
        if (sheet) { await p.keyboard.press('Escape'); await p.waitForTimeout(700); }
      } else say(false, `enter: no action control found on the page${tag}`);
      // Escape: find a control that opens a sheet
      let opened = null;
      for (const a of acts) {
        await p.evaluate((x) => { const e = [...document.querySelectorAll('[data-act]')].find((y) => y.dataset.act === x); e && e.focus(); }, a);
        await p.keyboard.press('Enter'); await p.waitForTimeout(700);
        if (await p.locator('.sheet:visible,[role=dialog]:visible').count()) { opened = a; break; }
      }
      if (opened) {
        await p.keyboard.press('Escape'); await p.waitForTimeout(800);
        const left = await p.locator('.sheet:visible,[role=dialog]:visible').count();
        say(!left && !!(await active(p)), `escape: the sheet from ${opened} closes on Escape and focus goes back to a control${tag}` + (left ? ' | still open' : ''));
      } else console.log(`info escape: no control of the first ${acts.length} opened a sheet by keyboard${tag} (MANUAL)`);
      // reduced motion
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForTimeout(5000);
      const acts2 = await p.evaluate(() => [...document.querySelectorAll('[data-act]')].filter((e) => e.getClientRects().length && !/^(open\||nav\||lay\.)/.test(e.dataset.act)).slice(0, 4).map((e) => e.dataset.act));
      const long = [];
      for (const a of acts2) {
        await p.evaluate((x) => { const e = [...document.querySelectorAll('[data-act]')].find((y) => y.dataset.act === x); e && e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }, a); await p.waitForTimeout(60);
        long.push(...(await p.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running' && (x.effect && x.effect.getComputedTiming().duration) > 1).map((x) => x.animationName || x.transitionProperty || 'animation'))));
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      }
      say(!long.length, `motion: no animation over 1 ms with reduced motion on (${acts2.length} taps)${tag}` + (long.length ? ' | ' + [...new Set(long)].slice(0, 5).join(' ') : ''));
    } catch (e) { say(false, 'harness: ' + e.message.split('\n')[0] + tag); }
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
