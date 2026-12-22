// Today's cards and the new controls, by real clicks on the release build: node tools/test/today-cards.js [--shots dir]
const { chromium } = require('playwright'), { spawn, execSync } = require('child_process'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..'), DIST = path.join(os.tmpdir(), 'today-cards-dist');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let fails = 0;
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what); };
(async () => {
  execSync(`node tools/release/build.js --no-budget --out "${DIST}"`, { cwd: ROOT, stdio: 'ignore' });
  const server = spawn('python3', ['-m', 'http.server', '8768', '--directory', DIST], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
  const browser = await chromium.launch(), errors = [];
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('http://localhost:8768/app/index.html'); await p.waitForSelector('.day-card', { state: 'attached', timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2000);
    const one = (s) => p.locator(s).filter({ visible: true }).first();
    const tap = async (s) => { try { await one(s).click({ timeout: 5000 }); await p.waitForTimeout(1200); return true; } catch { check(false, `${w} click ${s}`); return false; } };
    const cards = () => p.locator('.day-card').evaluateAll((l) => l.map((e) => e.dataset.card));
    const toast = () => p.evaluate(() => [...document.querySelectorAll('.toast')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '));
    const dialog = async () => (await p.locator('[role=dialog]').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const shut = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(800); };
    const go = async (hash) => { await p.evaluate((x) => { location.hash = x; }, hash); await p.waitForTimeout(2500); };
    const undo = () => tap('.toast button');
    check((await cards()).includes('onboard'), `${w} onboarding card on a first run`);
    if (shots) await p.screenshot({ path: `${shots}/today-cards-${w}.png`, fullPage: true });
    if (await tap('[data-act="day.onboard"]')) { check(/Step 1 of 5/.test(await dialog()), `${w} onboarding opens at step 1 of 5`); await shut(); }
    if ((await cards()).includes('pick') && await tap('[data-act="day.confirm"]')) { check(/Picked for today/.test(await toast()) && (await cards()).includes('picks'), `${w} morning pick confirms`); await undo(); check((await cards()).includes('pick'), `${w} Undo brings the suggestion back`); await tap('[data-act="day.confirm"]'); }
    if (await p.locator('.day-listed').count()) await tap('.day-listed');      // the pick steps back for what the To-Do widget shows: bring its rows back to act on them
    const left = () => p.locator('.day-card .day-row:not(.is-done)').count();
    const n = await left();
    if (await tap('.day-card [data-act^="day.done"]')) { check(await left() < n && /Undo/.test(await toast()), `${w} Done acts and offers Undo`); await undo(); check(await left() === n, `${w} Undo restores it`); }
    if (await p.locator('[data-act="day.focus"]').count() && await tap('[data-act="day.focus"]')) { check(/Focus/.test(await dialog()), `${w} focus mode opens`); await shut(); }
    await go('#apps');
    check((await p.locator('.apps-card').count()) >= 3, `${w} apps sit in categories`);
    check((await p.locator('.app-badge').count()) >= 1, `${w} a count badge shows`);
    if (await tap('[data-act="apps.edit"]')) { await tap('[role=dialog] [data-act="ap.hide|diet"]'); check(!(await p.locator('.appbtn[data-app="diet"]').count()), `${w} an app can be hidden`); await undo(); check(!!(await p.locator('.appbtn[data-app="diet"]').count()), `${w} Undo shows it again`); await shut(); }
    await go('#settings'); await tap('[data-act="set.private"]'); await go('#today'); await p.waitForTimeout(2000);
    const leak = await p.evaluate(() => (document.body.textContent.match(/[$€£₹]\s?\d|\b\d+(\.\d+)?\s?(kg|lbs)\b/g) || []).slice(0, 3));
    check(!leak.length, `${w} hide private leaves no money or weight on Today ${leak.join()}`);
    await go('#settings'); await tap('[data-act="set.private"]');
    if (await tap('[data-act="set.sharing"]')) {
      await tap('[role=dialog] [data-act="s.pause"]'); check(/paused/i.test(await toast()), `${w} pause sharing`); await undo();
      await tap('[role=dialog] [data-act="s.askremove"]'); await tap('[role=dialog] [data-act="s.remove"]'); check(/Removing.*Undo/.test(await toast()), `${w} removing waits with Undo`); await undo(); await p.waitForTimeout(8500); check(/Sam/.test(await dialog()), `${w} after Undo the partner is still there`); await shut();
    }
    if (await tap('[data-act="set.account"]')) { await tap('[role=dialog] [data-act="a.askdelete"]'); await tap('[role=dialog] [data-act="a.delete"]'); check(/deleted on/.test(await dialog()), `${w} delete account is scheduled`); await tap('[role=dialog] [data-act="a.undelete"]'); check(/Delete account/.test(await dialog()), `${w} it can be kept`); await shut(); }
    if (await tap('[data-act="set.display"]')) { await tap('[role=dialog] [data-act="d.theme|dark"]'); check(/Undo/.test(await toast()), `${w} theme change offers Undo`); await undo(); check(await p.evaluate(() => document.documentElement.dataset.theme) === 'light', `${w} Undo restores the theme`); await shut(); }
  }
  check(!errors.length, 'no page errors ' + [...new Set(errors)].slice(0, 3).join(' | '));
  await browser.close(); server.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
