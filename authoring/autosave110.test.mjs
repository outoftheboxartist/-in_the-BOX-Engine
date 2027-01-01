import test from 'node:test'
import assert from 'node:assert/strict'
import {AUTO_ID,autoCard,newestBackup,pinFirst,backupQueue,backupInterval} from '../web/workbench-live/auto-backup.mjs'
import {readFileSync} from 'node:fs'
test('one reserved card precedes named work and cannot collide with a normal project name',()=>{
 const a=autoCard({projectName:'Cat',svgContent:'<svg/>',zones:[1,2]},null,2);
 const named={id:'Auto Save',name:'Auto Save'};
 assert.equal(a.id,AUTO_ID);assert.equal(a.sourceName,'Cat');assert.equal(a.count,2)
 assert.deepEqual(pinFirst([a,named,{id:'gallery-wall'}],a).map(x=>x.id),[AUTO_ID,'Auto Save','gallery-wall'])
})
test('draft-only backup retains actual image bytes, selection and direction',()=>{
 const data={name:'Cat',source:new Blob(['image']),staged:[['x',{angle:35,frames:4}]],selected:['y']};
 const a=autoCard(null,{mode:'photo',data},3)
 assert.equal(a.data,null);assert.equal(a.count,1);assert.equal(a.createDraft.data.source.size,5);assert.equal(a.createDraft.data.staged[0][1].angle,35)
})
test('older writes cannot replace newer snapshots',()=>{
 const a=autoCard({projectName:'a',svgContent:'<svg/>'},null,1),b=autoCard({projectName:'b',svgContent:'<svg/>'},null,2);
 assert.equal(newestBackup(b,a),b);assert.equal(newestBackup(a,b),b);
})
test('queued writes coalesce, serialize, and keep a failed snapshot for retry',async()=>{
 const calls=[];let fail=true;const q=backupQueue({persist:async c=>{calls.push(c.savedAt);if(fail)throw Error('quota');return c},delay:100000})
 q.enqueue({savedAt:1});q.enqueue({savedAt:2});assert.equal(await q.flush(),false);assert(q.pending());fail=false;
 q.enqueue({savedAt:3});assert.equal(await q.flush(),true);assert(!q.pending());assert.deepEqual(calls,[2,3])
})
test('continuous input does not postpone a checkpoint beyond one minute',()=>{
 let clock=0,lastDelay;
 const q=backupQueue({persist:async c=>c,delay:300,now:()=>clock,setTimer:(cb,ms)=>{lastDelay=ms;return 1},clearTimer:()=>{}});
 q.enqueue({savedAt:1});clock=backupInterval-20;q.enqueue({savedAt:2});assert.equal(lastDelay,20)
})
test('published integration has pinned recovery, close warnings and draft bridge',()=>{
 const b=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8'),d=readFileSync('web/halftone-studio/create-draft.mjs','utf8'),s=readFileSync('web/workbench-live/studio80.mjs','utf8');
 assert.match(b,/Zn=\[\{\.\.\.savedAuto110/);assert.match(b,/u.filter\(N=>N.id!==AUTO_ID\)/);assert.match(b,/newestBackup\(read.result,card\)/);assert.match(d,/itb-create-draft-saved/);assert.match(s,/beforeunload/);
})
