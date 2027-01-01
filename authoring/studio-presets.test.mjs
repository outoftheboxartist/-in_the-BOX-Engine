import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studios,defaultStudio,studioPreset,paintUnderground} from '../web/workbench-live/studio-presets.mjs';
import {isVideoSoundtrack} from '../web/workbench-live/viewer-timeline.mjs';
const read=p=>readFileSync(new URL('../web/'+p,import.meta.url),'utf8');
test('Underground is the default and Gallery remains selectable',()=>{
 assert.equal(defaultStudio,'underground');
 assert.equal(studioPreset('gallery'),null);
 assert.equal(studioPreset('unknown'),null);
 assert.equal(studioPreset('underground').lights.length,4);
 assert.deepEqual(studios.map(p=>p.id),['gallery','underground']);
});
test('The dark brick preset draws its wall as a single baked texture',()=>{
 let rectangles=0,colors=0;
 const gradient={addColorStop(){colors++}};
 const ctx={canvas:{width:1024,height:768},fillRect(){rectangles++},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,save(){},restore(){},translate(){},scale(){}};
 paintUnderground(ctx);
 assert.ok(rectangles>1000);
 assert.ok(colors>100);
 assert.equal(ctx.globalCompositeOperation,'source-over');
});
test('Gallery Wall routes straight to the workbench and sources fit their own zones',()=>{
 const h=read('gallery-wall.html'), j=JSON.parse(read('gallery-wall-project.json'));
 assert.match(h,/enthebox-portable-demo|inthebox-portable-demo/);
 assert.match(h,/content="gallery-wall"/);
 assert.doesNotMatch(h,/class="stage"/);
 assert.equal(j.zones.length,3);
 assert.ok(Object.values(j.settings).every(s=>!s.lockToCommonAnchor));
 assert.ok(j.walkaroundStudio.marks.every(m=>m.fovDeg===56));
});
test('Video audio accepts larger local MP4s without treating normal audio as video',()=>{
 assert.equal(isVideoSoundtrack({name:'clip.mp4',type:'video/mp4',size:6_100_000}),true);
 assert.equal(isVideoSoundtrack({name:'clip.MOV',type:'',size:49_000_000}),true);
 assert.equal(isVideoSoundtrack({name:'clip.mp4',type:'audio/mp4'}),false);
 assert.equal(isVideoSoundtrack({name:'track.mp3',type:'audio/mpeg'}),false);
 assert.match(read('workbench-live/viewer-timeline.mjs'),/URL.createObjectURL\(file\)/);
});
