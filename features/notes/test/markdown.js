// Real browser, made-up data (gap 2, 2026-12-23): Markdown shortcuts while typing, Markdown paste, the Text style menu, the Checklist
// button and ticking a checklist line (tap and Ctrl+Enter), each saved to the note; on the phone sheet (390) and the laptop editor (1440).
// Run: bash tools/ci/lock.sh node features/notes/test/markdown.js
const srv = require('../../../tools/test/srv');
let fails = 0; const ok = (n, v, m = '') => { console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' ' + m)); if (!v) fails++; };
(async () => {
  for (const W of [390, 1440]) {
    const lap = W > 700;
    const { b, p, errs } = await srv({ page: `features/notes/dev.html?widgets=notes:L${lap ? '&lap=1' : ''}`, viewport: { width: W, height: 900 }, touch: !lap, wait: 1500 });
    try {
      await p.waitForFunction(() => window.__notes, null, { timeout: 20000 });
      const id = await p.evaluate(async () => (await window.__notes.engine.newList({ title: 'Markdown check', type: 'note', html: '<div>start</div>' })).ids.find((x) => window.__notes.engine.headOf(x)));
      await p.evaluate((x) => window.__notes.widget.show('note', { id: x }), id);
      const ed = p.locator('.nt-ed[contenteditable="true"]').first(); await ed.waitFor({ timeout: 8000 });
      const saved = () => p.waitForTimeout(900).then(() => p.evaluate((x) => window.__notes.engine.headOf(x).html, id));
      // shortcuts: type at the end on a new line
      await ed.click(); await p.keyboard.press('End'); await p.keyboard.press('Enter'); await p.keyboard.type('## Packing', { delay: 15 });
      let h = await saved(); ok(`${W}: "## " makes a heading`, /<h2>Packing<\/h2>/.test(h), h);
      await p.keyboard.press('Enter'); await p.keyboard.type('- tent', { delay: 15 }); await p.keyboard.press('Enter'); await p.keyboard.type('stove', { delay: 15 });
      h = await saved(); ok(`${W}: "- " makes a bulleted list`, /<ul><li>tent<\/li><li>stove<\/li><\/ul>/.test(h), h);
      await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.type('[ ] passport', { delay: 15 });
      h = await saved(); ok(`${W}: "[ ] " makes a checklist`, /<ul class="chk"><li>passport<\/li><\/ul>/.test(h), h);
      await p.keyboard.press('Control+Enter'); h = await saved(); ok(`${W}: Ctrl+Enter ticks the checklist line`, /<li class="done">passport<\/li>/.test(h), h);
      const li = p.locator('.nt-ed ul.chk > li').first(), box = await li.boundingBox(); await p.mouse.click(box.x + 10, box.y + box.height / 2);
      h = await saved(); ok(`${W}: a tap on the box unticks it`, /<ul class="chk"><li>passport<\/li>/.test(h), h);
      await p.keyboard.press('Control+z'); await p.waitForTimeout(100); await p.keyboard.press('Control+z');
      h = await saved(); ok(`${W}: Ctrl+Z steps back through the changes`, !/passport/.test(h) || /class="done"/.test(h) || /\[ \]/.test(h), h);
      // paste Markdown at the end
      await ed.click(); await p.keyboard.press('Control+End');
      await p.evaluate(() => { const el = document.querySelector('.nt-ed[contenteditable="true"]'), dt = new DataTransfer(); dt.setData('text/plain', '# Day two\n- **swim**\n- [x] hike'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
      h = await saved(); ok(`${W}: pasted Markdown becomes a heading, bold and a ticked line`, /<h1>Day two<\/h1>/.test(h) && /<b>swim<\/b>/.test(h) && /<li class="done">hike<\/li>/.test(h), h);
      // Text style menu: the first line becomes a Title
      await ed.click(); await p.keyboard.press('Control+Home');
      await p.selectOption(':is(.sheet,.nt-lap) select[data-chg="nt.textstyle"]', 'h1'); h = await saved(); ok(`${W}: Text style, Title makes the line a heading`, /^<h1>start<\/h1>/.test(h), h);
      // Checklist button on a plain line of a new note
      const id2 = await p.evaluate(async () => (await window.__notes.engine.newList({ title: 'Button check', type: 'note', html: '<div>water</div><div>bread</div>' })).ids.find((x) => window.__notes.engine.headOf(x)));
      await p.evaluate((x) => window.__notes.widget.show('note', { id: x }), id2); await p.waitForTimeout(700);
      const ed2 = p.locator('.nt-ed[contenteditable="true"]').first(); await ed2.click(); await p.keyboard.press('Control+Home');
      await p.click(':is(.sheet,.nt-lap) [data-fmt="checklist"]'); await p.waitForTimeout(900); h = await p.evaluate((x) => window.__notes.engine.headOf(x).html, id2);
      ok(`${W}: the Checklist button makes the line a checklist`, /^(?:<div>)?<ul class="chk"><li>water<\/li><\/ul>(?:<\/div>)?<div>bread<\/div>$/.test(h), h);
      const shot = process.env.CI_SHOTS || '/tmp'; await p.screenshot({ path: shot + `/notes-markdown-${W}.png` });
      ok(`${W}: no JS errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${W}: ran`, false, e.message.split('\n')[0]); }
    await b.close();
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
