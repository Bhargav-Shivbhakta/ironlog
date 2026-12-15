// Today mockup: real pointer clicks (Playwright actionability) on the banner's first-row tools at rest, per look and device.
// Each line should show the control's label as the click target (n/a: not shown in that look; Almanac phone keeps Edit in the bar).
const srv=require('./srv.js');
(async()=>{const out=[];for(const look of ['precision','almanac','daylight'])for(const dev of ['phone','tablet','laptop']){
 const {b,p,errs}=await srv({page:'design/today-mockup.html',wait:1200,look});await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(300);
 await p.evaluate(()=>document.addEventListener('click',e=>{window.__hit=(e.target.closest('button,a')||e.target).getAttribute('aria-label')||e.target.className},true));
 const B='#sh-board ';const r={};
 const tryClick=async(sel,name)=>{const l=p.locator(B+sel).first();if(!(await l.count())){r[name]='n/a';return false}await p.evaluate(()=>window.__hit=null);try{await l.click({timeout:4000});await p.waitForTimeout(200);r[name]=await p.evaluate(()=>window.__hit)}catch(e){r[name]='BLOCKED '+e.message.split('\n')[0].slice(0,80)}return true};
 await tryClick('.banner-slot [aria-label^="Showing Alex"], .banner-slot .who-btn','person');
 if(await tryClick('.banner-slot [data-act="banner.menu"]','bannerMenu'))r.bannerSheet=await p.evaluate(B=>!!document.querySelector(B+'.sheet'),B);
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
 if(await tryClick('.banner-slot [data-act="lay.edit"]','edit'))r.editOn=await p.evaluate(B=>document.querySelector(B).classList.contains('edit'),B);
 if(r.edit==='n/a'){ // Almanac tablet/laptop: Edit lives in the bar
   if(await tryClick('.topbar [data-act="lay.edit"]','barEdit'))r.editOn=await p.evaluate(B=>document.querySelector(B).classList.contains('edit'),B);}
 out.push(look+' '+dev+' '+JSON.stringify(r)+(errs.length?' ERR '+errs:''));await b.close()}
 console.log(out.join('\n'))})();
