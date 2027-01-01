import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/index.mjs';
globalThis.FixedLengthStream=class extends TransformStream{constructor(){super()}};
const base='https://engine.example/api/project-cloud',slot='a'.repeat(64);
class Bucket{
 data=new Map();
 async head(k){return this.data.get(k)||null}
 async get(k){const item=this.data.get(k);return item?{...item,body:new Blob([item.bytes]).stream()}:null}
 async put(k,stream,{customMetadata,onlyIf}){
  const bytes=await new Response(stream).arrayBuffer(),old=this.data.get(k);
  if(onlyIf.etagMatches&&old?.etag!==onlyIf.etagMatches||onlyIf.etagDoesNotMatch==='*'&&old)return null;
  const value={key:k,bytes,size:bytes.byteLength,customMetadata,etag:crypto.randomUUID()};this.data.set(k,value);return value;
 }
 async list({prefix}){return {objects:[...this.data.values()].filter(x=>x.key.startsWith(prefix)),truncated:false}}
}
const h=user=>({'oai-authenticated-user-id':user});
const get=(user,path='')=>new Request(base+path,{headers:h(user)});
test('two browser sessions under one account can save and reopen exact bytes; other accounts cannot see the project',async()=>{
 const env={BUCKET:new Bucket()},identity=await (await api(get('owner','/session'),env)).json();
 const content=new Uint8Array([31,139,8,0,1,2,3,4]);
 const put=(at,user='owner',origin='https://engine.example')=>new Request(base+'/'+slot,{method:'PUT',headers:{...h(user),origin,'x-itb-cloud':'1','x-itb-account':identity.account,'content-length':String(content.length),'x-project-meta':encodeURIComponent(JSON.stringify({device:'a'.repeat(36),name:'The Witness',count:4,savedAt:at,auto:false}))},body:content});
 assert.equal((await api(new Request(base),env)).status,401);
 assert.equal((await api(put(10),env)).status,200);
 assert.equal((await api(put(9),env)).status,409);
 assert.equal((await api(put(11,'stranger'),env)).status,403);
 assert.equal((await api(put(11,'owner','https://evil.example'),env)).status,403);
 assert.equal((await (await api(get('owner'),env)).json()).items[0].name,'The Witness');
 assert.deepEqual(new Uint8Array(await (await api(get('owner','/'+slot),env)).arrayBuffer()),content);
 assert.deepEqual((await (await api(get('stranger'),env)).json()).items,[]);
 assert.equal((await api(get('stranger','/'+slot),env)).status,404);
});
