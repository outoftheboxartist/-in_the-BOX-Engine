import test from 'node:test'
import assert from 'node:assert/strict'
import {rasterTone,latestOnly} from '../web/halftone-studio/halftone-preview.mjs'
import {makeField} from '../web/halftone-studio/math.mjs'
import {makeHalftoneProject} from '../web/halftone-studio/project.mjs'
import {readFileSync} from 'node:fs'
test('worker raster tone samples same luminance and clamps edges',()=>{
 const options={width:20,height:10};const rgba=new Uint8ClampedArray([0,0,0,255,255,255,255,255]);let tone=rasterTone(rgba,2,1,options)
 assert.equal(tone(-1,4),0);assert(Math.abs(tone(20,10)-1)<1e-12)
 const ids=latestOnly(),p=ids.begin(),q=ids.begin();assert(!ids.current(p));assert(ids.current(q));ids.cancel();assert(!ids.current(q))
})
test('deleting halftone animation region preserves shared cut artwork and stable remaining zone ids',()=>{
 const opts={width:60,height:50,pitch:3.2,min:.2,angle:90,contrast:1,gamma:1,guard:.1}
 const zone=(id,x)=>({id:'halftone-region-'+id,d:'M '+x+' 0L '+(x+15)+' 0L '+(x+15)+' 15L '+x+' 15Z',frames:3,count:40,polarity:'normal',gap80:.5,bar80:2.7,cx:x+7,cy:7})
 const args={options:opts,zones:[zone(1,0),zone(2,20),zone(3,40)],front:'data:image/png;base64,AA==',ink:'M 0 0L 0 1L 1 1Z',halftoneSettings:{}}
 const a=makeHalftoneProject(args);assert(a.zones.length>1)
 const id=a.svgContent.match(/data-hf-region-id="([^"]+)"/)[1]
 const b=makeHalftoneProject({...args,halftoneSettings:{excludedRegions:[id]}})
 assert.equal(b.zones.length,a.zones.length-1);assert.deepEqual(b.zones.map(z=>z.id),a.zones.slice(1).map(z=>z.id));assert(b.svgContent.includes('data-hf-ink="60|50|'));assert(!b.svgContent.includes('data-hf-region-id="'+id+'"'))
})
test('halftone uses shared workspace and cancellable worker with permanent region deletion options',()=>{
 const h=readFileSync('web/halftone-studio/studio.mjs','utf8'),d=readFileSync('web/workbench-live/animate-desk.mjs','utf8'),e=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8')
 assert.match(h,/itb-import-workspace itb-hf-workspace/);assert.match(h,/new Worker/);assert.match(h,/worker\.terminate/);assert.match(h,/originalPreview/);assert.match(d,/Delete region.*p.deleteZone/);assert.match(e,/onDeleteZone:removeRegion108/)
})
