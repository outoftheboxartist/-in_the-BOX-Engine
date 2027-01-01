// One recoverable working draft per tool and page, stored locally, not in the
// published design. No image data in localStorage and no synchronous encodes
// during drag. IndexedDB transactions commit the source and geometry together.
const DB='itb-create-drafts-v1', STORE='drafts';
let database;
const route=()=>location.pathname.replace(/\/index\.html$/,'/'), key=mode=>route()+':'+mode;
const pointer=()=>DB+':'+route();
function db(){
 if(!database)database=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 }).catch(e=>{database=null;throw e});
 return database;
}
async function transact(mode,access,action){
 const conn=await db();return new Promise((resolve,reject)=>{
  const t=conn.transaction(STORE,access),r=action(t.objectStore(STORE),key(mode));
  t.oncomplete=()=>resolve(r.result);t.onabort=t.onerror=()=>reject(t.error||Error('Draft storage unavailable'));
 });
}
export function lastCreateDraft(){try{return localStorage.getItem(pointer())||null}catch{return null}}
export async function readCreateDraft(mode){try{return await transact(mode,'readonly',(s,k)=>s.get(k))||null}catch{return null}}
export async function deleteCreateDraft(mode){
 await transact(mode,'readwrite',(s,k)=>s.delete(k));
 try{if(lastCreateDraft()===mode)localStorage.removeItem(pointer())}catch{}
}
export async function storeCreateDraft(mode,data){
 await transact(mode,'readwrite',(s,k)=>s.put(data,k));
 try{localStorage.setItem(pointer(),mode)}catch{}
 window.dispatchEvent(new CustomEvent('itb-create-draft-saved',{detail:{mode,data}}))
}
// Source original file bytes are used whenever possible, keeping trace input
// intact. Canvas fallback is lossless (including recrops and built-in samples).
export function imageBlob(image){
 const c=document.createElement('canvas');c.width=image.naturalWidth||image.width;c.height=image.naturalHeight||image.height;
 c.getContext('2d').drawImage(image,0,0);
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image could not be saved')),'image/png'));
}
export async function sourceBlob(url,image){try{const r=await fetch(url);if(r.ok)return await r.blob()}catch{}return imageBlob(image)}
export function draftWriter(mode,snapshot,status){
 let timer=0,revision=0,saved=0,writing=false,active=true,failed=false,queued=false;
 const pending=()=>active&&revision!==saved;
 async function flush(){
  clearTimeout(timer);timer=0;if(!pending())return;
  if(writing){queued=true;return}
  const rev=revision,raw=snapshot();if(!raw)return;const {source,...payload}=raw,record={...structuredClone(payload),source};
  writing=true;status('Saving draft…');
  try{record.source=await record.source;if(!record.source)throw Error('Source unavailable');
   if(active){await storeCreateDraft(mode,{...record,time:Date.now()});saved=rev;failed=false;status('Draft saved')}
  }catch{failed=true;status('Draft not saved · keep this page open')}
  finally{writing=false;if(active&&(queued||revision!==rev)){queued=false;void flush()}}
 }
 function change(){if(!active)return;revision++;clearTimeout(timer);timer=setTimeout(flush,180)}
 const leave=e=>{if(pending()||failed){void flush();e.preventDefault();e.returnValue=''}};
 const hide=()=>{if(document.visibilityState==='hidden')void flush()};
 window.addEventListener('beforeunload',leave);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hide);
 function stop(){active=false;clearTimeout(timer);window.removeEventListener('beforeunload',leave);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide)}
 // Wait for an in-flight commit before removing the recovery record.
 async function clear(){clearTimeout(timer);timer=0;const prior=active;active=false;while(writing)await new Promise(r=>setTimeout(r,20));try{await deleteCreateDraft(mode);saved=revision;failed=false;queued=false}finally{active=prior}}
 async function finish(){while(writing)await new Promise(r=>setTimeout(r,20));await flush();while(writing)await new Promise(r=>setTimeout(r,20));stop()}
 return {change,flush,stop,finish,clear,pending}
}
