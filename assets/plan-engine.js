/* Plan engine: the generic logic behind a dated, phased training and diet plan.
   It holds NO plan data. Call PlanEngine.build(data) with a plan object (see docs/PLAN-DATA.md for the shape)
   and you get the same API Training, Diet, Pledge and the Hub have always used on window.BHARGAV_PLAN:
   phaseFor, deloadFor, active, resolve, allWorkouts, suryaFor, warmupFor, applyDietPhase, restoreDietMenu,
   menuTotals, addDays, plus the data fields (effective, end, phases, deloads, days, rules, mealSplit, menus ...).
   The data lives in Firestore (loaded by assets/plan-loader.js), never in this public file. */
(function(){
  function clone(o){return JSON.parse(JSON.stringify(o))}
  function fmt(t,v){return String(t).replace(/\{(\w+)\}/g,function(m,k){return v&&v[k]!=null?v[k]:''})}
  function pad(n){return (n<10?'0':'')+n}
  function addDays(d,k){var t=new Date(d+'T00:00:00');t.setDate(t.getDate()+k);return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())}
  function pick(v,n){return v&&typeof v==='object'?(n<=v.le?v.lo:v.hi):v}   /* a value that depends on the phase number */

  function build(D){
    if(!D||!Array.isArray(D.phases)||!D.phases.length) return null;
    var EFFECTIVE=D.effective,END=D.end,PHASES=D.phases,DELOADS=D.deloads||[],DAYS=D.days||[],
        CAT=D.cat||{},DSHORT=D.dshort||{},W=D.workouts||{},WARM=D.warm||{},COOL=D.cool||{},
        T=D.text||{},SURYA=D.surya||{},PREP=D.prep||{},DIET=D.diet||{},MENUS=D.menus||{};

    function phaseFor(date){
      if(!date||date<EFFECTIVE) return null;
      for(var i=0;i<PHASES.length;i++) if(date>=PHASES[i].start&&date<=PHASES[i].end) return PHASES[i];
      return date>END?PHASES[PHASES.length-1]:null;
    }
    function deloadFor(date){for(var i=0;i<DELOADS.length;i++) if(date>=DELOADS[i].start&&date<=DELOADS[i].end) return DELOADS[i];return null}
    function active(date){return !!date&&date>=EFFECTIVE}
    function inWindow(list,date,n){
      for(var i=0;i<(list||[]).length;i++){var w=list[i];if((w.phase==null||w.phase===n)&&date>=w.start&&date<=w.end) return w}
      return null;
    }

    function cardioText(day,ph,deload){
      var e=(D.week||{})[day]||{};
      if(e.cardio!=null) return e.cardio;
      return e.cardioKind+(T.cardioJoin||' · ')+(deload?T.deloadCardio:ph.cardio);
    }
    function weekSchedule(ph,deload){
      var out={};
      Object.keys(D.week||{}).forEach(function(d){
        var e=D.week[d];
        out[d]={main:pick(e.main,ph.n),cardio:cardioText(d,ph,deload),purpose:pick(e.purpose,ph.n),status:e.status};
      });
      return out;
    }
    function X(day,spec,deload){
      var c=CAT[spec.key],ex={id:'n-'+DSHORT[day]+'-'+spec.key,name:c[0],equip:c[1],cue:c[2],rest:spec.rest,repUnit:'reps'};
      var sets=spec.sets,a=spec.a,b=spec.b,planText=null,topSet=false;
      if(spec.top){
        if(deload){sets=Math.max(1,Math.ceil(sets/2));a=spec.back[1];b=spec.back[2]}
        else{
          topSet=true;
          planText=fmt(T.topSet,{t1:spec.top[0],t2:spec.top[1],bs:spec.back[0],b1:spec.back[1],b2:spec.back[2],drop:spec.drop});
        }
      }else if(deload){sets=Math.max(1,Math.ceil(sets/2))}
      ex.sets=sets;ex.repMin=a;ex.repMax=b;
      if(topSet){ex.topSet=true;ex.planText=planText;ex.backSets=spec.back[0];ex.topReps=spec.top.join('–');ex.backReps=spec.back[1]+'–'+spec.back[2]}
      if(deload){
        ex.rest=Math.min(ex.rest,T.deloadRestMax);
        ex.planText=fmt(T.deloadPlan,{sets:sets,a:a,b:b,note:deload.taper?T.taperNote:T.deloadNote});
      }
      return ex;
    }
    var cache={};
    function resolve(date){
      var ph=phaseFor(date);if(!ph) return null;
      var dl=deloadFor(date),key=ph.n+'|'+(dl?dl.start:'-');
      if(cache[key]) return cache[key];
      var workouts={};
      DAYS.forEach(function(d){workouts[d]=((W[ph.n]||{})[d]||[]).map(function(s){return X(d,s,dl)})});
      cache[key]={phase:ph,deload:dl,workouts:workouts,weekSchedule:weekSchedule(ph,!!dl),restDayNotes:clone(D.restDayNotes||{})};
      return cache[key];
    }
    /* every exercise ever programmed (all phases) - for lists that span the whole plan */
    function allWorkouts(){
      var out={};DAYS.forEach(function(d){out[d]=[]});
      PHASES.forEach(function(p){var r=resolve(p.start);DAYS.forEach(function(d){r.workouts[d].forEach(function(e){if(!out[d].some(function(x){return x.name===e.name}))out[d].push(e)})})});
      return out;
    }

    /* warm-up rounds (sessionIndex = which lifting session this is, 1-based) */
    function suryaFor(date,sessionIndex){
      var ph=phaseFor(date);if(!ph) return null;
      var dl=deloadFor(date);
      if(dl&&dl.taper) return clone(SURYA.taper);
      if(dl) return clone(SURYA.deload);
      var r=SURYA.ramp;
      if(r&&ph.n===r.phase){
        var n=Math.max(1,sessionIndex||1),v=r.max;
        for(var i=0;i<r.steps.length;i++) if(n<=r.steps[i][0]){v=r.steps[i][1];break}
        return {rounds:String(v),note:fmt(r.note,{n:n})};
      }
      var w=inWindow(SURYA.windows,date,ph.n);
      if(w) return {rounds:w.rounds,note:w.note};
      return clone(SURYA.dflt);
    }
    function prepNote(date){
      var ph=phaseFor(date),dl=deloadFor(date);if(!ph) return '';
      if(dl&&dl.taper) return PREP.taper;
      if(dl) return PREP.deload;
      if(PREP.byPhase&&PREP.byPhase[ph.n]) return PREP.byPhase[ph.n];
      var w=inWindow(PREP.windows,date,null);
      if(w) return w.text;
      return PREP.dflt;
    }
    function warmupFor(date,day,sessionIndex){
      var ph=phaseFor(date);if(!ph||!WARM[day]) return null;
      var dl=deloadFor(date),sn=suryaFor(date,sessionIndex),items=WARM[day].slice();
      if(dl&&dl.taper) items=items.slice(0,T.taperWarmItems);
      return {rounds:sn.rounds,roundsNote:sn.note,items:items,prep:prepNote(date),cool:COOL[day]||'',coolNote:T.coolNote};
    }

    /* ---- Diet: OPT-IN only. applyDietPhase swaps the profile's goals and default recipes to the phase menu and first
       saves what was there (state.bMenuBackup) so restoreDietMenu can put it back. Eaten/skipped/replaced entries and
       past days are never touched; only unlogged auto-planned entries from today on are rebuilt. */
    var PID=DIET.profileId,DEFAULT_RECIPES=Object.keys(DIET.recipeFor||{});
    function rebuildPlanned(state,today){
      if(Array.isArray(state.diary)){
        state.diary=state.diary.filter(function(e){
          return !(e.profileId===PID&&e.date>=today&&e.status==='planned'&&!e.replaced&&e.mealId&&String(e.id).indexOf(DIET.plannedIdPrefix)===0);
        });
      }
      if(state.planSeeded){Object.keys(state.planSeeded).forEach(function(k){var p=k.split('|');if(p[0]===PID&&p[1]>=today) delete state.planSeeded[k]})}
    }
    function applyDietPhase(state,today){
      var ph=phaseFor(today)||PHASES[0];
      if(!state||!state.recipes||!state.meals) return false;
      var m=MENUS[ph.n];if(!m) return false;
      if(state.bPhaseApplied==null){ // back up only before the FIRST apply, so repeated applies never overwrite the original
        state.bMenuBackup={
          goals:clone((state.profiles&&state.profiles[PID]&&state.profiles[PID].goals)||{}),
          recipes:state.recipes.filter(function(r){return DEFAULT_RECIPES.indexOf(r.id)!==-1}).map(clone),
          dinnerRule:(state.meals.find(function(x){return x.id===DIET.dinnerMealId})||{}).rule||''
        };
      }
      state.profiles=state.profiles||{};state.profiles[PID]=state.profiles[PID]||{name:DIET.profileName};
      state.profiles[PID].goals={calories:ph.cal,protein:ph.protein,carbs:ph.carbs,fat:ph.fat};
      DEFAULT_RECIPES.forEach(function(rid){
        var r=state.recipes.find(function(x){return x.id===rid});if(!r) return;
        r.items=clone(m[DIET.recipeFor[rid]]);
        var t=(DIET.recipeText||{})[rid];if(t){if(t.name)r.name=t.name;if(t.method)r.method=t.method}
      });
      var dinner=state.meals.find(function(x){return x.id===DIET.dinnerMealId});
      if(dinner) dinner.rule=fmt(DIET.dinnerRule,{n:ph.n,cal:ph.cal,protein:ph.protein});
      rebuildPlanned(state,today);
      state.bPhaseApplied=ph.n;
      return true;
    }
    /* Puts back what applyDietPhase replaced. With no backup it falls back to `seed` ({recipes, goals, dinnerRule}).
       Returns 'backup' | 'seed' | false. */
    function restoreDietMenu(state,today,seed){
      if(!state||!state.recipes) return false;
      var src=null,how=false;
      if(state.bMenuBackup&&state.bMenuBackup.recipes&&state.bMenuBackup.recipes.length){src=state.bMenuBackup;how='backup'}
      else if(seed&&seed.recipes){src=seed;how='seed'}
      if(!src) return false;
      src.recipes.forEach(function(br){
        var r=state.recipes.find(function(x){return x.id===br.id});
        if(r){Object.keys(r).forEach(function(k){delete r[k]});Object.assign(r,clone(br))}
      });
      if(src.goals&&Object.keys(src.goals).length){state.profiles=state.profiles||{};state.profiles[PID]=state.profiles[PID]||{name:DIET.profileName};state.profiles[PID].goals=clone(src.goals)}
      var dinner=state.meals.find(function(x){return x.id===DIET.dinnerMealId});if(dinner&&src.dinnerRule!=null) dinner.rule=src.dinnerRule;
      rebuildPlanned(state,today);
      delete state.bPhaseApplied;delete state.bMenuBackup;
      return how;
    }
    function menuTotals(n,nut){ /* optional helper for tests: nut(items)->{cal,p,f,c} */
      var m=MENUS[n];if(!m||!nut) return null;
      var all=[];(DIET.totalKeys||[]).forEach(function(k){all=all.concat(m[k]||[])});
      return nut(all.concat(DIET.totalExtras||[]));
    }

    return {
      effective:EFFECTIVE,end:END,startWeight:D.startWeight,heightCm:D.heightCm,targetLow:D.targetLow,targetHigh:D.targetHigh,targetCentral:D.targetCentral,
      phases:PHASES,deloads:DELOADS,days:DAYS,rules:D.rules,mealSplit:D.mealSplit,menus:MENUS,
      active:active,phaseFor:phaseFor,deloadFor:deloadFor,resolve:resolve,allWorkouts:allWorkouts,
      suryaFor:suryaFor,warmupFor:warmupFor,applyDietPhase:applyDietPhase,restoreDietMenu:restoreDietMenu,menuTotals:menuTotals,addDays:addDays
    };
  }
  window.PlanEngine={build:build,version:1};
})();
