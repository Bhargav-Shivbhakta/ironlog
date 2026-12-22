// The newer To-Do screens on the real door, with pictures: a place on a task (and it rings on arriving), Add to calendar, a pasted email, AI off, settings.
//   node features/todo/new-check.js      pictures go to $CI_SHOTS, else /home/claude/work/review/todo/new
const fs = require('fs'), path = require('path'), srv = require('../../tools/test/srv');
const OUT = process.env.CI_SHOTS || '/home/claude/work/review/todo/new'; fs.mkdirSync(OUT, { recursive: true });
const SH = ':is(.sheet,.t-page) ';
let fails = 0; const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
(async () => {
  for (const width of [390, 1440]) {
    const { b, p, errs, ctx } = await srv({ page: 'app/todo/index.html', viewport: { width, height: width < 700 ? 844 : 900 }, touch: width < 700, wait: 500 }), at = width + ':';
    // To-Do's own door on a laptop is the laptop page; a phone shows the widget
    const lap = width > 700, W = lap ? '.td-lap ' : '.widget[data-type="todo"] ', ROW = lap ? '.trw' : '.wl', NAME = lap ? '.tx' : '.tb';
    const click = async (s) => { await p.locator(s).first().click({ timeout: 5000 }); await p.waitForTimeout(600); };
    const shot = (n) => p.screenshot({ path: path.join(OUT, `${n}-${width}.png`) });
    const toast = () => p.locator('.toast').allTextContents().then((x) => x.join(' '));
    try {
      // the test page is plain http, where browsers refuse location: a stand-in device that the check can move
      await ctx.addInitScript(() => { const at = { latitude: 51.5, longitude: -0.12, accuracy: 20 }, watch = new Set(), fix = () => ({ coords: { ...at } });
        Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (ok) => ok(fix()), watchPosition: (ok) => { watch.add(ok); setTimeout(() => ok(fix()), 50); return watch.size; }, clearWatch: () => watch.clear() } });
        Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'granted' }) } });
        window.__move = (latitude) => { at.latitude = latitude; watch.forEach((f) => f(fix())); }; });
      await p.reload();
      await p.waitForSelector(W + '[data-in^="td.add|"]', { timeout: 20000 }); await p.waitForTimeout(400);
      await p.locator(W + '[data-in^="td.add|"]').first().fill('Pick up the parcel today 6pm'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      await click(W + ROW + ':has-text("Pick up the parcel") ' + NAME); if (lap) await click(W + '.insp h2 button');
      await p.locator(SH + '[data-form="td.ts.placeadd"] input').fill('Post office'); await click(SH + '[data-form="td.ts.placeadd"] button');
      check(await p.locator(SH + '[data-act^="td.ts.place|"][aria-pressed="true"]:has-text("Post office")').count() === 1, at + ' a place is saved and chosen');
      await p.locator(SH + '[data-form="td.ts.placeadd"]').scrollIntoViewIfNeeded(); await shot('task-place');
      await p.locator(SH + '[data-act="td.ts.cal"]').scrollIntoViewIfNeeded(); await click(SH + '[data-act="td.ts.cal"]');
      check(/Added to your calendar/.test(await toast()), at + ' Add to calendar says so, with Undo'); await shot('task-calendar');
      await p.keyboard.press('Escape'); await p.waitForTimeout(900);
      await p.evaluate(() => window.__move(51.52)); await p.waitForTimeout(1500);
      await p.evaluate(() => window.__move(51.5)); await p.waitForTimeout(1500);
      check(/When I reach Post office/.test(await toast()), at + ' arriving rings the reminder'); await shot('place-ring');
      await click(W + (lap ? '[data-act^="td.menu|lapmore|"]' : '[data-act^="td.menu|tmore|"]')); await click('.menu [data-act="td.sheet|capture"]');
      check(await p.locator(SH + '[data-act="td.sheet|settings"]:has-text("AI is off")').count() === 1, at + ' AI off is shown where AI would be');
      await p.locator(SH + '[data-in="td.cap.text"]').fill('From: Jo\nSubject: Sign the lease friday\n\nSee https://example.com/lease'); await click(SH + '[data-act="td.cap.go"]');
      check(await p.locator(SH + '.wl:has-text("Sign the lease")').count() === 1 && await p.locator(SH + '.wl:has-text("No day")').count() === 0, at + ' a pasted email is one task, and shows the day from its subject'); await shot('capture-email');
      await p.goto('http://hub.test/app/todo/index.html#todo-settings'); await p.reload(); await p.waitForSelector(SH + '[data-chg="td.set|pushOn"]', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(600);
      if (await p.locator(SH + '[data-chg="td.set|pushOn"]').count()) await p.locator(SH + '[data-chg="td.set|pushOn"]').scrollIntoViewIfNeeded(); await shot('settings');
    } catch (e) { check(false, `${at} ${e.message.split('\n')[0]}`); await shot('failed').catch(() => {}); }
    check(!errs.length, `${at} no JS errors ${errs.join(' | ')}`); await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'new screens: all passed'); process.exit(fails ? 1 : 0);
})();
