// Overlap check for design/today-mockup.html (T-201 rev 2 and 3). LOOK=precision|almanac|daylight picks the look.
// Badges in a frame with a sheet open are skipped: the sheet and its scrim cover them.
// 1. ring-fit: every text box inside a ring label lies inside the ring's inner circle.
// 2. ring-stroke: no other text box crosses a ring's outer circle.
// 3. badge: no edit badge (visual circle) overlaps any text box.
// 4. clip-right: no text box inside a device ends beyond the device's content edge.
// Runs for phone/tablet/laptop x 4 times, normal and Larger text. Usage: node toverlap.js [large]
const srv=require('/home/claude/ironlog/tools/test/srv.js');
(async()=>{const out={};let total=0,rings=0,badges=0;
for(const large of process.argv[2]==='both'?[false,true]:[process.argv[2]==='large'])
for(const dev of ['phone','tablet','laptop'])for(const time of ['morning','gym','evening','night']){
  const {b,p}=await srv({page:'design/today-mockup.html',viewport:{width:1440,height:900},wait:1200});
  await p.click('#c-dev [data-v='+dev+']');await p.click('#c-time [data-v='+time+']');
  if(large)await p.evaluate(()=>document.documentElement.setAttribute('data-text-size','large'));
  await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{const res=[];let nR=0,nB=0;
    const texts=[];const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
    while((n=tw.nextNode())){if(!n.textContent.trim())continue;const el=n.parentElement;if(!el||el.closest('svg,script,style,.wbadge'))continue;
      const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)continue;
      const rg=document.createRange();rg.selectNodeContents(n);for(const q of rg.getClientRects()){if(q.width<1||q.height<1)continue;texts.push({q,el,t:n.textContent.trim().slice(0,30)})}}
    const where=el=>{const w=el.closest('.widget');const f=el.closest('[id^=f-],#cat,[id^=i-]');return (w?w.getAttribute('aria-label').split(',')[0]+' '+(w.className.match(/widget--(\w)/)||[])[1]:el.className||el.tagName)+' @'+(f?f.id:'?')};
    // visible = inside its device's visible area (frames clip content)
    const clipOf=el=>{let L=-1e9,T=-1e9,Rr=1e9,B=1e9;for(let a=el.parentElement;a;a=a.parentElement){const o=getComputedStyle(a);if(/(hidden|auto|scroll|clip)/.test(o.overflowX+o.overflowY)){const r=a.getBoundingClientRect();L=Math.max(L,r.left);T=Math.max(T,r.top);Rr=Math.min(Rr,r.right);B=Math.min(B,r.bottom)}}return {L,T,R:Rr,B}};
    const vis=(q,c)=>q.right>c.L+1&&q.left<c.R-1&&q.bottom>c.T+1&&q.top<c.B-1;
    texts.forEach(T=>{T.c=clipOf(T.el);T.v=vis(T.q,T.c);T.dev=T.el.closest('.device')});
    document.querySelectorAll('.ring').forEach(rn=>{const R=rn.getBoundingClientRect();if(!R.width)return;nR++;const cx=R.left+R.width/2,cy=R.top+R.height/2,inner=R.width*0.40-1,outer=R.width/2;
      const rc=clipOf(rn);if(!vis(R,rc))return;const box=rn.closest('.widget,.card,.pv-box,.cell,.banner')||rn.parentElement;
      texts.forEach(T=>{if(!T.v||!box.contains(T.el))return;const q=T.q;const inside=rn.contains(T.el);const cs=[[q.left,q.top],[q.right,q.top],[q.left,q.bottom],[q.right,q.bottom]];
        if(inside){const far=Math.max(...cs.map(c=>Math.hypot(c[0]-cx,c[1]-cy)));if(far>inner)res.push(['ring-fit',where(rn),T.t,(far-inner).toFixed(1)+'px'])}
        else{const nx=Math.max(q.left,Math.min(cx,q.right)),ny=Math.max(q.top,Math.min(cy,q.bottom));if(Math.hypot(nx-cx,ny-cy)<outer-0.5)res.push(['ring-stroke',where(rn),T.t])}})});
    document.querySelectorAll('.wbadge').forEach(bd=>{const s=bd.firstElementChild;if(!s)return;const B=s.getBoundingClientRect();if(!B.width)return;nB++;const cx=B.left+B.width/2,cy=B.top+B.height/2,rad=B.width/2;
      const bc=clipOf(bd);if(!vis(B,bc))return;if(bd.closest('.shell[data-overlay]'))return;const dv=bd.closest('.device');
      texts.forEach(T=>{if(!T.v||T.dev!==dv)return;const q=T.q;const nx=Math.max(q.left,Math.min(cx,q.right)),ny=Math.max(q.top,Math.min(cy,q.bottom));if(Math.hypot(nx-cx,ny-cy)<rad)res.push(['badge',where(bd),T.t])})});
    document.querySelectorAll('.device .content').forEach(c=>{const C=c.getBoundingClientRect();texts.forEach(T=>{if(!c.contains(T.el)||!T.v)return;if(T.el.closest('.weekstrip,.partner,.stack'))return;if(T.q.right>C.right+0.5&&T.q.left<C.right)res.push(['clip-right',where(T.el),T.t])})});
    texts.forEach(T=>{if(!T.v)return;const f=parseFloat(getComputedStyle(T.el).fontSize);if(f<12.95)res.push(['text-under-13px',where(T.el),T.t,f.toFixed(1)+'px'])});
    return {res,nR,nB}});
  rings+=r.nR;badges+=r.nB;
  r.res.forEach(x=>{const k=x.slice(0,3).join(' | ');out[k]=out[k]||new Set();out[k].add((large?'L:':'')+dev[0]+time[0]+(x[3]?'('+x[3]+')':''))});
  total+=r.res.length;await b.close()}
Object.keys(out).sort().forEach(k=>console.log(k,'::',[...out[k]].join(' ')));
console.log('rings checked',rings,'badges checked',badges,'problems',total)})();
