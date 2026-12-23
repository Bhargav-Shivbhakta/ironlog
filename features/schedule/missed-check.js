// With the missed-blocks card on the L card, what comes next is still there: the card is one line with a count and Review, and at least the
// next two upcoming items show (fewer only when the day has fewer left), at 390 and 1440, at several times of day, also with Larger text.
//   node features/schedule/missed-check.js
const srv = require('../../tools/test/srv');
const SHOTS = process.env.CI_SHOTS || '/tmp';
let bad = 0; const say = (ok, m, d) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m + (ok ? '' : ' | ' + JSON.stringify(d))); };
(async () => {
  let cards = 0;
  for (const w of [390, 1440]) for (const large of [false, true]) for (const time of ['11:15', '14:00', '17:45', '19:45']) {
    const tag = `(${w}, ${time}${large ? ', Larger' : ''})`;
    const { b, p, errs } = await srv({ page: `features/schedule/dev.html?widgets=schedule:L&day=2026-12-15&time=${time}${large ? '&text=large' : ''}`, viewport: { width: w, height: 900 }, touch: w < 700, wait: 2500 });
    const s = await p.evaluate((now) => {
      const W = document.querySelector('.widget'), body = W.querySelector('.widget-body'), card = W.querySelector('.scard--missed'), edge = body.getBoundingClientRect().bottom + 1;
      const rows = [...W.querySelectorAll('.wl')].filter((e) => !e.hidden && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().bottom <= edge).map((e) => e.querySelector('.v').textContent.trim());
      return { card: card && { text: card.innerText.replace(/\n/g, ' '), h: Math.round(card.getBoundingClientRect().height), review: !!card.querySelector('[data-act="s.rp.open"]') }, shown: rows.filter((t) => t > now), rows };
    }, time);
    if (s.card) {
      cards++;
      say(s.card.h <= (large ? 52 : 46) && /\d+ blocks? missed|missed/.test(s.card.text) && /Review/.test(s.card.text) && s.card.review, `the missed card is one line with Review ${tag}`, s.card);
      say(s.shown.length >= 2, `the next two items show with the card up ${tag}`, s);
      await p.locator('.widget').screenshot({ path: `${SHOTS}/missed-${w}-${time.replace(':', '')}${large ? '-larger' : ''}.png` });
    }
    say(!errs.length, `no JS errors ${tag}`, errs.slice(0, 2));
    await b.close();
  }
  say(cards >= 12, 'the card was up in the runs', cards);
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
