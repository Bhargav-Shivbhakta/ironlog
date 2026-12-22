const srv = require('../../../tools/test/srv');
(async () => { for (const off of [false, true]) {
  const { b, p, errs } = await srv({ page: 'app/index.html#calendar', viewport: { width: 390, height: 844 }, wait: 1500, init: (o) => { window.__fsOffline = o; }, initArg: off });
  const W = '.widget[data-type="calendar"]';
  await p.waitForSelector(W + '[data-state="ready"]', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
  const t0 = Date.now(); await p.click(W + ' [data-act="cal.add"]').catch((e) => console.log('click', e.message.slice(0, 80)));
  const got = await p.waitForSelector('.sheet #f-quick', { timeout: 40000 }).then(() => Date.now() - t0).catch(() => 'never');
  console.log('FAIL info: offline', off, 'add sheet after', got, 'errors', JSON.stringify(errs.slice(0, 3)));
  await b.close(); } })();
