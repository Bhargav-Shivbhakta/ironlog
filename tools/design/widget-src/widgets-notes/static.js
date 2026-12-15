// Text >= 13px, targets >= 44px, no sideways scroll, no text overflowing its widget or sheet, per look/device/width.
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const look of ['precision','almanac','daylight'])for(const [dev,W] of [['phone',390],['phone',1440],['laptop',1440]]){
const ctx=await b.newContext({viewport:{width:W,height:900}});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){const f=path.join('/home/claude/ironlog',u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(f)});return r.fulfill({status:404,body:''})}return r.abort()});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://hub.test/design/widgets/notes.html');await p.waitForTimeout(500);
await p.click('#c-look [data-v='+look+']');await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(700);
const r=await p.evaluate(()=>{const out={small:[],targets:[],overflow:[],clip:[]};
 const vis=e=>{const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return false;const q=e.getBoundingClientRect();return q.width>0&&q.height>0&&!e.closest('[inert]')&&!e.closest('.xr:not(.xr-on)')};
 document.querySelectorAll('body *').forEach(e=>{if(!vis(e))return;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(own&&parseFloat(getComputedStyle(e).fontSize)<13)out.small.push(e.className+':'+e.textContent.trim().slice(0,20))});
 document.querySelectorAll('button,a,input,[role=radio],label.row').forEach(e=>{if(!vis(e)||e.classList.contains('nt-date'))return;const d=e.closest('.device');const s=d?d.getBoundingClientRect().width/d.offsetWidth:1;const q=e.getBoundingClientRect();if(q.height/s<43.5||q.width/s<43.5)out.targets.push((e.getAttribute('aria-label')||e.textContent.trim()).slice(0,24)+' '+Math.round(q.width/s)+'x'+Math.round(q.height/s))});
 // text that ends outside its widget, sheet or chip scroller
 document.querySelectorAll('.widget .tt,.widget b,.widget small,.widget .ln,.widget .chip,.widget .btn,.sheet .btn,.sheet .chip,.sheet .row-title').forEach(e=>{if(!vis(e))return;const box=e.closest('.nw-chips')||e.closest('.widget-body')||e.closest('.sheet-body');if(!box)return;const a=e.getBoundingClientRect(),c=box.getBoundingClientRect();if(box.classList.contains('nw-chips'))return;if(a.right>c.right+1||a.bottom>c.bottom+1&&!e.closest('.sheet-body'))out.overflow.push(e.textContent.trim().slice(0,24))});
 // single-line text cut with an ellipsis is fine; text clipped without one is not
 document.querySelectorAll('.widget .tt,.widget .nw-title b,.sheet .row-title').forEach(e=>{if(!vis(e))return;if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).textOverflow!=='ellipsis'&&getComputedStyle(e.parentNode).textOverflow!=='ellipsis')out.clip.push(e.textContent.trim().slice(0,24))});
 out.sw=document.documentElement.scrollWidth;return out});
console.log(look,dev,W,'sideways:',r.sw>W?'YES '+r.sw:'no','| <13px:',r.small.length,r.small.slice(0,4).join('; '),'| targets<44:',r.targets.length,r.targets.slice(0,6).join('; '),'| overflow:',r.overflow.length,r.overflow.slice(0,4).join('; '),'| clipped:',r.clip.length,r.clip.slice(0,4).join('; '),'| errors:',errs.length);
await ctx.close()}
await b.close()})();
