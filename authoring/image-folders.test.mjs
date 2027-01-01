import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/index.mjs';
globalThis.FixedLengthStream=class extends TransformStream{constructor(){super()}};
const base='https://engine.example/api/project-cloud',slot='a'.repeat(64);
class Bucket{
 data=new Map();
 async head(k){return this.data.get(k)||null}
 async get(k){const item=this.data.get(k);return item?{...item,body:new Blob([item.bytes]).stream()}:null}
 async put(k,stream,{customMetadata,httpMetadata,onlyIf}){
  const bytes=await new Response(stream).arrayBuffer(),old=this.data.get(k);
  if(onlyIf.etagMatches&&old?.etag!==onlyIf.etagMatches||onlyIf.etagDoesNotMatch==='*'&&old)return null;
  const value={key:k,bytes,size:bytes.byteLength,customMetadata,httpMetadata,etag:crypto.randomUUID()};this.data.set(k,value);return value;
 }
 async list({prefix}){return {objects:[...this.data.values()].filter(x=>x.key.startsWith(prefix)),truncated:false}}
}
const h=user=>({'oai-authenticated-user-id':user});
const get=(user,path='')=>new Request(base+path,{headers:h(user)});
test('private image folders support preview and original without changing projects',async()=>{
 const env={BUCKET:new Bucket()},identity=await (await api(get('owner','/session'),env)).json()
 const folder='/images/'+'a'.repeat(32),path=folder+'/'+'b'.repeat(32)
 const put=(p,bytes,user='owner')=>api(new Request(base+p,{method:'PUT',headers:{...h(user),origin:'https://engine.example','x-itb-cloud':'1','x-itb-account':identity.account,'x-image-name':'Example','content-type':'image/jpeg','content-length':String(bytes.length)},body:bytes}),env)
 const image=new Uint8Array([255,216,255,1,2,3])
 assert.equal((await put(folder,'')).status,200)
 assert.equal((await put(path,image,'other')).status,403)
 assert.equal((await put(path,new Uint8Array([1]))).status,400)
 assert.equal((await put(path+'/thumb',image)).status,200)
 assert.equal((await put(path,image)).status,200)
 assert.equal((await put(path,image)).status,409)
 for(const p of ['/images',folder])assert.equal((await (await api(get('owner',p),env)).json()).items.length,1)
 assert.equal((await (await api(get('owner'),env)).json()).items.length,0)
 assert.equal((await api(get('other',path),env)).status,404)
 assert.equal((await api(new Request(base+path),env)).status,401)
 assert.deepEqual(new Uint8Array(await (await api(get('owner',path),env)).arrayBuffer()),image)
})
