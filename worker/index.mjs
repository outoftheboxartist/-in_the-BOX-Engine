// Account-scoped project storage. The platform injects trusted identity headers.
// One object per device/card; immutable named snapshots use distinct slot IDs.
const ROOT='/api/project-cloud';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers});
const hex=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const keyPattern=/^[a-f0-9]{64}$/;
const MAX=90*1024*1024;
export async function api(request,env){
 const url=new URL(request.url), user=request.headers.get('oai-authenticated-user-id');
 if(!user)return json({error:'Sign in with ChatGPT to use cloud projects.'},401);
 if(url.pathname===ROOT+'/images'||url.pathname.startsWith(ROOT+'/images/'))return imageLibrary(request,env,await hex(user),url.pathname.slice(ROOT.length+7))
 const prefix='projects/v1/'+await hex(user)+'/';
 if(request.method==='GET'&&url.pathname===ROOT+'/session')return json({account:await hex(user)});
 if(request.method==='GET'&&url.pathname===ROOT){
  const items=[];let cursor;
  do{
   const page=await env.BUCKET.list({prefix,include:['customMetadata'],cursor,limit:200});
   for(const object of page.objects){const meta=object.customMetadata||{};items.push({key:object.key.slice(prefix.length),name:meta.name||'Untitled',count:Number(meta.count)||0,auto:meta.auto==='1',savedAt:Number(meta.savedAt)||0,device:meta.device||'',size:object.size,hasThumb:meta.hasThumb==='1'});}
   cursor=page.truncated?page.cursor:undefined;
  }while(cursor);
  return json({items:items.sort((a,b)=>b.savedAt-a.savedAt)});
 }
 const thumbnail=url.pathname.startsWith(ROOT+'/thumb/');
 const slot=url.pathname.slice(ROOT.length+(thumbnail?7:1));
 if(!keyPattern.test(slot))return json({error:'Invalid project key'},400);
 const key=thumbnail?prefix.replace("projects/","thumbs/")+slot:prefix+slot;
 if(request.method==='GET'){
  const obj=await env.BUCKET.get(key);
  if(!obj)return json({error:'Project not found'},404);
  return new Response(obj.body,{headers:{...headers,'Content-Type':thumbnail?(obj.httpMetadata?.contentType||'image/webp'):'application/octet-stream','Content-Length':String(obj.size)}});
 }
 if(request.method!=='PUT')return json({error:'Method not allowed'},405);
 if(request.headers.get('x-itb-account')!==await hex(user))return json({error:'Account changed. Sync again after signing in.'},403);
 if(request.headers.get('origin')!==url.origin||request.headers.get('x-itb-cloud')!=='1')return json({error:'Invalid origin'},403);
 if(thumbnail){const type=request.headers.get("content-type");const n=Number(request.headers.get("content-length"));if(!["image/png","image/webp","image/jpeg"].includes(type)||!Number.isSafeInteger(n)||n<=0||n>90000)return json({error:"Invalid thumbnail"},400);const bytes=await request.arrayBuffer();if(bytes.byteLength!==n)return json({error:"Invalid thumbnail length"},400);await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:type}});return json({ok:true});}
 const length=Number(request.headers.get('content-length'));
 if(!Number.isSafeInteger(length)||length<=0||length>MAX)return json({error:'Project exceeds cloud upload size limit (90 MB compressed). Local copy is retained.'},413);
 let meta;try{meta=JSON.parse(decodeURIComponent(request.headers.get('x-project-meta')||''));}catch{return json({error:'Invalid metadata'},400)}
 if(typeof meta.name!=='string'||meta.name.length>250||!Number.isFinite(meta.savedAt)||!Number.isInteger(meta.count)||typeof meta.device!=='string'||!/^[-a-f0-9]{36}$/.test(meta.device))return json({error:'Invalid metadata'},400);
 const previous=await env.BUCKET.head(key);
 if(previous&&Number(previous.customMetadata?.savedAt)>meta.savedAt)return json({error:'Newer backup already exists'},409);
 // Fixed-length stream allows direct R2 upload without buffering huge artworks.
 const stream=new FixedLengthStream(length);
 const pumping=request.body.pipeTo(stream.writable);
 const object=await env.BUCKET.put(key,stream.readable,{customMetadata:{name:meta.name,count:String(meta.count),savedAt:String(meta.savedAt),device:meta.device,auto:meta.auto?'1':'0',hasThumb:meta.hasThumb?'1':'0'},onlyIf:previous?{etagMatches:previous.etag}:{etagDoesNotMatch:'*'}});
 await pumping;
 if(!object)return json({error:'Concurrent save; retry'},409);
 return json({ok:true});
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path===ROOT||path.startsWith(ROOT+'/')){try{return await api(request,env)}catch{return json({error:'Cloud storage temporarily unavailable'},503)}}
 return env.ASSETS.fetch(request);
}};

async function imageLibrary(request,env,account,path){
 const bucket=env.BUCKET,root='images/v1/'+account+'/',parts=path.split('/').filter(Boolean)
 if(parts.length>3||parts.slice(0,2).some(x=>!/^[a-f0-9]{32}$/.test(x))||parts.length===3&&parts[2]!=='thumb')return json({error:'Invalid path'},400)
 const [folder,id,thumb]=parts,dir=root+'folders/',files=root+'files/'+folder+'/',key=id?(thumb?root+'thumbs/'+folder+'/':files)+id:dir+folder
 if(request.method==='GET'){
  if(id){
   const obj=await bucket.get(key)
   if(!obj)return json({error:'Image unavailable'},404)
   return new Response(obj.body,{headers:{...headers,'Content-Type':obj.httpMetadata.contentType,'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}})
  }
  const prefix=folder?files:dir,items=[];let cursor
  do{
   const page=await bucket.list({prefix,cursor,include:['customMetadata'],limit:500})
   for(const o of page.objects)items.push({id:o.key.slice(prefix.length),name:decodeURIComponent(o.customMetadata.name),time:Number(o.customMetadata.time)})
   cursor=page.truncated?page.cursor:undefined
  }while(cursor)
  return json({items:items.sort((a,b)=>b.time-a.time)})
 }
 if(request.method!=='PUT'||!folder)return json({error:'Invalid method'},405)
 if(request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('x-itb-account')!==account||request.headers.get('x-itb-cloud')!=='1')return json({error:'Sign in again.'},403)
 const name=request.headers.get('x-image-name'),type=request.headers.get('content-type'),len=Number(request.headers.get('content-length'))
 if(!name||name.length>1300)return json({error:'Invalid name'},400)
 try{if(!decodeURIComponent(name).trim())throw Error()}catch{return json({error:'Invalid name'},400)}
 let bytes=new Uint8Array()
 if(id){
  if(!['image/png','image/jpeg','image/webp','image/gif'].includes(type))return json({error:'Unsupported image'},415)
  if(!len||len>(thumb?250000:20*1024*1024))return json({error:'Image too large'},413)
  if(!await bucket.head(dir+folder))return json({error:'Folder unavailable'},404)
  bytes=new Uint8Array(await request.arrayBuffer())
  const sig=Array.from(bytes.slice(0,12),n=>n.toString(16).padStart(2,'0')).join('')
  if(!({'image/png':/^89504e470d0a1a0a/,'image/jpeg':/^ffd8ff/,'image/webp':/^52494646.{8}57454250/,'image/gif':/^47494638(37|39)61/}[type]).test(sig))return json({error:'Invalid image'},400)
 }
 const saved=await bucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{name,time:String(Date.now())},httpMetadata:{contentType:id?type:'text/plain'}})
 return saved?json({ok:true}):json({error:'Already exists'},409)
}
