// Coming back to the app is a new visit: app.hidden then app.visible go out on visibilitychange, once per return.  node tools/test/visit.js
const srv = require('./srv');
(async () => {
  const { b, p, errs } = await srv({ page: 'app/index.html', viewport: { width: 390, height: 844 }, wait: 3000 });
  const got = await p.evaluate(async () => {
    const seen = []; for (const t of ['app.hidden', 'app.visible']) window.__today.bus.on(t, () => seen.push(t));
    const go = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); };
    go(false); go(true); go(false); go(false); await new Promise((ok) => setTimeout(ok, 1500)); return seen.join(' ');
  });
  const ok = got === 'app.hidden app.visible' && !errs.length;
  console.log(`${ok ? 'PASS' : 'FAIL'}  a return is one visit${ok ? '' : ` | ${got} ${errs.slice(0, 2)}`}`); await b.close(); process.exit(ok ? 0 : 1);
})();
