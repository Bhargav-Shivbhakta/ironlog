// A9 on Calendar's laptop page (#calendar at 1440): looking at a partner who only lets me view (?partneredit=0), the page and its popover offer no add,
// edit, move or delete, every control still offered is clicked (two passes) and nothing is written; with edit the controls stay. Same method as
// tools/test/view-only.js (which checks the widgets only). Sample data only.
//   NODE_PATH=$(npm root -g) node features/calendar/check/lap-view-only.js        (on GitHub: node tools/ci/submit.js --cmd "node features/calendar/check/lap-view-only.js")
const srv = require('../../../tools/test/srv');
let bad = 0; const check = (c, m, x) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const ROOTS = '.cl,.sheet,.menu';
const WRITE = /^cal\.(add|edit|del|move|f\.|find\.use|p\.book|p\.taskmove|rsvp|dup|done|cancel)/;
const spy = (p) => p.evaluate(() => { const s = window.__hub && window.__hub.store; if (!s) return false; window.__writes = []; window.__refused = []; for (const k of ['create', 'update', 'softDelete', 'hardDelete', 'restore', 'increment', 'batch']) { const f = s[k]; s[k] = async (...a) => { const x = k === 'batch' ? a[0].map((o) => o.kind || (o.ref && o.ref.kind)).join('+') : k === 'create' ? a[0] : a[0] && a[0].kind; let r; try { r = await f(...a); } catch (e) { if (/View only/.test(e.message)) window.__refused.push(k + ' ' + x); throw e; } window.__writes.push(k + ' ' + x); return r; }; } return true; });
const acts = (p) => p.evaluate((r) => [...new Set([...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).filter((e) => e.getClientRects().length).map((e) => e.dataset.act))], ROOTS);
(async () => {
  for (const level of ['view', 'edit']) {
    const tag = ` (calendar laptop, ${level})`;
    const { b, p, errs } = await srv({ page: 'app/index.html' + (level === 'view' ? '?partneredit=0' : '') + '#calendar', viewport: { width: 1440, height: 900 }, wait: 1500 });
    await p.evaluate(() => { localStorage.setItem('hub.switchPerson', '1'); localStorage.setItem('hub.viewAs', 'sam'); }); await p.reload();
    await p.waitForSelector('.cl [data-act]', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(3000);
    check(await p.locator('.cl').count() > 0, 'the laptop page is drawn' + tag);
    let offered = (await acts(p)).filter((a) => WRITE.test(a));
    if (level === 'edit') { check(offered.some((a) => /^cal\.add/.test(a)), 'with edit, Add stays' + tag, offered); check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3)); await b.close(); continue; }
    check(!offered.length, 'no add, edit, move or delete offered' + tag, offered.slice(0, 8));
    check(await spy(p), 'the store can be watched' + tag);
    const tried = new Set();
    for (let n = 0; n < 80; n++) {
      const next = (await acts(p)).find((a) => !tried.has(a) && !/^(open\||nav\||view\.back|sheet\.close|stack\.go|quick\.open)/.test(a));
      if (!next) { if (await p.locator('.sheet, .cl-pop').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.locator('.sheet, .cl-pop').count()) break; continue; } break; }
      tried.add(next);
      await p.evaluate(([r, a]) => { const el = [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('[data-act]')]).find((x) => x.dataset.act === a); el && el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, [ROOTS, next]);
      await p.waitForTimeout(350);
      offered = (await acts(p)).filter((a) => WRITE.test(a)); if (offered.length) { check(false, `after ${next}: a change is offered` + tag, offered.slice(0, 6)); break; }
    }
    const w = await p.evaluate(() => [window.__writes || [], window.__refused || []]);
    check(!w[0].length, `nothing written after ${tried.size} taps` + tag, w[0].slice(0, 6));
    check(!w[1].length, 'nothing offered that the store has to refuse' + tag, w[1].slice(0, 6));
    const fields = await p.evaluate((r) => [...document.querySelectorAll(r)].flatMap((x) => [...x.querySelectorAll('input:not([readonly]):not([disabled]):not([type="search"]),textarea:not([readonly]):not([disabled])')]).filter((e) => e.getClientRects().length).length, ROOTS);
    check(!fields, 'no field left to type a change into' + tag, fields);
    check(!errs.length, 'no JS errors' + tag, errs.slice(0, 3));
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
