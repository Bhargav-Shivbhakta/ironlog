// Checks that chores-widget.css draws S, M and L exactly like chores.css (computed styles of every element, 3 looks x 2 widths). SAME=1 reloads with the same file (the control: layout noise).
// Run: bash tools/ci/lock.sh node features/chores/css-check.js   (or on GitHub with tools/ci/submit.js)
const srv=require('../../tools/test/srv.js'),fs=require('fs');
const W=fs.readFileSync(__dirname+'/chores-widget.css','utf8');
const grab=()=>{const out=[];const els=[...document.querySelectorAll('.widget, .widget *')];const props=['display','position','flex','gap','padding','margin','width','height','font-size','font-weight','line-height','color','background-color','border-radius','box-shadow','overflow','text-overflow','white-space','align-items','justify-content','grid-template-columns','opacity','min-width','min-height','letter-spacing','font-family','cursor','text-align','flex-wrap','-webkit-line-clamp','visibility'];
 for(const e of els){const cs=getComputedStyle(e);out.push((e.className&&e.className.baseVal===undefined?e.className:'')+'|'+e.tagName+'|'+props.map(p=>cs.getPropertyValue(p)).join(';'));}return out};
(async()=>{let bad=0;
for(const look of ['precision','daylight','almanac'])for(const size of ['S','M','L'])for(const w of [390,1440]){
 const s=await srv({page:`features/chores/dev.html?widgets=chores:${size}&look=${look}&history=1`,viewport:{width:w,height:900},wait:1500});
 const a=await s.p.evaluate(grab);
 if(process.env.SAME!=='1')await s.p.route('**/features/chores/chores.css',r=>r.fulfill({status:200,contentType:'text/css',body:W}));
 await s.p.reload();await s.p.waitForTimeout(1500);
 const b=await s.p.evaluate(grab);
 let d=0;if(a.length!==b.length){console.log(look,size,w,'count differs',a.length,b.length);bad++}else{for(let i=0;i<a.length;i++)if(a[i]!==b[i]){if(d++<3)console.log(look,size,w,'\n A',a[i],'\n B',b[i]);}if(d)bad++}
 console.log(look,size,w,'els',a.length,'diff',d,'errs',s.errs.length);
 await s.b.close();}
console.log('BAD',bad);process.exit(bad?1:0)})();
