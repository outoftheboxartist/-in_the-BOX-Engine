// Metadata-only gallery; project bodies are retrieved or migrated one at a time.
import {localKeys,localRead,localCatalog,rememberCard,sessionCard,localWrite} from './local-projects.mjs';
const base='/api/project-cloud',autoId='@inthebox:autosave:v1',enabledKey='itb-cloud-account-v1';
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let device=get('itb-cloud-device-v1');if(!device){device=crypto.randomUUID();set('itb-cloud-device-v1',device)}
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
let account=null,pending=new Set(),running=false,timer=null,changed=()=>{},report=()=>{};
async function call(path='',options={}){
 const r=await fetch(base+path,{credentials:'same-origin',cache:'no-store',...options});
 if(r.status===401){account=null;throw Error('Sign in to access cloud projects')}
 if(!r.ok){let message;try{message=(await r.json()).error}catch{}throw Error(message||'Cloud unavailable ('+r.status+')')}
 return r;
}
export async function cloudSession(){try{account=(await (await call('/session')).json()).account;if(!get(enabledKey))set(enabledKey,account);return account}catch{account=null;return null}}
export function cloudEnabled(){return !!account&&get(enabledKey)===account}
export function cloudHooks(onChanged,onReport){changed=onChanged;report=onReport}
export async function cloudList(){
 if(!await cloudSession())return [];
 const {items}=await (await call()).json();
 return items.map(x=>({...x,id:'cloud:'+x.key,name:x.name+(x.auto?' · Recovery':''),thumbnail:x.hasThumb?base+'/thumb/'+x.key:''}));
}
export async function cloudOpen(card){
 const response=await call('/'+card.key);
 return decodeCard(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json());
}
// Stream large strings in chunks instead of constructing a second full JSON body.
async function* jsonParts(value){
 if(value instanceof Blob){yield* jsonParts(await encodeCard(value));return}
 if(typeof value==='string'){yield '"';for(let i=0;i<value.length;i+=32768)yield JSON.stringify(value.slice(i,i+32768)).slice(1,-1);yield '"';return}
 if(Array.isArray(value)){yield '[';for(let i=0;i<value.length;i++){if(i)yield ',';yield* jsonParts(value[i]??null)}yield ']';return}
 if(value&&typeof value==='object'){yield '{';let comma=false;for(const k of Object.keys(value)){if(value[k]===undefined)continue;if(comma)yield ',';comma=true;yield JSON.stringify(k)+':';yield* jsonParts(value[k])}yield '}';return}
 yield JSON.stringify(value)??'null';
}
async function compressed(card){
 const iterator=jsonParts(card);
 const input=new ReadableStream({async pull(c){try{const {done,value}=await iterator.next();if(done)c.close();else c.enqueue(value)}catch(e){c.error(e)}}});
 return new Response(input.pipeThrough(new TextEncoderStream()).pipeThrough(new CompressionStream('gzip'))).blob();
}
const stampOf=card=>String(card.savedAt||card.data?.updatedAt||'legacy');
const stampKey=id=>'itb-upload-v2:'+account+':'+id;
async function upload(card){
 if(!cloudEnabled()||!card?.id||(!card.data&&!card.createDraft))return false;
 const expected=account,stamp=stampOf(card),mark=stampKey(card.id);
 if(get(mark)?.startsWith(stamp+'|'))return false;
 const key=await hash(device+'\0'+card.id+(card.id===autoId?'':'\0'+stamp));
 const blob=await compressed(card);
 if(account!==expected)throw Error('Account changed');
 const meta={device,name:String(card.sourceName||card.name||'Untitled').slice(0,250),count:Math.max(0,Math.trunc(card.count||0)),savedAt:card.savedAt||Date.parse(card.data?.updatedAt)||Date.now(),auto:card.id===autoId,hasThumb:false};
 const headers={'x-itb-cloud':'1','x-itb-account':expected};
 if(typeof card.thumbnail==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(card.thumbnail)&&card.thumbnail.length<120000){
  try{const thumb=await (await fetch(card.thumbnail)).blob();await call('/thumb/'+key,{method:'PUT',headers:{...headers,'Content-Type':thumb.type},body:thumb});meta.hasThumb=true}catch{}
 }
 await call('/'+key,{method:'PUT',headers:{...headers,'x-project-meta':encodeURIComponent(JSON.stringify(meta)),'Content-Type':'application/octet-stream'},body:blob});
 set(mark,stamp+'|'+key);return true;
}
export function cloudQueue(card){
 if(!card?.id)return;rememberCard(card);pending.add(card.id);
 clearTimeout(timer);timer=setTimeout(()=>void flushCloud(),card.id===autoId?8000:250);
}
export async function flushCloud(){
 if(running||!pending.size)return;
 if(!cloudEnabled()&&!await cloudSession())return;
 if(!cloudEnabled())return;
 running=true;report('Saving to cloud…');
 try{for(const id of [...pending]){pending.delete(id);const card=await localRead(id);try{if(card)await upload(card)}catch(e){pending.add(id);throw e}}report('Cloud saved');changed()}
 catch(e){report('Local copy safe · '+e.message)}finally{running=false}
}
export async function migrateLocal({canContinue=()=>true,onProgress=report}={}){
 if(running||!cloudEnabled())return;
 running=true;let complete=0,failed=0;
 try{
  const cards=await localCatalog();
  for(const summary of cards){
   const id=summary.id;
   if(!summary.legacy&&get(stampKey(id))?.startsWith(String(summary.savedAt||"legacy")+"|"))continue;
   if(!canContinue()||!cloudEnabled())break;
   try{const card=await localRead(id);if(card&&await upload(card)){complete++;changed()}}catch{failed++}
   await new Promise(r=>setTimeout(r,80));
  }
  if(canContinue()){
   try{
    if(!get('itb-reference-checked-v2')){
     const legacy=JSON.parse(get('inthebox-reference-projects-v1')||'[]');
     if(Array.isArray(legacy))for(const entry of legacy){
      if(!canContinue())break;
      if(!entry?.name||!entry.data)continue;
      const id=String(entry.name);let existing=await localRead(id);
      if(!existing){existing={id,name:id,data:entry.data,count:entry.data.zones?.length||0,savedAt:Date.parse(entry.data.updatedAt)||1,thumbnail:''};await localWrite(existing)}
      await upload(existing);
     }
     if(canContinue())set('itb-reference-checked-v2','1');
    }
   }catch{failed++}
   try{const card=sessionCard();if(card&&await upload(card)){complete++;changed()}}catch{failed++}
   onProgress(failed?'Some projects remain local · retry automatically':complete?'Cloud projects saved automatically':'Cloud projects ready');
  }
 }finally{running=false}
}
export async function enableCloud(){
 if(!await cloudSession()){location.assign('/signin-with-chatgpt?return_to=%2F');return false}
 if(!cloudEnabled()){if(!confirm('Move this browser’s local projects into this signed-in account? Local copies remain unchanged.'))return false;set(enabledKey,account)}
 location.assign('/');return true;
}
export function cloudKeyForLocal(card){if(!cloudEnabled())return null;const stamp=String(card.savedAt||"legacy"),mark=get(stampKey(card.id));return mark?.startsWith(stamp+"|")?mark.slice(stamp.length+1):null}
export function cloudStatus(){return cloudEnabled()?'Cloud projects ready':account?'Choose cloud account':'Sign in for cloud'}
addEventListener('online',()=>void flushCloud());setInterval(()=>void flushCloud(),60000);
// IndexedDB stores Blob/File objects in Create drafts; plain JSON would lose them.
export async function encodeCard(value){
 if(value instanceof Blob){
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(value)});
  return {__itbCloudBlobV1:data,type:value.type,name:value instanceof File?value.name:null,lastModified:value instanceof File?value.lastModified:null};
 }
 if(Array.isArray(value))return Promise.all(value.map(encodeCard));
 if(value&&typeof value==='object'){
  const output=Object.create(null);
  for(const [key,item] of Object.entries(value))output[key]=await encodeCard(item);
  return output;
 }
 return value;
}
export function decodeCard(value){
 if(value&&typeof value==='object'&&typeof value.__itbCloudBlobV1==='string'){
  const data=value.__itbCloudBlobV1,bytes=Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),c=>c.charCodeAt(0));
  return value.name?new File([bytes],value.name,{type:value.type,lastModified:value.lastModified}):new Blob([bytes],{type:value.type});
 }
 if(Array.isArray(value))return value.map(decodeCard);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,decodeCard(item)]));
 return value;
}
