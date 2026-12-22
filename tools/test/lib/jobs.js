// Jobs: [{name, steps:[{click:sel|text},{fill:[sel,text]},{type:[sel,text]},{expect:sel|text},{wait:ms},{toast:true}]}], run with REAL pointer clicks.
const cssLike=s=>/^(css=|text=|xpath=|[.#\[]|[a-z][\w-]*[.#\[:>])/i.test(s)||/\s>\s/.test(s);
const loc=(p,s)=>cssLike(s)?p.locator(s).first():p.locator('button,a,[role=button],[role=radio],[role=tab],[role=switch],[data-act],label,summary').filter({hasText:s}).first();
const any=(p,s)=>cssLike(s)?p.locator(s).first():p.getByText(s).first();
const T=require('./taps');
module.exports=async function(p,jobs,reload,toastCover){const res=[];
 for(const j of jobs){let err=null,taps=0;
  // job.fresh: forget what the earlier jobs saved before the reload; job.see: bring that element into view (a widget below the fold draws only then)
  if(!T.chained(j)){if(j.fresh)await p.evaluate(async()=>{history.replaceState(null,'',location.pathname+location.search);localStorage.clear();sessionStorage.clear();for(const d of(indexedDB.databases?await indexedDB.databases():[]))indexedDB.deleteDatabase(d.name)}).catch(()=>{});await reload()}
  if(j.see)await p.locator(j.see).first().scrollIntoViewIfNeeded({timeout:5000}).catch(()=>{});
  try{for(const s of j.steps){
    if(s.click!=null){await loc(p,s.click).click({timeout:3000});if(T.isTap(s))taps++;await p.waitForTimeout(250)}
    else if(s.maybe!=null){const l=loc(p,s.maybe);if(await l.isVisible()){await l.click({timeout:3000});if(T.isTap(s))taps++;await p.waitForTimeout(250)}}   // a step only one layout has (the laptop's extra tab)
    else if(s.fill){await loc(p,s.fill[0]).fill(s.fill[1],{timeout:3000});await p.waitForTimeout(100)}
    else if(s.type){const l=loc(p,s.type[0]);await l.click({timeout:3000});await p.keyboard.press('Control+A');await p.keyboard.type(s.type[1],{delay:20});await p.waitForTimeout(100)}   // real keystrokes (fill's insertText is ignored in touch emulation)
    else if(s.expect!=null){await any(p,s.expect).waitFor({state:'visible',timeout:2500})}
    else if(s.wait){await p.waitForTimeout(s.wait)}
    else if(s.toast){const c=await toastCover(p);if(c.length)throw new Error(c[0])}
    else if(s.noclip){const c=await require('./noclip')(p,s.noclip);if(c.length)throw new Error(c.join('; '))}
    else throw new Error('unknown step '+JSON.stringify(s))}
    const v=T.verdict(j,taps);if(v)err=v}
  catch(e){const L=e.message.split('\n');err=(L[0].replace('locator.click: ','')+' '+(L.find(x=>/intercepts|not visible|outside|disabled/.test(x))||'').replace(/\x1b\[\d+m/g,'').trim()).slice(0,160)}
  res.push({name:j.name,ok:!err,err:err&&err+' [real taps '+taps+', declared '+j.taps+']',taps,declared:j.taps,daily:T.freq(j)==='daily'})}
 return res};
