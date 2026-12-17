// Toast rules: lasts >= 7 s when it has Undo, pauses while hovered, never covers the buttons of an open sheet.
const T='.toast';const WORDS=/tog|del|remove|done|complete|check|clear|reset|archive|snooze|skip/i;
const find=p=>p.locator(T).first();
const shown=async p=>(await find(p).count())>0&&await find(p).isVisible();
// triggers a toast by really clicking likely controls; returns the selector clicked (or '' when one was already up / none appears)
async function trigger(p){if(await shown(p))return '';
 const sels=await p.evaluate(()=>[...document.querySelectorAll('[data-act]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&window.__uc.shown(e)}).map(e=>e.dataset.act));
 for(const a of [...new Set(sels)].filter(a=>WORDS.test(a)).slice(0,8)){const sel='[data-act="'+a+'"]';const tc=Date.now();try{await p.locator(sel).first().click({timeout:2000})}catch(e){continue}p.__ucT0=tc;await p.waitForTimeout(250);if(await shown(p))return sel;if((await p.$$('.sheet,[role=dialog]')).length)await p.keyboard.press('Escape')}
 return null}
// cover check: toast rect against buttons/controls of an open sheet
const cover=p=>p.evaluate(()=>{const U=window.__uc,t=document.querySelector('.toast');if(!t)return [];const sh=U.sheetOpen();if(!sh.length)return [];const a=t.getBoundingClientRect();const f=[];
 for(const x of U.targets()){if(x.el.closest('.toast')||!sh.some(s=>s.contains(x.el)))continue;const b=x.r;const ow=Math.min(a.right,b.right)-Math.max(a.left,b.left),oh=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(ow>2&&oh>2)f.push('toast covers '+U.name(x.el))}return f});
// timing is measured from the moment of the click (not after the checks), so an exact 7 s toast passes.
// opt.timing: also measure duration and hover pause (about 17 s)
module.exports=async function(p,opt){const out={fails:[],warns:[],na:0};const trig=await trigger(p);
 if(trig===null){out.na=1;return out}
 out.fails.push(...await cover(p));
 const hasUndo=await p.evaluate(()=>!!document.querySelector('.toast [data-act=undo],.toast .toast-action,.toast button'));
 if(opt.timing&&hasUndo&&trig){const t0=p.__ucT0||Date.now();while(Date.now()-t0<7400&&await shown(p))await p.waitForTimeout(150);const gone=Date.now()-t0;if(gone<7000)out.fails.push('toast with Undo gone after '+(gone/1000).toFixed(1)+' s (needs 7 s)');
  if(await trigger(p)!==null||await shown(p)){const bx=await find(p).boundingBox();if(bx){await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);const h0=Date.now();while(Date.now()-h0<9000&&await shown(p))await p.waitForTimeout(200);if(!(await shown(p)))out.fails.push('toast vanished after '+((Date.now()-h0)/1000).toFixed(1)+' s while hovered (should pause)');await p.mouse.move(0,0)}}}
 else if(opt.timing&&!hasUndo)out.warns.push('toast has no Undo: timing not checked');
 out.fails.push(...await cover(p));return out};
module.exports.cover=cover;module.exports.shown=shown;
