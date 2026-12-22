// Today (new shell, app/index.html) as pages on phone and tablet, adapted from the mockup test: real pointer clicks and drags. Per look:
//  - every page fits one screen (normal and Larger text), dots = pages, nothing overflows;
//  - dots and a sideways mouse drag change the page; Long scroll / Pages toggle switches back and forth;
//  - edit mode by long press; widget settings "Page" moves a widget to another page; Add a page; drag to the
//    screen edge flips the page and dropping on an empty page moves the widget there;
//  - no visible scrollbar anywhere in the mockup (every scroll container's bar takes no space).
// node tools/test/today-pages.js            (LOOK=precision|almanac|daylight to run one)
const srv = require('./srv');
const LOOKS = (process.env.LOOK || 'precision,almanac,daylight').split(',');
(async () => {
  let bad = 0; const say = (ok, msg) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + msg) };
  for (const look of LOOKS) {
    console.log(look);
    const {b, p, errs} = await srv({root: process.env.ROOT, page: process.env.PAGE || 'app/index.html', look, wait: 1500, viewport: {width: 390, height: 844}, touch: false});
    const B = '#shell';
    const ready = async () => { await p.waitForSelector('#app-root[data-ready]', {timeout: 30000}).catch(() => {}); await p.waitForTimeout(4000) };   // the apps' full widgets arrive on idle
    await ready();
    // the dots are one 44 px control: tap where a dot is drawn (a real pointer click at its centre)
    const dot = async k => { await p.locator(B + ' .tp-ind').scrollIntoViewIfNeeded(); const bb = await p.locator(B + ' .tp-dot').nth(k).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2) };
    const pages = () => p.evaluate(B => [...document.querySelectorAll(B + ' .tpage')].map(pg => ({w: [...pg.querySelectorAll('.wgrid .widget')].map(w => w.getAttribute('aria-label').split(' widget')[0]), over: pg.scrollHeight > pg.clientHeight + 1})), B);
    const cur = () => p.evaluate(B => { const t = document.querySelector(B + ' .tpages'); return Math.round(t.scrollLeft / t.clientWidth) }, B);
    for (const big of [false, true]) {
      await p.evaluate(v => v ? document.documentElement.setAttribute('data-text-size', 'large') : document.documentElement.removeAttribute('data-text-size'), big); await p.waitForTimeout(400);
      const all = await p.evaluate(() => [...document.querySelectorAll('.tpages')].map(t => [t.dataset.tp, [...t.querySelectorAll('.tpage')].filter(pg => pg.scrollHeight > pg.clientHeight + 1).length, t.querySelectorAll('.tpage').length]));
      const want = big ? (look === 'daylight' ? 6 : 8) : 6;      // the approved mockup deals 6 pages, and 8 at Larger text (Daylight stays 6)
      say(all.length && all.every(x => x[1] === 0 && x[2] === want), (big ? 'Larger text: ' : 'normal text: ') + 'every page fits its screen (' + all.map(x => x[0] + ' ' + x[2] + ' pages').join(', ') + ')');
    }
    await p.evaluate(() => document.documentElement.removeAttribute('data-text-size')); await p.waitForTimeout(300);
    const P = await pages(), dots = await p.locator(B + ' .tp-dot').count();
    say(dots === P.length && P.length > 1, 'dots ' + dots + ' = pages ' + P.length + ' · page 1: banner' + (P[0].w.length ? ' + ' + P[0].w.join(', ') : ''));
    const box = p.locator(B + ' .tpages'); await box.scrollIntoViewIfNeeded();
    await dot(2); await p.waitForTimeout(700);
    say(await cur() === 2, 'tap the third dot: page 3 shows');
    { const ind = await p.locator(B + ' .tp-ind').boundingBox(), d0 = await p.locator(B + ' .tp-dot').nth(0).boundingBox(), d4 = await p.locator(B + ' .tp-dot').nth(4).boundingBox();
      say(ind.height >= 44 && ind.width >= 44, 'dots are one control ' + Math.round(ind.width) + 'x' + Math.round(ind.height));
      await p.mouse.move(d0.x + 8, d0.y + 22); await p.mouse.down(); await p.mouse.move(d4.x + 8, d4.y + 22, {steps: 6}); await p.mouse.up(); await p.waitForTimeout(700);
      say(await cur() === 4, 'slide along the dots: page 5 shows');
      await p.locator(B + ' .tp-ind').focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700);
      const vn = await p.locator(B + ' .tp-ind').getAttribute('aria-valuenow');
      say(await cur() === 3 && vn === '4', 'arrow key on the dots: page 4 shows, aria-valuenow ' + vn);
      await dot(2); await p.waitForTimeout(700) }
    await p.evaluate(B => 0, B); await p.waitForTimeout(200);
    const r = await box.boundingBox();
    // a spot on the current page that is not a control (where a finger would start a swipe)
    const spot = (within) => p.evaluate(([B, within]) => { const pg = document.querySelectorAll(B + ' .tpage')[Math.round(document.querySelector(B + ' .tpages').scrollLeft / document.querySelector(B + ' .tpages').clientWidth)]; const area = within ? pg.querySelector(within) : pg, R = area.getBoundingClientRect();
      for (let fy = .15; fy < .95; fy += .05) for (let fx = .1; fx < .95; fx += .1) { const x = R.left + R.width * fx, y = R.top + R.height * fy, h = document.elementFromPoint(x, y); if (h && pg.contains(h) && (!within || h.closest(within)) && !h.closest('button,a,input,select,label,.stack,.partner')) return [x, y] } return null }, [B, within]);
    let s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); await p.mouse.move(s0[0] - r.width * .6, s0[1], {steps: 8}); await p.mouse.up(); await p.waitForTimeout(800);
    say(await cur() === 3, 'drag sideways with the mouse: page 4 shows');
    s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); await p.mouse.move(s0[0] + r.width * .6, s0[1], {steps: 8}); await p.mouse.up(); await p.waitForTimeout(800);
    say(await cur() === 2, 'drag back: page 3 shows');
    // one page per swipe: a fast fling across most of the screen, and one across two screens' width, each turn exactly one page
    s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); await p.mouse.move(s0[0] - r.width * .8, s0[1], {steps: 3}); await p.mouse.up(); await p.waitForTimeout(800);
    say(await cur() === 3, 'fast fling: exactly one page (3 -> 4)');
    s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); for (let k = 1; k <= 4; k++) await p.mouse.move(s0[0] - r.width * .5 * k, s0[1]); await p.mouse.up(); await p.waitForTimeout(800);
    say(await cur() === 4, 'fling two screens wide: still one page (4 -> 5), never skips');
    // a slow drag under half the page springs back; it follows the finger while held
    s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down();
    for (let k = 1; k <= 10; k++) { await p.mouse.move(s0[0] - r.width * .035 * k, s0[1]); await p.waitForTimeout(40) }
    const live = await p.evaluate(B => { const t = document.querySelector(B + ' .tpages'); return t.scrollLeft / t.clientWidth }, B);
    await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(800);
    say(live > 4.2 && live < 4.5 && await cur() === 4, 'slow drag of 35 %: follows the finger (' + live.toFixed(2) + ' pages) then springs back to page 5');
    s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down();
    for (let k = 1; k <= 12; k++) { await p.mouse.move(s0[0] - r.width * .05 * k, s0[1]); await p.waitForTimeout(40) }
    await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(800);
    say(await cur() === 5, 'slow drag past half (60 %): next page (6)');
    // rubber band at the first page: pulling right from page 1 stays on page 1
    await dot(0); await p.waitForTimeout(700); s0 = await spot(); await p.mouse.move(s0[0], s0[1]); await p.mouse.down(); await p.mouse.move(s0[0] + r.width * .6, s0[1], {steps: 6});
    const band = await p.evaluate(B => getComputedStyle(document.querySelector(B + ' .tpage')).transform, B); await p.mouse.up(); await p.waitForTimeout(700);
    const after = await p.evaluate(B => getComputedStyle(document.querySelector(B + ' .tpage')).transform, B);
    say(await cur() === 0 && band !== 'none' && (after === 'none' || /, 0, 0\)$/.test(after)), 'first page: pull right rubber-bands (' + band + ') and settles back on page 1');
    await dot(2); await p.waitForTimeout(700);
    await dot(0); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('#shell [data-act="banner.menu"]').click()); await p.click('.sheet [data-act="ban.pages|scroll"]'); await p.click('.sheet [data-act="sheet.close"]'); await p.waitForTimeout(500);
    const ls = await p.evaluate(B => { const c = document.querySelector(B + ' .content'); return {pages: !!document.querySelector(B + ' .tpages'), scroll: c.scrollHeight > c.clientHeight, dots: !!document.querySelector(B + ' .tp-dot')} }, B);
    say(!ls.pages && ls.scroll && !ls.dots, 'Long scroll: one scrolling page, no dots');
    await p.evaluate(() => document.querySelector('#shell [data-act="banner.menu"]').click()); await p.click('.sheet [data-act="ban.pages|pages"]'); await p.click('.sheet [data-act="sheet.close"]'); await p.waitForTimeout(500);
    say(await p.locator(B + ' .tpages').count() === 1, 'Pages again');
    // edit by long press on a widget (not on a control)
    const withW = (await pages()).findIndex((x, i) => i > 0 && x.w.length);      // not every page holds a grid widget (page 2 can be rings + Smart Stack)
    say(withW > 0, 'a later page holds widgets (page ' + (withW + 1) + ')');
    await dot(withW); await p.waitForTimeout(700);
    const s1 = await spot('.wgrid .widget'); await p.mouse.move(s1[0], s1[1]); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(400);
    say(await p.evaluate(B => document.querySelector(B).classList.contains('edit'), B), 'press and hold a widget: edit mode');
    const P2 = await pages(), k = P2.findIndex(x => x.w.length), moving = P2[k].w[0], to = k + 2;
    await dot(k); await p.waitForTimeout(700);
    await p.locator(B + ' .tpage[data-pg="' + k + '"] .wedit').first().click(); await p.waitForTimeout(300);
    const segN = await p.locator('.sheet [data-act^="lay.page|"]').count();
    await p.locator('.sheet [data-act="lay.page|' + to + '"]').click(); await p.waitForTimeout(300);
    await p.locator('.sheet [data-act="sheet.close"]').click(); await p.waitForTimeout(300);
    const P3 = await pages();
    say(segN === P2.length + 1 && P3[to].w.includes(moving), 'widget settings, Page ' + (to + 1) + ': "' + moving + '" moved there from page ' + (k + 1) + ' (' + segN + ' choices incl. New)');
    await p.locator(B + ' [data-act="lay.undo"]').click(); await p.waitForTimeout(300);
    say((await pages())[k].w[0] === moving, 'Undo puts it back');
    const n0 = (await pages()).length;
    await p.locator(B + ' [data-act="lay.addpage"]').click(); await p.waitForTimeout(700);
    const n1 = await p.locator(B + ' .tpage').count(), last = await cur(), ei = +(await p.locator(B + ' .tpage--empty').getAttribute('data-pg'));
    say(n1 === n0 + 1 && last === ei && await p.locator(B + ' .tpage--empty [data-act="lay.add"]').count() === 1, 'Add a page: empty page ' + (ei + 1) + ' of ' + n1 + ' shows, with Add a widget');
    // drag a widget from the previous page onto the empty page: hold at the right edge to flip
    const PW = await pages(), src = PW.map((x, i) => x.w.length ? i : -1).filter(i => i >= 0).pop();
    await dot(src); await p.waitForTimeout(700);
    await p.evaluate(B => 0, B); await p.waitForTimeout(200);
    const r2 = await box.boundingBox();
    const dw = p.locator(B + ' .tpage[data-pg="' + src + '"] .wgrid .widget').first(); const name = (await dw.getAttribute('aria-label')).split(' widget')[0]; const db = await dw.boundingBox();
    await p.mouse.move(db.x + db.width / 2, db.y + db.height / 2); await p.mouse.down(); await p.mouse.move(r2.x + r2.width - 8, db.y + db.height / 2, {steps: 10});
    for (let t = 0; t < 12 && await cur() < ei; t++) { await p.mouse.move(r2.x + r2.width - 8 - (t % 2), db.y + db.height / 2); await p.waitForTimeout(700) } // keep holding at the edge: one page per hold
    const flipped = await cur(); const er = await p.locator(B + ' .tpage--empty .tp-empty').boundingBox();
    await p.mouse.move(er.x + er.width / 2, er.y + er.height * .25, {steps: 4}); await p.mouse.up(); await p.waitForTimeout(500);
    const P4 = await pages();
    say(flipped === ei && P4[ei].w.includes(name), 'drag "' + name + '" from page ' + (src + 1) + ' to the edge: page flips to ' + (flipped + 1) + '; drop: it lives on page ' + (P4.findIndex(x => x.w.includes(name)) + 1) + ' (empty page ' + (ei + 1) + ')');
    // layout presets: picker in edit mode, page count per preset (normal; Larger reported), switch + Undo
    const before = JSON.stringify((await pages()).map(x => x.w));
    const counts = {};
    for (const id of ['balanced', 'big', 'compact', 'focus']) {
      await p.locator(B + ' [data-act="lay.presets"]').click(); await p.waitForTimeout(300);
      await p.locator('.sheet [data-act="lay.preset|' + id + '"]').click(); await p.waitForTimeout(300);
      if (await p.locator('.sheet [data-act="sheet.close"]').count()) { await p.locator('.sheet [data-act="sheet.close"]').click(); await p.waitForTimeout(300) }
      const n = await p.evaluate(() => document.querySelectorAll('#shell .tpage').length);
      await p.evaluate(() => document.documentElement.setAttribute('data-text-size', 'large')); await p.waitForTimeout(400);
      const nl = await p.evaluate(() => document.querySelectorAll('#shell .tpage').length);
      await p.evaluate(() => document.documentElement.removeAttribute('data-text-size')); await p.waitForTimeout(400);
      const fits = (await pages()).every(x => !x.over);
      counts[id] = n; const wantL = look === 'daylight' ? 6 : (look === 'almanac' ? { big: 8, compact: 7 } : { big: 9 })[id] || 8;      // Almanac: the shared strip and the week fit under the last widgets in Big picture and Compact
      say(n === 6 && nl === wantL && fits, 'preset ' + id + ': ' + n + ' pages at normal text (Larger text: ' + nl + ', expected ' + wantL + '), ' + (fits ? 'every page fits' : 'a page overflows') + ' [' + look + ']');
    }
    await p.locator(B + ' [data-act="lay.undo"]').click(); await p.waitForTimeout(300);
    const und = await p.evaluate(() => [...document.querySelectorAll('#shell .tpage')].map(pg => [...pg.querySelectorAll('.wgrid .widget')].map(w => w.className.match(/widget--(\w)/)[1]).join('')).join('|'));
    await p.locator(B + ' [data-act="lay.presets"]').click(); await p.waitForTimeout(300);
    const chk = await p.locator('.sheet .pr-row[aria-checked="true"]').getAttribute('data-act').catch(() => 'none');
    await p.locator('.sheet [data-act="sheet.close"]').click(); await p.waitForTimeout(300);
    say(chk === 'lay.preset|compact', 'Undo after Focus: back to Compact (' + chk + '; sizes ' + und.slice(0, 40) + ')');
    await p.locator(B + ' [data-act="lay.done"]').click(); await p.waitForTimeout(300);
    // no visible scrollbars
    const sb = await p.evaluate(() => { const out = []; document.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e); if (!/(auto|scroll)/.test(s.overflowX + s.overflowY) && e !== document.documentElement && e !== document.body) return; const v = e.offsetWidth - e.clientWidth - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth), h = e.offsetHeight - e.clientHeight - parseFloat(s.borderTopWidth) - parseFloat(s.borderBottomWidth); if ((v > 0.5 && e.scrollHeight > e.clientHeight) || (h > 0.5 && e.scrollWidth > e.clientWidth)) out.push(e.tagName + '.' + e.className) }); return out });
    say(!sb.length, 'no visible scrollbar anywhere' + (sb.length ? ': ' + sb.slice(0, 5).join(', ') : ''));
    // tablet uses pages too
    await p.setViewportSize({width: 820, height: 1180}); await p.waitForTimeout(900);
    const tab = await pages();
    say(tab.length > 1 && tab.every(x => !x.over), 'tablet: ' + tab.length + ' pages, each fits');
    await p.setViewportSize({width: 1440, height: 900}); await p.waitForTimeout(900);
    say(await p.locator(B + ' .tpages').count() === 0, 'laptop: one screen, no pages');

    // real touch (not the mouse): a finger drag and a fling through the browser's touch input, one page per swipe, springs back when short
    {
      const T = await srv({root: process.env.ROOT, page: process.env.PAGE || 'app/index.html', look, wait: 1500, viewport: {width: 390, height: 844}, touch: true});
      const cdp = await T.ctx.newCDPSession(T.p); const tp = T.p;
      const pt = (x, y) => [{x, y, id: 1}];
      const curT = () => tp.evaluate(() => { const t = document.querySelector('#shell .tpages'); return Math.round(t.scrollLeft / t.clientWidth) });
      const spotT = () => tp.evaluate(() => { const pg = document.querySelectorAll('#shell .tpage')[Math.round(document.querySelector('#shell .tpages').scrollLeft / document.querySelector('#shell .tpages').clientWidth)], R = pg.getBoundingClientRect();
        for (let fy = .15; fy < .95; fy += .05) for (let fx = .1; fx < .95; fx += .1) { const x = R.left + R.width * fx, y = R.top + R.height * fy, h = document.elementFromPoint(x, y); if (h && pg.contains(h) && !h.closest('button,a,input,select,label,.sstack,.partner')) return [x, y] } return [200, 300] });
      const swipeT = async (dx, steps, wait) => { const [x, y] = await spotT(); await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pt(x, y)});
        for (let k = 1; k <= steps; k++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: pt(x + dx * k / steps, y)}); if (wait) await tp.waitForTimeout(wait) }
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await tp.waitForTimeout(800) };
      await swipeT(-300, 6, 0); say(await curT() === 1, 'touch: a quick finger swipe left goes to page 2');
      await swipeT(-300, 6, 0); say(await curT() === 2, 'touch: and again to page 3');
      await swipeT(300, 6, 0); say(await curT() === 1, 'touch: a swipe right goes back to page 2');
      await swipeT(-700, 4, 0); say(await curT() === 2, 'touch: a very long fling still turns exactly one page');
      await swipeT(-60, 6, 30); say(await curT() === 2, 'touch: a slow short drag springs back');
      // a swipe that starts on a widget turns the page too (Skin and the Smart Stack used to swallow it)
      await tp.waitForSelector('#app-root[data-ready]', {timeout: 30000}).catch(() => {}); await tp.waitForTimeout(4000);
      for (const [what, sel] of [['the Smart Stack', '.sstack'], ['the Skin widget', '.wgrid .widget[data-type="skin"]']]) {
        const k = await tp.evaluate(sel => { const e = document.querySelector('#shell .tpage ' + sel); return e ? +e.closest('.tpage').dataset.pg : -1 }, sel);
        await tp.evaluate(k => { const t = document.querySelector('#shell .tpages'); t.querySelectorAll('.tpage').forEach(x => { x.inert = false }); t.scrollTo({left: k * t.clientWidth, behavior: 'instant'}) }, k); await tp.waitForTimeout(900);
        const bb = await tp.locator('#shell .tpage ' + sel).first().boundingBox();
        const last = await tp.evaluate(() => document.querySelectorAll('#shell .tpage').length - 1), dir = k >= last ? 1 : -1;
        const x = dir < 0 ? Math.min(bb.x + bb.width - 20, 360) : bb.x + 20, y = bb.y + bb.height / 2;
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pt(x, y)});
        for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: pt(x + dir * 260 * i / 6, y)});
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await tp.waitForTimeout(900);
        say(k >= 0 && await curT() === k - dir, 'touch: a swipe starting on ' + what + ' turns the page (' + (k + 1) + ' -> ' + (await curT() + 1) + ')');
      }
      await T.b.close();
    }
    say(!errs.length, 'JS errors: ' + (errs.length ? errs.join('; ') : 'none'));
    await b.close();
  }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exitCode = bad ? 1 : 0;
})();
