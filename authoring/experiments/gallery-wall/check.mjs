import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const get = path=>readFileSync(new URL('../../../dist/'+path,import.meta.url));
const j=JSON.parse(get('gallery-wall-project.json'));
assert.deepEqual([j.printSpec.widthMm,j.printSpec.heightMm],[762,1371.6]);
assert.deepEqual(Object.values(j.settings).map(z=>z.frameCount),[5,7,5]);
assert.deepEqual(Object.values(j.settings).map(z=>z.revealDirection.angle),[0,12,-24]);
assert.equal(j.zones.length,3);
for(const s of Object.values(j.settings)){
 assert.equal(j.frameSources[s.sourceId].frames.length,s.frameCount);
 assert.ok(s.windowWidth<s.slitPitchMm/s.frameCount);
 assert.equal(new Set(s.selectedFrameIndices).size,s.frameCount);
}
const h=get('gallery-wall.html').toString();
assert.ok(h.includes('content="gallery-wall"') && h.includes('workbench-live') && !h.includes('class="stage"'));
assert.ok(get('gallery-wall-edit.html').toString().includes('content="gallery-wall"'));
const js=get('workbench-live/index-trace-registered-v1.js').toString();
assert.ok(js.includes('Zn=[{id:"gallery-wall"'));
assert.ok(js.includes('"the-waterline","gallery-wall"].includes(Kt)'));
for(const k of ['center','left','right','dark','thumb']){
 const url=new URL(`../../../dist/gallery-wall/${k}.webp`,import.meta.url);
 assert.ok(statSync(url).size<420_000,k+' view exceeded image budget');
 assert.equal(get(`gallery-wall/${k}.webp`).subarray(8,12).toString(),'WEBP');
}
console.log('Gallery Wall: starter geometry, frame fit, pin, entrypoints and WebP assets verified.');
