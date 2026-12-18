// TEMPORARY verifier probe (not committed)
const srv=require('./srv.js');const O=(process.env.CI_SHOTS||'/tmp')+'/';
(async()=>{for(const look of ['precision','daylight']){let r=await srv({page:'features/pledge/app.html?look='+look,viewport:{width:820,height:900},touch:false,wait:2500});
const wide=await r.p.evaluate(()=>{const W=document.documentElement.clientWidth;return {fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).slice(0,4),sw:document.documentElement.scrollWidth,W,over:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>W+1).slice(0,8).map(e=>e.tagName+'.'+[...e.classList].join('.')+' r='+Math.round(e.getBoundingClientRect().right)+' "'+(e.innerText||'').slice(0,30)+'"')}});
console.log('app 820',look,JSON.stringify(wide));await r.p.screenshot({path:O+'app-820-'+look+'.png',fullPage:true});await r.b.close();
r=await srv({page:'features/pledge/dev.html?look='+look+'&widgets=pledge:W',viewport:{width:820,height:900},touch:false,wait:2500});await r.p.screenshot({path:O+'wide-820-'+look+'.png',fullPage:true});
console.log('wide',look,(await r.p.locator('.widget').first().innerText()).replace(/\n/g,' | ').slice(0,600));console.log('restart visible',await r.p.locator('[data-act^="p.restart"]:visible').count());await r.b.close();}})();
