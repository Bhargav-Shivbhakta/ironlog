// Minimal stand-in for the Firebase compat SDK: signed in as a test user, empty database.
// Every read (R) and write (W) path is recorded in window.__fsLog.
(function(){if(window.firebase&&window.firebase.__stub)return;
window.__fsLog=window.__fsLog||[];const L=(op,path)=>{try{window.__fsLog.push(op+' '+path)}catch(e){}};
const snap=(id)=>({id:id||'x',exists:false,data:()=>undefined,get:()=>undefined,docs:[],empty:true,size:0,forEach(){},docChanges:()=>[]});
// Opt-in stateful mode (tests set window.__fsData = {'users/u1/apps/hub/data/plan': {json:'...'}} before the page loads):
// documents are then read from and written to that object; collections list the documents directly under them.
// window.__fsOffline = true makes server reads fail (a cache read still answers). Without __fsData the database is empty, as before.
const ST=()=>window.__fsData,OFF=()=>!!window.__fsOffline;
const isDoc=(path)=>path.split('/').length%2===0;
const docSnap=(path,exists,d)=>({id:path.split('/').pop(),exists,data:()=>exists?JSON.parse(JSON.stringify(d)):undefined,get:(k)=>exists?d[k]:undefined,docs:[],empty:!exists,size:0,forEach(){},docChanges:()=>[],metadata:{fromCache:false}});
function colSnap(path){const n=path.split('/').length,docs=Object.keys(ST()).filter(k=>k.indexOf(path+'/')===0&&k.split('/').length===n+1).map(k=>docSnap(k,true,ST()[k]));return{docs,empty:!docs.length,size:docs.length,forEach:(f)=>docs.forEach(f),docChanges:()=>[],metadata:{fromCache:false}}}
function read(path,o){L('R',path);if(!ST())return snap(path.split('/').pop());
 if(OFF()&&o&&o.source==='server')return null;
 return isDoc(path)?docSnap(path,Object.prototype.hasOwnProperty.call(ST(),path),ST()[path]):colSnap(path)}
function write(path,d,o){L('W',path);if(ST()&&isDoc(path)){const cur=ST()[path];ST()[path]=(o&&o.merge&&cur)?Object.assign({},cur,d):JSON.parse(JSON.stringify(d))}}
function ref(path){const r={path,id:(path.split('/').pop()),collection:(n)=>ref(path+'/'+n),doc:(n)=>ref(path+'/'+(n||'auto')),where:()=>r,orderBy:()=>r,limit:()=>r,startAfter:()=>r,get:(o)=>{const v=read(path,o),dl=window.__fsDelay&&/\/data\/(plan|personal)$/.test(path)&&!(o&&o.source==='cache')?(window.__fsDelay[path.split('/').pop()]||0):0;return new Promise((res,rej)=>setTimeout(()=>v?res(v):rej(new Error('client is offline')),dl||0))},set:(d,o)=>{write(path,d,o);return Promise.resolve()},update:(d)=>{write(path,d,{merge:true});return Promise.resolve()},delete:()=>{L('W',path);if(ST())delete ST()[path];return Promise.resolve()},add:(d)=>{write(path+'/a'+Math.random().toString(36).slice(2,8),d);return Promise.resolve(ref(path+'/a'))},onSnapshot:(a,b)=>{L('R',path);const cb=typeof a==='function'?a:(b||a.next);setTimeout(()=>{try{cb&&cb(read(path)||snap(r.id))}catch(e){console.error(e)}},10);return ()=>{}}};return r}
const user={uid:'u1',email:'t@t',displayName:'Test',getIdToken:()=>Promise.resolve('t')};
const fs=()=>({collection:(n)=>ref(n),doc:(p)=>ref(p),batch:()=>({set(d,v,o){write(d.path,v,o)},update(d){L('W',d&&d.path)},delete(d){L('W',d&&d.path)},commit:()=>Promise.resolve()}),enablePersistence:()=>Promise.resolve(),settings(){},runTransaction:(f)=>{if(OFF())return Promise.reject(new Error('client is offline'));return Promise.resolve(f({get:(d)=>d.get(),set(d,v,o){write(d.path,v,o)},update(d,v){write(d.path,v,{merge:true})}}))}});
fs.FieldValue={serverTimestamp:()=>new Date(),delete:()=>null,arrayUnion:(...a)=>a,increment:(n)=>n};fs.FieldPath={documentId:()=>'__id__'};fs.Timestamp={now:()=>({toDate:()=>new Date()}),fromDate:d=>({toDate:()=>d})};
const auth=()=>({currentUser:user,onAuthStateChanged:(cb)=>{setTimeout(()=>cb(user),5);return ()=>{}},signInWithPopup:()=>Promise.resolve({user}),signInWithRedirect:()=>Promise.resolve(),getRedirectResult:()=>Promise.resolve({user:null}),setPersistence:()=>Promise.resolve(),signOut:()=>Promise.resolve()});
auth.GoogleAuthProvider=function(){this.setCustomParameters=()=>{};this.addScope=()=>{}};auth.Auth={Persistence:{LOCAL:'local'}};
window.firebase={__stub:1,initializeApp:()=>({}),apps:[1],app:()=>({}),auth,firestore:fs};})();
