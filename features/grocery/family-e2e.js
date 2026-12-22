// Real clicks, counted, for Grocery family, Automations, the ways in from outside and the helper page; also a layout check (nothing wider than its box, targets 44 px).
// node features/grocery/family-e2e.js <width> [--local]   (needs NODE_PATH for playwright; screenshots to $CI_SHOTS or /tmp)
'use strict';
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..'), OUT = process.env.CI_SHOTS || '/tmp';
(async () => {
  const srv = spawn('python3', ['-m','http.server','8765','--bind','127.0.0.1'], { cwd: ROOT, stdio: 'ignore' }); await new Promise(r=>setTimeout(r,800));
  const b = await chromium.launch(); const W = +(process.argv[2]||390); const errs=[];
  const open = async (q) => { const p = await b.newPage({ viewport: { width: W, height: 844 } }); p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{ if(m.type()==='error' && !/TUNNEL|fonts/.test(m.text())) errs.push(m.text()); }); if (process.argv.includes('--local')) await p.route(/fonts\.g/, r=>r.abort()); await p.goto('http://127.0.0.1:8765/features/grocery/'+q); await p.waitForFunction(()=>window.__training); await p.waitForTimeout(4500); return p; };
  const S = ':is(.sheet,.g-page,.g-lap) ';
  let bad = 0;
  const layout = async (p, name) => { const r = await p.evaluate(() => { const box = document.querySelector('.sheet') || document.querySelector('.g-lap') || document.body, out = [];
    for (const e of box.querySelectorAll('*')) { if (e.closest('[hidden],.hchips')) continue; const b = e.getBoundingClientRect(); if (!b.width) continue; const host = (e.closest('.sheet, .lbody, body')).getBoundingClientRect();
      if (b.right > host.right + 1 || b.left < host.left - 1) out.push('outside ' + e.tagName + '.' + e.className); else if (/^(BUTTON|SPAN|P|H3)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'hidden') out.push('clipped ' + e.className);
      if (/^(BUTTON|INPUT)$/.test(e.tagName) && e.closest('.sheet-body,.sheet-foot,main') && (b.height < 43.5 || b.width < 43.5) && !e.classList.contains('toggle')) out.push('small ' + e.tagName + '.' + e.className + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); }
    return out.slice(0, 5); }); if (r.length) { bad++; console.log('LAYOUT', name, r.join(' ; ')); } };
  const run = async (name, q, steps) => { const p = await open(q); let taps=0; try { for (const s of steps) { if (s[0]==='c') { await p.click(s[1],{timeout:5000}); taps++; } else if (s[0]==='f') await p.fill(s[1], s[2]); else if (s[0]==='e') await (s[1].startsWith(':is') ? p.locator(s[1]) : p.getByText(s[1])).first().waitFor({timeout:5000}); else if (s[0]==='s') { await p.screenshot({path:`${OUT}/family-${s[1]}-${W}.png`}); await layout(p, name); } await p.waitForTimeout(450); } console.log('PASS', name, taps, 'taps'); } catch (e) { bad++; console.log('FAIL', name, e.message.split('\n').slice(0,3).join(' | ')); await p.screenshot({path:`${OUT}/family-fail-${name.replace(/\W+/g,'-')}-${W}.png`}); } await p.close(); };
  const more = [['c','.widget[data-type="grocery"] [data-act="g.more"]']];   // Today: the widget's More
  const fam = [...more, ['c',S+'[data-act="g.sheet|family"]']];
  await run('approve ask', 'family-dev.html', [...fam, ['c',S+'[data-act^="g.approve|"]'], ['e','added to the list'], ['s','family']]);
  await run('approve from a notification link', 'family-dev.html?view=family', [['c',S+'[data-act^="g.approve|"]'], ['e','added to the list']]);
  await run('not now + undo', 'family-dev.html?view=family', [['c',S+'[data-act^="g.notnow|"]'], ['c','.toast [data-act="undo"]'], ['e','Undone']]);
  await run('ill get it', 'family-dev.html?view=family', [['c',S+'[data-act^="g.claim|"]'], ['e','getting']]);
  await run('on my way, add, tick, end', 'family-dev.html?view=onway', [['c',S+'[data-act="g.tripstart"]'], ['f','#fam-add','Peaches'], ['c',S+'[data-act="g.tripadd"]'], ['e',S+'.row-title:text("Peaches")'], ['c',S+'[data-act^="g.ftick|"]'], ['e','Your total'], ['s','onway'], ['c',S+'[data-act="g.tripend"]'], ['e','Live trip ended']]);
  await run('split in Budget', 'family-dev.html?view=family', [['c',S+'[data-act^="g.split|"]'], ['e','Split in Budget'], ['s','split']]);
  await run('kid link + shopper link', 'family-dev.html?view=family', [['c',S+'[data-act="g.sheet|links"]'], ['c',S+'[data-act="g.famlink|kid"]'], ['e','Link ready'], ['c',S+'[data-act="g.famlink|shopper"]'], ['e','Live links'], ['s','links'], ['c',S+'[data-act^="g.famstop|"]'], ['e','Link stopped']]);
  await run('link from URL, confirm', 'family-dev.html?add=add%20milk,%20eggs%202,%20peanut%20butter%20to%20my%20list', [['e','Check what we heard'], ['s','quick'], ['c',S+'[data-act="g.qadd"]'], ['e','Added']]);
  await run('automations: change mode, do it, undo', 'family-dev.html?view=automations', [['c',S+'[data-act="g.automode|G-EXPIRE|off"]'], ['c',S+'[data-act^="g.autoyes|"]'], ['s','auto'], ['c','.toast [data-act="undo"]'], ['e','Undone']]);
  await run('the existing Helper link sheet makes a rules-guarded link', 'family-dev.html', [...more, ['c',S+'[data-act="g.sheet|settings"]'], ['c',S+'[data-chg="g.svc|helper"]'], ...(W < 701 ? [['c','[data-act="sheet.close"]'], ...more, ['c',S+'[data-act="g.sheet|send"]']] : [['c','.lbar [data-act="g.lapgo|send"]']]),   /* on a laptop Settings is a page: Send is in its top bar */ ['c',S+'[data-act="g.sheet|helper"]'], ['c',S+'[data-act="g.helpermake"]'], ['e','Link ready'], ['e',S+'.note:text("family-helper.html")']]);
  await run('long content family', 'family-dev.html?mode=long&view=family', [['e','Asks'], ['s','long']]);
  await run('long content onway', 'family-dev.html?mode=long&view=onway', [['c',S+'[data-act="g.tripstart"]'], ['e','Your total'], ['s','longway']]);
  await run('empty', 'family-dev.html?mode=empty&view=family', [['e','No asks waiting'], ['s','empty']]);
  await run('dark', 'family-dev.html?theme=dark&view=automations', [['e','Waiting for you'], ['s','dark']]);
  await run('helper kid', 'family-helper.html?demo=kid', [['f','input','Cereal'], ['c','button[type=submit]'], ['e','Sent!'], ['s','kid']]);
  await run('helper shopper', 'family-helper.html?demo=shopper', [['c','li button'], ['e','Ticked'], ['s','shopper']]);
  console.log('errors', errs.slice(0,8), 'problems', bad); await b.close(); srv.kill(); process.exit(bad || errs.length ? 1 : 0);
})();
