// Minimal stand-in for the Firebase compat SDK: signed in as a test user, empty database.
// Every read (R) and write (W) path is recorded in window.__fsLog.
(function(){if(window.firebase&&window.firebase.__stub)return;
window.__fsLog=window.__fsLog||[];const L=(op,path)=>{try{window.__fsLog.push(op+' '+path)}catch(e){}};
const snap=(id)=>({id:id||'x',exists:false,data:()=>undefined,get:()=>undefined,docs:[],empty:true,size:0,forEach(){},docChanges:()=>[]});
function ref(path){const r={path,id:(path.split('/').pop()),collection:(n)=>ref(path+'/'+n),doc:(n)=>ref(path+'/'+(n||'auto')),where:()=>r,orderBy:()=>r,limit:()=>r,startAfter:()=>r,get:()=>{L('R',path);return Promise.resolve(snap(r.id))},set:()=>{L('W',path);return Promise.resolve()},update:()=>{L('W',path);return Promise.resolve()},delete:()=>{L('W',path);return Promise.resolve()},add:()=>{L('W',path);return Promise.resolve(ref(path+'/a'))},onSnapshot:(a,b)=>{L('R',path);const cb=typeof a==='function'?a:(b||a.next);setTimeout(()=>{try{cb&&cb(snap(r.id))}catch(e){console.error(e)}},10);return ()=>{}}};return r}
const user={uid:'u1',email:'t@t',displayName:'Test',getIdToken:()=>Promise.resolve('t')};
const fs=()=>({collection:(n)=>ref(n),doc:(p)=>ref(p),batch:()=>({set(d){L('W',d&&d.path)},update(d){L('W',d&&d.path)},delete(d){L('W',d&&d.path)},commit:()=>Promise.resolve()}),enablePersistence:()=>Promise.resolve(),settings(){},runTransaction:(f)=>f({get:(d)=>d.get(),set(d){L('W',d&&d.path)},update(d){L('W',d&&d.path)}})});
fs.FieldValue={serverTimestamp:()=>new Date(),delete:()=>null,arrayUnion:(...a)=>a,increment:(n)=>n};fs.FieldPath={documentId:()=>'__id__'};fs.Timestamp={now:()=>({toDate:()=>new Date()}),fromDate:d=>({toDate:()=>d})};
const auth=()=>({currentUser:user,onAuthStateChanged:(cb)=>{setTimeout(()=>cb(user),5);return ()=>{}},signInWithPopup:()=>Promise.resolve({user}),signInWithRedirect:()=>Promise.resolve(),getRedirectResult:()=>Promise.resolve({user:null}),setPersistence:()=>Promise.resolve(),signOut:()=>Promise.resolve()});
auth.GoogleAuthProvider=function(){this.setCustomParameters=()=>{};this.addScope=()=>{}};auth.Auth={Persistence:{LOCAL:'local'}};
window.firebase={__stub:1,initializeApp:()=>({}),apps:[1],app:()=>({}),auth,firestore:fs};})();
