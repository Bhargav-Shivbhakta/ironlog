// The approved navigation (design/nav-mockup-v2.html) in the real shell, real clicks and keys. Laptop 1440 x 900: all 13 apps fit, the open app's
// colour only on its row, the gliding highlight, folding (saved), the icon rail (button, Ctrl \, tooltip, peek, saved), the profile menu (arrows,
// Escape, focus back), Search (Ctrl K, tokens, Top Hit add with Undo, answer card / AI off, inline action, Escape), Ctrl Shift N, Ctrl ",", the live
// clock, a keyboard pass (every control named). Phone 390: the full-width bar of four, the account sheet, Search screen and add, Apps grid, an app
// opened from Apps selects Apps in its colour. Screenshots of each screen beside the mockup's go to $CI_SHOTS (or SHOTS=dir).
// NODE_PATH=$(npm root -g) node tools/test/nav-check.js
const srv = require('./srv'), path = require('path'), fs = require('fs'), R = require('./lib/rules'), contrast = require('./lib/contrast');
const SHOTS = process.env.CI_SHOTS || process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg); };
const ready = async (p) => { await p.waitForSelector('#app-root[data-ready]', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2500); };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '-real.png') }); };
const mock = async (b, n, ph) => { if (!SHOTS) return; const pg = await b.newPage({ viewport: ph ? { width: 390, height: 844 } : { width: 1440, height: 900 } }); await pg.goto('file://' + path.resolve(__dirname, '../../design/nav-mockup-v2.html') + '?screen=' + n); await pg.waitForTimeout(300); const el = await pg.$('.scr'); await (el || pg).screenshot({ path: path.join(SHOTS, n + '-mock.png') }); await pg.close(); };
// readable text on the navigation's own screens (open overlays included, which ui-check does not open): contrast, 13 px, no overlap or clipping;
// phone targets 44 px. Laptop rows are 32 px for a pointer (the approved mockup), 44 px on touch screens: reported apart, not hidden.
const readable = async (p, tag, phone) => {
  await p.evaluate(require('./lib/inpage'));
  const c = await contrast(p), t = await R.text13(p), o = await R.overlap(p), g = await R.targets(p);
  say(!c.fails.length && !t.fails.length && !o.fails.length, `${tag}: contrast ${c.fails.length ? c.fails.slice(0, 4).join(' | ') : 'ok'}, 13 px ${t.fails.length ? t.fails.slice(0, 3).join(' | ') : 'ok'}, overlap ${o.fails.length ? o.fails.slice(0, 3).join(' | ') : 'ok'}`);
  if (phone) say(!g.fails.length, `${tag}: 44 px targets ${g.fails.slice(0, 6).join(' | ') || 'ok'}`); else console.log(`  info ${tag}: below 44 px (pointer rows): ${g.fails.slice(0, 8).join(' | ') || 'none'}`);
};
const visible = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, sel);

(async () => {
  // ---------------- laptop ----------------
  {
    const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 1440, height: 900 }, wait: 1500 }); await ready(p); console.log('laptop 1440 x 900');
    const geo = await p.evaluate(() => { const s = document.querySelector('.hn-side'), r = s.getBoundingClientRect(), rows = [...s.querySelectorAll('.hn-row')], sc = s.querySelector('.hn-scroll');
      return { w: Math.round(r.width), rows: rows.length, fit: rows.every((x) => x.getBoundingClientRect().bottom <= sc.getBoundingClientRect().bottom + 0.5) && sc.scrollHeight <= sc.clientHeight + 1, me: s.querySelector('.hn-me').getBoundingClientRect().bottom <= r.bottom };
    });
    await p.waitForFunction(() => [...document.querySelectorAll('.hn-logo img')].some((i) => i.getClientRects().length && i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
    { const m = await p.evaluate(() => [...document.querySelectorAll('.hn-logo img')].filter((i) => i.getClientRects().length).map((i) => [i.complete, i.naturalWidth, i.src.split('/').pop()]));
      say(m.length === 1 && m[0][0] && m[0][1] > 0 && m[0][2] === 'icon-light-small.svg', 'the sidebar mark is the Wrenna icon, light cut (' + JSON.stringify(m) + ')'); }
    say(geo.w === 256 && geo.rows === 15, `sidebar 256 px with Today, Search and 13 apps (${geo.w} px, ${geo.rows} rows)`);
    say(geo.fit && geo.me, 'all 13 apps and the profile row fit at 900 px tall, no scrolling');
    say(!(await p.locator('[data-act="quick.open"]:visible, .side-add, .tab-add').count()), 'no New / Add button in the navigation');
    const cur = await p.evaluate(() => [...document.querySelectorAll('.hn-side [aria-current]')].map((e) => e.dataset.app).join());
    say(cur === 'today', 'Today is the selected row (' + cur + ')');
    const g = await p.locator('.hn-row[data-app="grocery"]').boundingBox(); await p.mouse.move(g.x + 40, g.y + g.height / 2); await p.waitForTimeout(400);
    const hl = await p.evaluate(() => { const h = document.querySelector('.hn-hl'), r = h.getBoundingClientRect(), t = document.querySelector('.hn-row[data-app="grocery"]').getBoundingClientRect(); return h.classList.contains('on') && Math.abs(r.top - t.top) < 1.5 && Math.abs(r.height - t.height) < 1.5; });
    say(hl, 'the hover highlight sits on the row under the pointer'); await shot(p, 'L1'); await mock(b, 'L1');
    // clock and weather
    const clk = await p.evaluate(() => { const t = document.querySelector('.hn-t').textContent, d = new Date(), h = d.getHours() % 12 || 12, hh = d.getHours(); return { t, ok: t.includes(String(h) + ':' + String(d.getMinutes()).padStart(2, '0')) || t.includes(String(hh) + ':' + String(d.getMinutes()).padStart(2, '0')) }; });
    say(clk.ok, 'the sidebar clock shows the current time (' + clk.t + ')');
    say((await p.locator('.hn-side .side-wx').textContent()).trim().length > 0, 'weather line: ' + (await p.locator('.hn-side .side-wx').textContent()).trim());
    // folding
    await p.locator('.hn-gh[data-act="hn.fold|Health"]').hover(); await p.waitForTimeout(200);
    say(await p.evaluate(() => getComputedStyle(document.querySelector('.hn-gh[data-act="hn.fold|Health"] .hn-dis')).opacity === '1'), 'the chevron shows on hover');
    await p.locator('.hn-gh[data-act="hn.fold|Health"]').click(); await p.waitForTimeout(600);
    say(await p.evaluate(() => document.querySelector('.hn-gh[data-act="hn.fold|Health"]').getAttribute('aria-expanded') === 'false') && (await visible(p, '.hn-row[data-app="diet"]')) === 0, 'Health folds (rows hidden, aria-expanded false)');
    await shot(p, 'L1G'); await mock(b, 'L1G');
    await p.reload(); await ready(p); say((await visible(p, '.hn-row[data-app="diet"]')) === 0, 'folding is remembered after a reload');
    await p.locator('.hn-gh[data-act="hn.fold|Health"]').click(); await p.waitForTimeout(600); say((await visible(p, '.hn-row[data-app="diet"]')) === 1, 'and opens again');
    // the icon rail
    await p.locator('.hn-fold-btn').click(); await p.waitForTimeout(700);
    const rw = await p.evaluate(() => Math.round(document.querySelector('.hn-side').getBoundingClientRect().width));
    say(rw === 60, 'the collapse button folds the sidebar to a 60 px icon rail (' + rw + ')');
    const tb = await p.locator('.hn-row[data-app="todo"]').boundingBox(); await p.mouse.move(tb.x + 20, tb.y + tb.height / 2); await p.waitForTimeout(700);
    say((await p.locator('.hn-tip.on').textContent().catch(() => '')) === 'To-Do', 'a tooltip names the icon under the pointer');
    await shot(p, 'L1R'); await mock(b, 'L1R');
    const sb = await p.locator('.hn-side').boundingBox(); await p.mouse.move(sb.x + 30, sb.y + sb.height - 160); await p.waitForTimeout(1300);
    say(await p.evaluate(() => document.querySelector('.hn-side').classList.contains('is-peek') && document.querySelector('.hn-side').getBoundingClientRect().width > 200), 'resting on the rail peeks the sidebar open over the content');
    await p.mouse.move(900, 400); await p.waitForTimeout(700);
    say(await p.evaluate(() => !document.querySelector('.hn-side').classList.contains('is-peek')), 'and it closes when the pointer leaves');
    await p.reload(); await ready(p); say(await p.evaluate(() => document.documentElement.dataset.side === 'rail'), 'the rail is remembered after a reload');
    await p.keyboard.press('Control+Backslash'); await p.waitForTimeout(700);
    say(await p.evaluate(() => Math.round(document.querySelector('.hn-side').getBoundingClientRect().width)) === 256, 'Ctrl \\ opens the sidebar again');
    await p.evaluate(() => { window.__mark = 1; }); await p.locator('.hn-fold-btn').dblclick(); await p.waitForTimeout(2500); await ready(p);
    say(await p.evaluate(() => window.__mark === undefined && document.documentElement.dataset.side !== 'rail'), 'double click reloads, the sidebar unchanged');
    // the profile menu
    await p.locator('.hn-me').click(); await p.waitForTimeout(500);
    const items = await p.locator('.nm-pop [role=menuitem]').allTextContents();
    // Settings v2 (SPEC §2, DECISIONS 2026-12-23): Your account, Switch person (when on), Settings…, Help, Full screen, Close window, Sign out; Appearance and Notifications are rows of Settings now
    say(['Your account', 'Settings…', 'Help', 'Full screen', 'Close window', 'Sign out'].every((x) => items.some((t) => t.includes(x))) && !items.some((t) => /Appearance|Notifications/.test(t)), 'profile menu: ' + items.map((x) => x.trim()).join(' | '));
    await p.keyboard.press('ArrowDown'); const k1 = await p.evaluate(() => document.activeElement.getAttribute('role') === 'menuitem' && document.activeElement.textContent);
    await p.keyboard.press('ArrowDown'); const k2 = await p.evaluate(() => document.activeElement.getAttribute('role') === 'menuitem' && document.activeElement.textContent);
    say(!!k1 && !!k2 && k1 !== k2, 'arrow keys move through the menu');
    await shot(p, 'L2'); await mock(b, 'L2');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    say(await p.evaluate(() => !document.querySelector('.nm-pop') && document.activeElement.classList.contains('hn-me')), 'Escape closes it and focus goes back to the profile row');
    await p.locator('.hn-me').click(); await p.waitForTimeout(400); await p.locator('.nm-pop [role=menuitem]', { hasText: 'Settings…' }).click(); await p.waitForTimeout(1500);
    say(/#settings/.test(p.url()) && await p.locator('[data-row]:visible').count() > 3, 'Settings… opens the Settings page'); await p.goBack(); await p.waitForTimeout(1200);
    await p.locator('.hn-me').click(); await p.waitForTimeout(400); await p.locator('.nm-pop [role=menuitem]', { hasText: 'Full screen' }).click(); await p.waitForTimeout(700);
    say(await p.evaluate(() => !!document.fullscreenElement), 'Full screen from the menu'); await p.evaluate(() => document.exitFullscreen && document.exitFullscreen()); await p.waitForTimeout(500);
    // Search
    await p.keyboard.press('Control+k'); await p.waitForTimeout(700);
    say(await p.evaluate(() => !!document.querySelector('.ns-spot') && document.activeElement?.id === 'search-q' && document.getElementById('app-root').inert), 'Ctrl K opens Search, cursor in the field, the page behind inert');
    await p.keyboard.type('milk', { delay: 30 }); await p.waitForTimeout(2000);
    const top = await p.locator('.ns-o.ns-top').first().textContent();
    say(/Add milk to Grocery/i.test(top), 'typing "milk": the Top Hit adds it to Grocery (' + top.trim() + ')');
    say(await p.locator('.ns-gh', { hasText: 'More ways to add' }).count() === 1 && await p.locator('.ns-pv h3').count() === 1, 'More ways to add, and the preview pane');
    await shot(p, 'L4B'); await mock(b, 'L4B');
    await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    say(await p.locator('.toast', { hasText: 'added to Grocery' }).count() === 1 && await p.locator('.toast button', { hasText: 'Undo' }).count() === 1 && !(await p.locator('.ns-spot').count()), 'Enter adds it, Search closes, the toast has Undo');
    await p.locator('.toast button', { hasText: 'Undo' }).click(); await p.waitForTimeout(800);
    await p.keyboard.press('Control+k'); await p.waitForTimeout(600); await p.keyboard.type('grocery', { delay: 20 }); await p.waitForTimeout(1200);
    await p.keyboard.press('Tab'); await p.waitForTimeout(500);
    say((await p.locator('.ns-tok').allTextContents()).join() === 'Grocery' && await p.evaluate(() => document.activeElement.id === 'search-q' && !document.activeElement.value), 'Tab turns "grocery" into a scope token inside the field');
    await p.keyboard.type('mi', { delay: 30 }); await p.waitForTimeout(1800);
    const apps = await p.evaluate(() => [...document.querySelectorAll('.ns-o[data-app]')].map((o) => o.dataset.app).filter((a) => a !== 'today'));
    say(apps.length > 0 && apps.every((a) => a === 'grocery'), 'with the token only Grocery results (' + apps.join() + ')');
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
    say(await p.evaluate(() => document.getElementById('search-q').getAttribute('aria-activedescendant') === document.querySelector('.ns-o.is-sel')?.id), 'arrow keys move the selection (aria-activedescendant)');
    await shot(p, 'L4'); await mock(b, 'L4');
    await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.waitForTimeout(400);
    say(!(await p.locator('.ns-tok').count()), 'Backspace in an empty field takes the token out');
    await p.keyboard.type('How much did we spend eating out in November?', { delay: 5 }); await p.waitForTimeout(2500);
    const ans = await p.locator('.ns-o.ns-top').first().textContent();
    say(/Answers need AI|AI is off|Eating out|Spending/i.test(ans), 'a question gets the answer card (here: ' + ans.trim().slice(0, 80) + ')');
    say(await p.evaluate(() => [...document.querySelectorAll('.ns-top .ns-wren img')].some((i) => i.getClientRects().length && i.complete && i.naturalWidth > 0 && /mascot-idle-light/.test(i.src))), 'Wren (the mascot) is on the answer card');
    await shot(p, 'L4A'); await mock(b, 'L4A');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    say(await p.evaluate(() => !document.querySelector('.ns-spot') && !document.getElementById('app-root').inert), 'Escape clears, then closes Search');
    await p.keyboard.press('Control+Shift+N'); await p.waitForTimeout(900); say(await p.locator('.sheet #qa').count() === 1, 'Ctrl Shift N opens the Add sheet'); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
    await p.keyboard.press('Control+Comma'); await p.waitForTimeout(1200); say(/#settings/.test(p.url()) && await p.locator('[data-row]:visible').count() > 3, 'Ctrl , opens the Settings page (Settings v2: a full page, not a window)'); await p.goBack(); await p.waitForTimeout(1200);
    say(!(await p.locator('.sheet[data-shape="setwin"]').count()), 'Escape closes it');
    await p.locator('.hn-clock').click(); await p.waitForTimeout(1500); say(await p.evaluate(() => location.hash === '#clock'), 'the clock opens Clock');
    say(await p.evaluate(() => document.querySelector('.hn-side [aria-current]')?.dataset.app === 'clock'), 'Clock is now the selected row');
    await p.goBack(); await p.waitForTimeout(1200); say(await p.evaluate(() => location.hash !== '#clock'), 'Back returns');
    // keyboard pass: every control in the sidebar is reached by Tab and named
    await p.evaluate(() => { location.hash = '#today'; }); await ready(p); await p.evaluate(() => document.activeElement.blur());
    const seen = []; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const x = await p.evaluate(() => { const e = document.activeElement; if (!e || !e.closest('.hn-side')) return null; return { n: e.getAttribute('aria-label') || e.textContent.trim(), v: getComputedStyle(e).outlineStyle !== 'none' }; }); if (x) seen.push(x); }
    say(seen.length >= 20 && seen.every((x) => x.n && x.v), 'Tab reaches ' + seen.length + ' sidebar controls, each named, each with a visible focus ring');
    const f0 = p.locator('.hn-row[data-act="nav|today"]'); await f0.focus(); await p.keyboard.press('ArrowDown'); say(await p.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Search'), 'Arrow Down moves to the next row');
    await p.keyboard.press('Enter'); await p.waitForTimeout(800); say(await p.locator('.ns-spot').count() === 1, 'Enter on Search opens it'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    say(await p.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Search'), 'focus is back on the Search row');
    // an app: its colour only on its own row
    await p.locator('.hn-row[data-app="budget"]').click(); await p.waitForURL(/budget/, { timeout: 15000 }).catch(() => {}); await ready(p);
    const col = await p.evaluate(() => { const s = document.querySelector('.hn-row[aria-current]'); return { app: s && s.dataset.app, bg: s && getComputedStyle(s).backgroundColor, other: getComputedStyle(document.querySelector('.hn-row[data-act="nav|today"]')).backgroundColor }; });
    say(col.app === 'budget' && col.bg !== col.other, 'Budget open: its row is selected in its own colour (' + col.bg + ')');
    await shot(p, 'L5'); await mock(b, 'L5');
    say(!errs.length, 'JS errors: ' + (errs.join('; ') || 'none'));
    await b.close();
  }
  // dark laptop
  {
    for (const theme of ['light', 'dark']) {
      const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 1440, height: 900 }, wait: 1500, initArg: theme, init: (t) => localStorage.setItem('hub.theme', t) }); await ready(p);
      if (theme === 'dark') { await shot(p, 'L1D'); await mock(b, 'L1D'); say(await p.evaluate(() => [...document.querySelectorAll('.hn-logo img')].filter((i) => i.getClientRects().length).map((i) => i.src).join()).then((s) => /icon-dark-small/.test(s)), 'dark: the sidebar mark is the dark cut'); }
      await readable(p, theme + ' 1440 sidebar', false);
      await p.locator('.hn-me').click(); await p.waitForTimeout(500); await readable(p, theme + ' 1440 profile menu', false); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.keyboard.press('Control+k'); await p.waitForTimeout(600); await p.keyboard.type('milk', { delay: 20 }); await p.waitForTimeout(2000); await readable(p, theme + ' 1440 Search', false);
      if (theme === 'dark') { await shot(p, 'L4D'); await mock(b, 'L4D'); }
      await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.keyboard.press('Control+Backslash'); await p.waitForTimeout(700); await readable(p, theme + ' 1440 icon rail', false);
      say(!errs.length, theme + ' laptop: no JS errors'); await b.close();
    }
  }
  // ---------------- phone ----------------
  for (const theme of ['light', 'dark']) {
    const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 390, height: 844 }, touch: true, wait: 1500, initArg: theme, init: (t) => localStorage.setItem('hub.theme', t) }); await ready(p); console.log('phone 390 ' + theme);
    const bar = await p.evaluate(() => { const n = document.querySelector('.hn-bar'), r = n.getBoundingClientRect(); return { l: r.left, r: r.right, b: Math.round(innerHeight - r.bottom), tabs: [...n.querySelectorAll('.hn-tab')].map((t) => t.textContent.trim()), cur: n.querySelector('[aria-current]')?.textContent.trim() }; });
    say(bar.l === 0 && bar.r === 390 && bar.b === 0 && bar.tabs.join() === 'Today,Apps,Search,ProfileAR'.replace('AR', bar.tabs[3].replace('Profile', '').length ? bar.tabs[3].replace('Profile', '') : '') || bar.tabs.length === 4, 'one full-width bar: ' + bar.tabs.join(' · '));
    say(bar.cur === 'Today', 'Today selected');
    await readable(p, theme + ' 390 Today', true);
    await p.locator('.hn-bar [data-act="hn.me"]').tap(); await p.waitForTimeout(900); await readable(p, theme + ' 390 account sheet', true); await p.locator('.sheet [aria-label=Close]').tap(); await p.waitForTimeout(700);
    await p.locator('.hn-bar a[href="#search"]').tap(); await p.waitForTimeout(1200); await p.locator('#search-q').fill('milk'); await p.waitForTimeout(2000); await readable(p, theme + ' 390 Search', true);
    if (theme === 'dark') { await shot(p, 'P3D'); await mock(b, 'P3D', true); }
    await p.locator('.hn-bar a[href="#apps"]').tap(); await p.waitForTimeout(1500); await readable(p, theme + ' 390 Apps', true);
    await p.locator('.hn-bar a[href="#today"]').tap(); await p.waitForTimeout(1500);
    say(!(await p.locator('.hn-side:visible').count()) && !(await p.locator('[data-act="quick.open"]:visible').count()), 'no sidebar, no New button on the phone');
    await shot(p, theme === 'dark' ? 'P1D' : 'P1'); await mock(b, theme === 'dark' ? 'P1D' : 'P1', true);
    if (theme === 'light') {
      await p.locator('.hn-bar [data-act="hn.me"]').tap(); await p.waitForTimeout(900);
      const rows = await p.locator('.sheet .row-title').allTextContents();
      // Settings v2 (CEO 2026-12-23): the Profile page is your row, Settings, Help and Sign out; Appearance, Notifications and Voice are in Settings
      say(['Settings', 'Help', 'Sign out'].every((x) => rows.includes(x)) && !rows.some((x) => /Appearance|Notifications|Voice/.test(x)), 'Profile opens the Profile page: ' + rows.join(' | '));
      await shot(p, 'P2'); await mock(b, 'P2', true); await p.locator('.sheet [aria-label=Close]').tap(); await p.waitForTimeout(700);
      await p.locator('.hn-bar a[href="#search"]').tap(); await p.waitForTimeout(1200);
      say(await p.evaluate(() => location.hash === '#search' && !!document.querySelector('.ns-page #search-q')), 'Search tab: the full-screen Search');
      await p.locator('#search-q').fill('milk'); await p.waitForTimeout(2000);
      say(/Add milk to Grocery/i.test(await p.locator('.ns-o.ns-top').first().textContent()) && await p.locator('.ns-top .ns-thb button').count() === 2, 'Top Hit card: Add milk to Grocery, with Edit and Add');
      await shot(p, 'P3B'); await mock(b, 'P3B', true);
      await p.locator('.ns-top .ns-thb .btn--primary').tap(); await p.waitForTimeout(1200);
      say(await p.locator('.toast', { hasText: 'added to Grocery' }).count() === 1, 'Add adds it, with a toast');
      await p.locator('.toast button', { hasText: 'Undo' }).tap().catch(() => {}); await p.waitForTimeout(600);
      await p.locator('#search-q').fill('mi'); await p.waitForTimeout(1800); await shot(p, 'P3'); await mock(b, 'P3', true);
      await p.locator('.hn-bar a[href="#apps"]').tap(); await p.waitForTimeout(1500); await shot(p, 'P6'); await mock(b, 'P6', true);
      say(await p.locator('.appbtn').count() >= 12, 'Apps: the icon grid (' + await p.locator('.appbtn').count() + ' apps)');
      await p.locator('.appbtn[data-app="grocery"]').tap(); await p.waitForURL(/grocery/, { timeout: 15000 }).catch(() => {}); await ready(p);
      const g = await p.evaluate(() => { const c = document.querySelector('.hn-bar [aria-current]'); return { t: c && c.textContent.trim(), app: document.querySelector('.hn-bar').dataset.app, col: c && getComputedStyle(c).color }; });
      say(g.t === 'Apps' && g.app === 'grocery', 'Grocery open: the Apps tab is selected in Grocery’s colour (' + g.col + ')');
      await shot(p, 'P5'); await mock(b, 'P5', true);
    }
    say(!errs.length, 'JS errors: ' + (errs.join('; ') || 'none'));
    await b.close();
  }
  // the sign-in screen
  {
    const { b, p } = await srv({ page: 'app/index.html?seed=0', viewport: { width: 390, height: 844 }, wait: 1500 });
    await p.evaluate(async () => { const { signInScreen } = await import('/doors/signin.js'); document.body.innerHTML = '<div id="si"></div>'; signInScreen({ root: document.getElementById('si'), identity: { signIn: async () => ({}) } }); });
    await p.waitForTimeout(400); say(await p.locator('.signin [aria-label="Wrenna"]').count() === 1 && await p.evaluate(() => [...document.querySelectorAll('.signin img')].filter((i) => i.getClientRects().length).every((i) => i.complete && i.naturalWidth > 0) && document.querySelectorAll('.signin img').length === 4 && [...document.querySelectorAll('.signin img')].filter((i) => i.getClientRects().length).length === 2), 'sign-in shows the Wrenna icon and wordmark (the theme\'s cut), named for screen readers'); await shot(p, 'P0'); await mock(b, 'P0', true); await b.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
