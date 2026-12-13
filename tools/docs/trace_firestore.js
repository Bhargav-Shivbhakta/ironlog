// Opens every app offline (Firebase stubbed), picks a profile, clicks through its tabs, and records every
// Firestore path read (R) or written (W). Output: tools/docs/firestore-trace.json, merged by build_system_map.py.
// Run from the repo root: node tools/docs/trace_firestore.js
const srv=require('../test/srv'),fs=require('fs'),path=require('path');
const PAGES={hub:'index.html',training:'gym/index.html',diet:'apps/diet.html',todo:'apps/todo.html',clock:'apps/clock.html',schedule:'apps/schedule.html',calendar:'apps/calendar.html',pledge:'apps/pledge.html',skin:'apps/skin.html',chores:'apps/chores.html',grocery:'apps/grocery.html',budget:'apps/budget.html',checklist:'apps/checklist.html'};
(async()=>{const out={};
for(const [k,pg] of Object.entries(PAGES)){
 for(const w of [1440,390]){
  const {b,p,errs}=await srv({page:pg,viewport:{width:w,height:900},touch:w<=700,wait:2500});
  try{
   await p.evaluate(()=>{const x=[...document.querySelectorAll('button,div,[role=button],a')].find(e=>/^\s*B?\s*Bhargav\s*$/.test(e.textContent)&&e.children.length<4);x&&x.click()});await p.waitForTimeout(2000);
   await p.evaluate(()=>document.querySelectorAll('button').forEach(x=>{if(/^(Got it|Close|Not now|Skip)$/.test(x.textContent.trim()))x.click()}));
   const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-page],[data-view],[data-tab],[data-ck],[data-p]')].filter(e=>e.offsetParent).map((e,i)=>i));
   for(const i of tabs.slice(0,25)){await p.evaluate(i=>{const e=[...document.querySelectorAll('[data-page],[data-view],[data-tab],[data-ck],[data-p]')].filter(e=>e.offsetParent)[i];e&&e.click()},i);await p.waitForTimeout(250)}
   await p.waitForTimeout(800);
   const log=await p.evaluate(()=>window.__fsLog||[]);(out[k]=out[k]||new Set());log.forEach(x=>out[k].add(x.replace(/\/u1\//,'/{uid}/')));
  }catch(e){console.log(k,w,'error',e.message)}
  await b.close();
 }
 console.log(k,out[k]?out[k].size:0,'paths');
}
const json={};for(const k in out)json[k]=[...out[k]].sort();
fs.writeFileSync(path.join(__dirname,'firestore-trace.json'),JSON.stringify(json,null,1));})();
