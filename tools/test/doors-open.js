// Every app door opens its own page: no stand-in text, the real widget filled, no JS errors, the app open (not locked). Phone and laptop.
//   NODE_PATH=$(npm root -g) node tools/test/doors-open.js [--root dist]        exit code 1 on any failure
const srv = require('./srv'), path = require('path');
const i = process.argv.indexOf('--root'), root = i < 0 ? null : path.resolve(process.argv[i + 1]);
const DOORS = [['training', 'training'], ['diet', 'diet'], ['todo', 'todo'], ['schedule', 'schedule'], ['grocery', 'grocery'], ['budget', 'budget'], ['skin', 'skin'], ['chores', 'chores'], ['pledge', 'pledge'], ['today', 'calendar'], ['today', 'clock']];
(async () => {
  let bad = 0;
  for (const [door, app] of DOORS) for (const [vp, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1440, height: 900 }]]) {
    const page = (door === 'today' ? 'app/index.html' : `app/${door}/index.html`) + (door === 'today' ? `#${app}` : '');
    const r = await srv({ ...(root ? { root } : {}), page, viewport, wait: 4500 }); let note = '';
    try {
      const t = await r.p.evaluate((a) => ({ text: document.body.innerText, widget: ((document.querySelector(`.widget[data-type="${a}"]`) || {}).innerText || '').length, state: (document.querySelector(`.widget[data-type="${a}"]`) || { dataset: {} }).dataset.state, locked: !!document.querySelector('.widget-locked,[data-locked]') }), app);
      if (/built in a later stage|placeholder|Sample row/i.test(t.text)) note += ' stand-in text;';
      if (!(t.widget > 20) || t.state !== 'ready') note += ` widget not filled (${t.state}, ${t.widget});`;
      if (t.locked) note += ' locked;';
      if (r.errs.length) note += ' JS errors: ' + r.errs.slice(0, 2).join(' | ') + ';';
    } catch (e) { note += ' ' + e.message.split('\n')[0]; }
    console.log(`${note ? 'FAIL' : 'PASS'}  ${app} (${door}, ${vp})${note}`); if (note) bad++; await r.b.close();
  }
  process.exit(bad ? 1 : 0);
})();
