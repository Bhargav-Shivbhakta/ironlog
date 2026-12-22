// Regression for the targets rule (tools/test/lib/rules.js, DECISIONS 2026-12-22): 44 px on touch and at phone widths, 24 px on a fine pointer.
// Fixture: a 32 px row, a 20 px button, a 44 px button. NODE_PATH=$(npm root -g) node tools/test/targets-pointer.js
const srv = require('./srv'), R = require('./lib/rules');
(async () => {
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + m); };
  const run = async (viewport, touch) => { const r = await srv({ page: 'tools/test/fixtures/targets-pointer.html', viewport, touch, wait: 200 }); await r.p.evaluate(require('./lib/inpage'));
    const coarse = await r.p.evaluate(() => matchMedia('(pointer: coarse)').matches), f = (await R.targets(r.p)).fails; await r.b.close(); return { coarse, f }; };
  const fine = await run({ width: 1440, height: 900 }, false);
  say(!fine.coarse && fine.f.length === 1 && /^20x20 Tiny/.test(fine.f[0]) && /fine pointer, 24 px/.test(fine.f[0]), 'fine pointer at 1440: only the 20 px button fails, the 32 px row passes (' + fine.f.join(' | ') + ')');
  const touch = await run({ width: 1440, height: 900 }, true);
  say(touch.coarse && touch.f.length === 2 && touch.f.some((x) => /^236x32/.test(x)) && touch.f.some((x) => /^20x20/.test(x)), 'touch at 1440: the 32 px row and the 20 px button fail (' + touch.f.join(' | ') + ')');
  const phone = await run({ width: 390, height: 844 }, false);
  say(phone.f.length === 2 && phone.f.every((x) => !/fine pointer/.test(x)), 'phone width without touch: still 44 px, as before (' + phone.f.join(' | ') + ')');
  const tphone = await run({ width: 390, height: 844 }, true);
  say(tphone.f.length === 2, 'phone with touch: 44 px (' + tphone.f.join(' | ') + ')');
  console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL harness: ' + e.message.split('\n')[0]); process.exit(1); });
