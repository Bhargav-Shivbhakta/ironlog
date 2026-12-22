// A very long title (many words, or one unbroken word) never pushes a control past its card: To-Do and Up next, sizes S, M and L,
// at 390, 820 and 1440, normal and Larger text.     node features/todo/fit-check.js [root]
const path = require('path'), srv = require('../../tools/test/srv');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const WORD = 'Supercalifragilisticexpialidocious'.repeat(3), WORDS = 'Ring the council about the garden waste collection that was missed again last week and ask for a new bin';
let fails = 0;
(async () => {
  for (const width of (process.env.W || '360,390,820,1024,1440').split(',').map(Number)) for (const size of (process.env.S || 'S,M,L').split(',')) for (const larger of [false, true]) {
    const { b, p, errs } = await srv({ root, page: `features/todo/dev.html?widgets=todo:${size},upnext:${size}&long=1`, viewport: { width, height: 900 }, touch: width < 700, wait: 1500 });
    const bad = [];
    const scan = async (what) => bad.push(...await p.evaluate((what) => [...document.querySelectorAll('.widget')].flatMap((w) => { const c = w.getBoundingClientRect();
      return [...w.querySelectorAll('button,a,input,[role="tab"]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width && (x.r.right > c.right + 1 || x.r.left < c.left - 1 || x.r.bottom > c.bottom + 1))
        .map((x) => `${what} ${w.dataset.type}: ${x.e.dataset.act || x.e.className} by ${Math.round(Math.max(x.r.right - c.right, c.left - x.r.left, x.r.bottom - c.bottom))}px`); }), what));
    if (larger) await p.evaluate(() => { document.documentElement.dataset.textSize = 'large'; });
    await p.waitForTimeout(500); await scan('long words');
    // one unbroken word in every title, and in the line that names the next task
    await p.evaluate((word) => document.querySelectorAll('.widget .tt,.widget .s-ttl,.widget .wempty span,.widget .focus .ft span,.widget .wl .tb small .pi').forEach((e) => { e.textContent = word; }), WORD); await p.waitForTimeout(200); await scan('one word');
    const add = p.locator('.widget[data-type="todo"] [data-in^="td.add|"]').first();
    if (await add.count()) { await add.fill(`${WORD} today 9am`); await add.press('Enter'); await p.waitForTimeout(900); await add.fill(`${WORDS} today`).catch(() => {}); await p.waitForTimeout(300); await scan('typed'); }
    // a focus timer running on the long task: its bar has its own buttons
    const first = p.locator('.widget[data-type="todo"] .wl .tb').first();
    if (await first.count()) { await first.click().catch(() => {}); await p.waitForTimeout(900); const f = p.locator('[data-act="td.ts.focus"]:visible').first(); if (await f.count()) { await f.click(); await p.waitForTimeout(900); } await p.keyboard.press('Escape'); await p.waitForTimeout(700); await scan('focus'); }
    const ok = !bad.length && !errs.length; if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${width} ${size}${larger ? ' Larger' : ''} ${[...new Set(bad)].slice(0, 6).join(' ; ')} ${errs.join(' | ')}`);
    await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'fit check: all passed'); process.exit(fails ? 1 : 0);
})();
