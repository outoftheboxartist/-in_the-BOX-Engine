import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LOOP_MS,remainingLoop} from '../web/workbench-live/project-loading.mjs';

test('project loads display the complete 5.46-second brand animation, but slow loads never incur a second wait',()=>{
 assert.ok(LOOP_MS>=5460);
 assert.equal(remainingLoop(100,100),LOOP_MS);
 assert.equal(remainingLoop(100,4100),LOOP_MS-4000);
 assert.equal(remainingLoop(100,6100),0);
});

test('both loading screens use the same optimized animated icon, and both imports and new documents hold it until completion',async()=>{
 const read=name=>readFile(new URL('../web/'+name,import.meta.url),'utf8');
 const [gallery,editor,js,loader]=await Promise.all(['index.html','editor.html','workbench-live/index-trace-registered-v1.js','workbench-live/project-loading.mjs'].map(read));
 for(const page of [gallery,editor])assert.match(page,/<img class="loading-mark" src="\/loading-mark.webp"/);
 assert.match(js,/await startLoading\(N.name,"Importing project",true\)/);
 assert.match(js,/await startLoading\("Preparing your canvas…","Creating project",true\)/);
 assert.match(js,/await startLoading\(N.name,"Importing artwork",true\)/);
 assert.match(loader,/remainingLoop\(token.started\)/);
 const animation=await readFile(new URL('../web/loading-mark.webp',import.meta.url));
 assert.equal(animation.toString('ascii',8,12),'WEBP');
 assert.ok(animation.includes(Buffer.from('ANIM')));assert.ok(animation.length<350000);
});
