// text >= 13px, targets >= 44px, widgets not clipped, per device/look and with every sheet
const srv=require('/home/claude/ironlog/tools/test/srv.js');
(async()=>{for(const dev of ['phone','laptop'])for(const look of ['precision','almanac','daylight']){
const {b,p,errs}=await srv({page:'design/widgets/diet.html?look='+look+(dev==='laptop'?'&dev=laptop':''),viewport:{width:dev==='phone'?390:1440,height:900},wait:1200});
const out={small:new Set(),tiny:new Set(),clip:new Set()};
const scan=async tag=>{const r=await p.evaluate(()=>{const o={small:[],tiny:[],clip:[]};document.querySelectorAll('#stage *').forEach(e=>{const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return;const r=e.getBoundingClientRect();if(!r.width)return;
 if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&parseFloat(cs.fontSize)<13)o.small.push(e.textContent.trim().slice(0,30));
 if(e.matches('button,a,[role=button],[role=radio],input')&&!e.closest('.weekstrip')&&(r.width<43.5||r.height<43.5)&&!e.matches('.sr-only'))o.tiny.push((e.getAttribute('aria-label')||e.textContent.trim()).slice(0,30)+' '+Math.round(r.width)+'x'+Math.round(r.height))});
 document.querySelectorAll('#grid .widget').forEach(w=>{if(w.scrollHeight>w.clientHeight+1||w.scrollWidth>w.clientWidth+1)o.clip.push(w.getAttribute('aria-label')+' '+w.scrollHeight+'/'+w.clientHeight)});return o});
 for(const k in r)r[k].forEach(x=>out[k].add(tag+': '+x))};
await scan('rest');
for(const s of ['day','meal|lu','pick|sn','log','log|saved','log|plan','log|num','new|scan','new|ai','week','pantry','low','habits','menu']){await p.evaluate(s=>window.__dw.launch(s),s);await p.waitForTimeout(500);if(s==='new|scan')await p.waitForTimeout(1600);await scan(s);await p.keyboard.press('Escape');await p.waitForTimeout(350)}
console.log(dev,look,'small:',out.small.size,'tiny:',out.tiny.size,'clipped:',out.clip.size,'errors:',errs.length);[...out.small,...out.tiny,...out.clip].slice(0,12).forEach(x=>console.log('   ',x));await b.close()}})();
