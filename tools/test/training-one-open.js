// Regression check (2026-12-13): on the laptop only one Training exercise may be open at a time.
const srv=require('./srv');(async()=>{const {b,p,errs}=await srv({page:'gym/index.html',viewport:{width:1440,height:900}});
const click=re=>p.evaluate(s=>{const r=new RegExp(s);const x=[...document.querySelectorAll('button,div,[role=button]')].find(e=>r.test(e.textContent)&&e.children.length<4);x&&x.click()},re);
await click('^\\s*B\\s*Bhargav\\s*$');await p.waitForTimeout(2500);
await p.evaluate(()=>{document.querySelectorAll('button').forEach(x=>{if(/^Got it$/.test(x.textContent.trim()))x.click()});document.querySelector('[data-view="train"]').click()});await p.waitForTimeout(800);
await p.evaluate(()=>{const d=[...document.querySelectorAll('.day-chip,button')].find(x=>/^\s*Monday/.test(x.textContent));d&&d.click()});await p.waitForTimeout(1200);
for(const i of [1,2])await p.evaluate(i=>{const c=document.querySelectorAll('#exercise-list .ex-card')[i];c&&c.querySelector('.ex-head').click()},i);
const n=await p.evaluate(()=>document.querySelectorAll('#exercise-list .ex-card.gv-open').length);
console.log(n===1?'PASS':'FAIL','open exercises on laptop:',n,'| JS errors:',errs.length);await b.close();process.exit(n===1?0:1)})();
