// scratch (delete after use)
const srv = require(process.cwd() + '/tools/test/srv.js'), SH = (process.env.CI_SHOTS || '/tmp/gshots') + '/'; require('fs').mkdirSync(SH, { recursive: true });
const list = (process.env.SHOTS || '').split(';').filter(Boolean).map((x) => x.split('^'));
(async () => { for (const [name, page, w, ...acts] of list) { const { b, p, errs } = await srv({ page, viewport: { width: +w, height: +w < 700 ? 844 : 900 }, touch: +w < 700, wait: 4500 });
  for (const a of acts) { try { if (a.startsWith('fire:')) { await p.evaluate((x) => { const e = document.createElement('button'); e.dataset.act = x; document.body.append(e); e.click(); e.remove(); }, a.slice(5)); await p.waitForTimeout(800); continue; } await p.locator(a).first().click({ timeout: 4000 }); await p.waitForTimeout(800); } catch { console.log(name, 'miss', a); } }
  await p.screenshot({ path: SH + name + '.png' }); console.log(name, 'errs', JSON.stringify(errs.slice(0, 3))); await b.close(); } })();
