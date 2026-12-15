// node shots.js skin [look] [dev] : screenshots of the frame, each sheet, and the full page
const L=require('./lib.js');const app=process.argv[2]||'skin';const looks=(process.argv[3]||'precision,almanac,daylight').split(',');const devs=(process.argv[4]||'phone,laptop').split(',');
const OUT='/tmp/claude-0/-home-claude/55cf15d4-84c0-565e-b024-e280841ef272/scratchpad/widgets/'+app+'/';
const SHEETS={skin:['step~n2','routine','tonight','weekly','products'],pledge:['ticket~p1','ticket~p5','ticket~p6','all']}[app];
(async()=>{for(const look of looks)for(const dev of devs){const {b,p,errs}=await L('design/widgets/'+app+'.html',{look,dev,w:dev==='phone'?390:1440,touch:false});
  await p.addStyleTag({content:'.ctl{position:static!important}'});await p.locator('#stage .frame-box').screenshot({path:OUT+look+'-'+dev+'-board.png'});if(dev==='phone'){await p.evaluate(()=>{const c=document.querySelector('#f .content');c.scrollTop=c.scrollHeight});await p.waitForTimeout(300);await p.locator('#stage .frame-box').screenshot({path:OUT+look+'-'+dev+'-board-end.png'});await p.evaluate(()=>{document.querySelector('#f .content').scrollTop=0})}
  for(const s of (process.env.NOSHEETS?[]:SHEETS)){await p.evaluate(s=>{document.querySelector('[data-act="demo|'+s+'"]').click()},s);await p.waitForTimeout(700);await p.locator('#stage .frame-box').screenshot({path:OUT+look+'-'+dev+'-sheet-'+s.replace('~','-')+'.png'});await p.keyboard.press('Escape');await p.waitForTimeout(400)}
  console.log(look,dev,'errors:',errs.length?errs:'none');await b.close()}})();
