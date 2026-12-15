const srv=require('./srv.js');const app=process.argv[2],W=+(process.argv[3]||1440);
(async()=>{const {b,p,errs}=await srv('design/widgets/'+app+'.html',W,900,1);
for(const look of ['precision','almanac','daylight']){await p.click('#c-look [data-v='+look+']');
 for(const dev of ['phone','laptop']){await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(250);
  for(const panel of (process.env.PANELS||'x').split(',')){ if(panel!=='x'){await p.click('[data-act="'+panel+'"] >> nth=0');await p.waitForTimeout(120)}
  const r=await p.evaluate(()=>[...document.querySelectorAll('#f-main .widget')].map(w=>{const bd=w.querySelector('.widget-body');return w.getAttribute('data-size-key')+':'+Math.round(bd.clientHeight)+'/'+Math.round(bd.scrollHeight)+(bd.scrollHeight>bd.clientHeight+1?' OVER':'')+(bd.scrollWidth>bd.clientWidth+1?' WIDE':'')}).join('  '));
  console.log(look,dev,panel,r)}}}
console.log(await p.evaluate(()=>{const e=document.querySelector('.t-num,.t-big');return e.className+' '+getComputedStyle(e).fontFamily}));
console.log(errs);await b.close()})();
