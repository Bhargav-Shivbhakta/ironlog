/* Plan loader: gets the owner's private plan from Firestore and publishes it as window.BHARGAV_PLAN.
   - Where: users/{uid}/apps/hub/data/plan  { json:'<plan data as a string>', v:1, updatedAt }  (same pattern as every other store).
   - When: after sign-in. A copy kept on this device (localStorage 'hub-plan-cache', tied to the uid, removed on sign-out)
     is applied at once, so later loads and offline starts behave exactly like the old bundled file.
   - Event: window 'plan-ready' fires whenever window.BHARGAV_PLAN was set or cleared (event.detail.plan, may be null).
     Pages must work with no plan (other people, offline first start) and redraw on this event.
   - HubPlan.settled(ms) resolves when the first load finished (plan or none), or after ms, whichever is first. Never rejects.
   - Release 1 only: if the doc is missing and the open profile is the owner's, assets/bhargav-plan.js (seed data) is loaded
     and written once, in a transaction. Release 2 deletes that file and the SEED block below. */
(function(){
  if(window.HubPlan) return;
  var CACHE='hub-plan-cache',PATH=['apps','hub','data','plan'];
  var BASE=(function(){try{return document.currentScript.src.replace(/[^\/]*$/,'')}catch(e){return ''}})();
  var status='loading',applied=null,waiters=[];
  function settle(s){status=s;var w=waiters;waiters=[];w.forEach(function(f){try{f()}catch(e){}})}
  window.HubPlan={
    get status(){return status},
    settled:function(ms){return new Promise(function(res){
      if(status!=='loading'||applied) return res();
      var t=setTimeout(res,ms==null?2500:ms);waiters.push(function(){clearTimeout(t);res()});})}
  };
  function ls(op,k,v){try{return op==='g'?localStorage.getItem(k):op==='s'?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){return null}}
  function publish(plan){
    window.BHARGAV_PLAN=plan||undefined;
    try{window.dispatchEvent(new CustomEvent('plan-ready',{detail:{plan:plan||null}}))}catch(e){}
  }
  /* json string -> plan object, set and announced (skipped if it is the plan already in use) */
  function apply(json){
    if(!json||json===applied||!window.PlanEngine) return !!json&&json===applied;
    var plan=null;try{plan=window.PlanEngine.build(JSON.parse(json))}catch(e){plan=null}
    if(!plan) return false;
    applied=json;publish(plan);return true;
  }
  function clearPlan(){ls('r',CACHE);if(applied!==null||window.BHARGAV_PLAN){applied=null;publish(null)}}

  /* 1. device copy, synchronously, before any page code runs */
  var c0=null;try{c0=JSON.parse(ls('g',CACHE)||'null')}catch(e){}
  if(c0&&c0.json) apply(c0.json);

  function docRef(db,uid){var r=db.collection('users').doc(uid);for(var i=0;i<PATH.length;i++) r=i%2===0?r.collection(PATH[i]):r.doc(PATH[i]);return r}
  function jsonOf(snap){try{var d=snap&&snap.exists?snap.data():null;return d&&typeof d.json==='string'?d.json:null}catch(e){return null}}

  /* ---- SEED (Release 1 only): delete this block, and assets/bhargav-plan.js, in Release 2 ---- */
  /* the open profile is the plan's owner? (only used to decide who may seed in Release 1) */
  function ownerOpen(){
    var q='';try{q=new URLSearchParams(location.search).get('profile')||''}catch(e){}
    return /^bhargav$/i.test(q||ls('g','hub-active-profile')||'');
  }
  function loadSeed(){return new Promise(function(res){
    if(window.BHARGAV_PLAN_SEED) return res(window.BHARGAV_PLAN_SEED);
    var s=document.createElement('script');s.src=BASE+'bhargav-plan.js?v=1';
    s.onload=function(){res(window.BHARGAV_PLAN_SEED||null)};s.onerror=function(){res(null)};document.head.appendChild(s);})}
  function seedOnce(db,ref){
    return loadSeed().then(function(data){
      if(!data) return null;
      var json=JSON.stringify(data),won=false;
      return db.runTransaction(function(tx){return tx.get(ref).then(function(s){
        if(s.exists) return jsonOf(s);                    // someone (another tab) already wrote it: use theirs
        tx.set(ref,{json:json,v:1,seeded:true,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});won=true;return json;
      })}).then(function(j){window.__planSeedWrote=(window.__planSeedWrote||0)+(won?1:0);return j});
    });
  }
  /* ---- end SEED ---- */

  var started=false;
  function start(){
    if(started) return true;
    if(!window.firebase||!firebase.apps||!firebase.apps.length||!firebase.auth||!firebase.firestore) return false;
    started=true;
    firebase.auth().onAuthStateChanged(function(user){
      if(!user){clearPlan();return settle('none')}
      if(c0&&c0.uid&&c0.uid!==user.uid){c0=null;clearPlan()}   // a different account on this device: drop the old copy
      load(user.uid).catch(function(){}).then(function(){if(status==='loading')settle(applied?'ready':'none')});
    });
    return true;
  }
  function load(uid){
    var db=firebase.firestore(),ref=docRef(db,uid);
    var fromCache=ref.get({source:'cache'}).then(jsonOf,function(){return null});
    return fromCache.then(function(cj){
      if(cj&&apply(cj)) settle('ready');
      return ref.get({source:'server'}).catch(function(){return ref.get()}).catch(function(){return null});
    }).then(function(snap){
      if(!snap) return;                                   // offline: whatever the cache gave is what we have
      var j=jsonOf(snap);
      if(j){ if(apply(j)) ls('s',CACHE,JSON.stringify({uid:uid,json:j})); return }
      if(snap.metadata&&snap.metadata.fromCache) return; // not a confirmed "missing"
      /* confirmed missing: other people simply have no plan */
      /* SEED-USE (Release 1 only): the owner's first sign-in seeds it */
      if(!ownerOpen()) return;
      return seedOnce(db,ref).then(function(sj){ if(sj&&apply(sj)) ls('s',CACHE,JSON.stringify({uid:uid,json:sj})) });
      /* end SEED-USE */
    });
  }
  if(!start()){
    var tries=0,iv=setInterval(function(){if(start()||++tries>300){clearInterval(iv);if(!started)settle('none')}},50);
  }
})();
