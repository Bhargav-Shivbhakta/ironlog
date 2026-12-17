/* ---------------------------------------------------------------------
   Which blocks a day really has. The Schedule app swaps Bhargav's Saturday
   between a laundry-week and a deep-clean-week version (by week number)
   whenever the saved Saturday still matches one of them, and a tick is
   saved by the block's position in THAT list. Everything outside the
   Schedule app (Today widgets, Insights, Pledge, voice) must count blocks
   the same way or ticks land on the wrong block.
   KEEP IN SYNC with buildBhargavSaturday() / resolveDayBlocks() in
   apps/schedule.html.
--------------------------------------------------------------------- */
(function(){
  /* The Saturday blocks are private data (assets/personal-loader.js, key "routine.saturday"): [start, end, activity, category?] rows.
     With none (other accounts, offline first start) the saved day is used as it is, like every other day. */
  const tR=(start,end,activity,category)=>({start,end,activity,category:category||null});
  function saturday(variant){
    const R=window.HubPersonal&&HubPersonal.get('routine'),rows=R&&R.saturday&&R.saturday[variant];
    return Array.isArray(rows)?rows.map(r=>tR(r[0],r[1],r[2],r[3])):[];
  }
  function parity(dateStr){
    const ref=new Date('2026-01-03T12:00:00'),d=new Date(dateStr+'T12:00:00');
    const weeks=Math.floor(Math.round((d-ref)/864e5)/7);
    return((weeks%2)+2)%2;                       // 0 = laundry week, 1 = deep-clean week
  }
  window.resolveDayBlocks=function(profile,dayName,dateStr,templates){
    const stored=(templates&&templates[dayName])||[];
    if(profile==='Bhargav'&&dayName==='Saturday'&&dateStr){
      const L=saturday('laundry'),D=saturday('deepclean');
      if(!L.length||!D.length)return stored;
      const same=v=>stored.length===v.length&&stored.every((b,i)=>b.activity===v[i].activity);
      if(same(L)||same(D))return parity(dateStr)===0?L:D;
    }
    return stored;
  };
})();
