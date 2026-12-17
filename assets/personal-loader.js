/* Personal-values loader: gets the owners' private values from Firestore and publishes them as window.HUB_PERSONAL.
   Same pattern as assets/plan-loader.js (read that first), one document next to the plan:
   - Where: users/{uid}/apps/hub/data/personal  { json:'<values as a string>', v:1, updatedAt }
   - What it holds (shape only, see docs/PLAN-DATA.md): weight goals, nutrition goals, water goals, the Training profile
     values (programme dates, phase table, targets, rules text), the daily-routine blocks and the weather fallback place.
   - When: after sign-in. A copy kept on this device (localStorage 'hub-personal-cache', tied to the uid, removed on sign-out)
     is applied at once, so later loads and offline starts look the same as before.
   - Event: window 'personal-ready' fires whenever the values were set or cleared (event.detail.data, may be null).
     Pages must work with no values (other accounts, offline first start) and redraw on this event.
   - HubPersonal.settled(ms) resolves when the first load finished (values or none), or after ms. Never rejects.
   - HubPersonal.fill(target, key, rename) keeps an existing object up to date: on every change it is emptied and refilled
     with HUB_PERSONAL[key] (keys passed through rename). Code that holds that object sees the new values at once.
   - Release 1 only: if the doc is missing and the open profile is one of the two owners', assets/owner-personal.js (seed data)
     is loaded and written once, in a transaction. Release 2 deletes that file and the SEED blocks below. */
(function(){
  if(window.HubPersonal) return;
  var CACHE='hub-personal-cache',PATH=['apps','hub','data','personal'];
  var BASE=(function(){try{return document.currentScript.src.replace(/[^\/]*$/,'')}catch(e){return ''}})();
  var status='loading',applied=null,waiters=[],fills=[];
  function settle(s){status=s;var w=waiters;waiters=[];w.forEach(function(f){try{f()}catch(e){}})}
  function ls(op,k,v){try{return op==='g'?localStorage.getItem(k):op==='s'?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){return null}}
  function refill(f){
    Object.keys(f.t).forEach(function(k){delete f.t[k]});
    var d=window.HUB_PERSONAL&&window.HUB_PERSONAL[f.key];
    if(d&&typeof d==='object') Object.keys(d).forEach(function(k){f.t[f.rename?f.rename(k):k]=JSON.parse(JSON.stringify(d[k]))});
  }
  window.HubPersonal={
    get status(){return status},
    get data(){return window.HUB_PERSONAL||null},
    get:function(key,dflt){var d=window.HUB_PERSONAL;return d&&d[key]!=null?d[key]:dflt},
    settled:function(ms){return new Promise(function(res){
      if(status!=='loading'||applied) return res();
      var t=setTimeout(res,ms==null?2500:ms);waiters.push(function(){clearTimeout(t);res()});})},
    fill:function(target,key,rename){var f={t:target,key:key,rename:rename};fills.push(f);refill(f);return target}
  };
  function publish(data){
    window.HUB_PERSONAL=data||undefined;
    fills.forEach(refill);
    try{window.dispatchEvent(new CustomEvent('personal-ready',{detail:{data:data||null}}))}catch(e){}
  }
  /* json string -> values object, set and announced (skipped if it is the one already in use) */
  function apply(json){
    if(!json||json===applied) return !!json&&json===applied;
    var data=null;try{data=JSON.parse(json)}catch(e){data=null}
    if(!data||typeof data!=='object'||Array.isArray(data)) return false;
    applied=json;publish(data);return true;
  }
  function clearData(){ls('r',CACHE);if(applied!==null||window.HUB_PERSONAL){applied=null;publish(null)}}

  /* 1. device copy, synchronously, before any page code runs */
  var c0=null;try{c0=JSON.parse(ls('g',CACHE)||'null')}catch(e){}
  if(c0&&c0.json) apply(c0.json);

  function docRef(db,uid){var r=db.collection('users').doc(uid);for(var i=0;i<PATH.length;i++) r=i%2===0?r.collection(PATH[i]):r.doc(PATH[i]);return r}
  function jsonOf(snap){try{var d=snap&&snap.exists?snap.data():null;return d&&typeof d.json==='string'?d.json:null}catch(e){return null}}

  /* ---- SEED (Release 1 only): delete this block, and assets/owner-personal.js, in Release 2 ---- */
  /* one of the two owners' profiles is open? (only used to decide who may seed in Release 1; both share one login) */
  function ownerOpen(){
    var q='';try{q=new URLSearchParams(location.search).get('profile')||''}catch(e){}
    return /^(bhargav|anusha)$/i.test(q||ls('g','hub-active-profile')||'');
  }
  function loadSeed(){return new Promise(function(res){
    if(window.HUB_PERSONAL_SEED) return res(window.HUB_PERSONAL_SEED);
    var s=document.createElement('script');s.src=BASE+'owner-personal.js?v=2';
    s.onload=function(){res(window.HUB_PERSONAL_SEED||null)};s.onerror=function(){res(null)};document.head.appendChild(s);})}
  function seedOnce(db,ref){
    return loadSeed().then(function(data){
      if(!data) return null;
      var json=JSON.stringify(data),won=false;
      return db.runTransaction(function(tx){return tx.get(ref).then(function(s){
        if(s.exists) return jsonOf(s);                    // someone (another tab) already wrote it: use theirs
        tx.set(ref,{json:json,v:1,seeded:true,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});won=true;return json;
      })}).then(function(j){window.__personalSeedWrote=(window.__personalSeedWrote||0)+(won?1:0);return j});
    });
  }
  /* ---- end SEED ---- */

  var started=false;
  function start(){
    if(started) return true;
    if(!window.firebase||!firebase.apps||!firebase.apps.length||!firebase.auth||!firebase.firestore) return false;
    started=true;
    firebase.auth().onAuthStateChanged(function(user){
      if(!user){clearData();return settle('none')}
      if(c0&&c0.uid&&c0.uid!==user.uid){c0=null;clearData()}   // a different account on this device: drop the old copy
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
      /* confirmed missing: other accounts simply have no personal values */
      /* SEED-USE (Release 1 only): the first sign-in of an owner's profile seeds it */
      if(!ownerOpen()) return;
      return seedOnce(db,ref).then(function(sj){ if(sj&&apply(sj)) ls('s',CACHE,JSON.stringify({uid:uid,json:sj})) });
      /* end SEED-USE */
    });
  }
  if(!start()){
    var tries=0,iv=setInterval(function(){if(start()||++tries>300){clearInterval(iv);if(!started)settle('none')}},50);
  }
})();
