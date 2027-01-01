import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cropTransform,cropRegion,cropRegions,mapCropPoint} from '../web/halftone-studio/recrop.mjs'
import {ringsFromPath,zoneOverlap} from '../web/halftone-studio/directional.mjs'
test('recrop uses exact zoom/pan and physical sheet dimensions independently of resolution',()=>{
 const t=cropTransform({zoom:2,panX:-100,panY:50},500,1000,100,200)
 assert.deepEqual(t,{scale:2,tx:-70,ty:-90,width:100,height:200})
 assert.deepEqual(mapCropPoint([35,45],t),[0,0])
 assert.deepEqual(mapCropPoint([85,145],t),[100,200])
 const second=cropTransform({zoom:2,panX:0,panY:0},500,1000,100,200)
 assert.deepEqual(mapCropPoint(mapCropPoint([60,95],t),second),[50,100])
})
test('crop clips nested regions; outside zones disappear, optical settings retained',()=>{
 const t=cropTransform({zoom:2,panX:0,panY:0},400,400,100,100)
 const ring={id:'ring',d:'M 10 10 L 90 10 L 90 90 L 10 90 Z M 35 35 L 65 35 L 65 65 L 35 65 Z',angle:31,pitch:3.6,frames:4,opening:.7,partition:1}
 const core={id:'core',d:'M 35 35 L 65 35 L 65 65 L 35 65 Z',angle:123,pitch:2.2,frames:2,opening:.8}
 const outside={id:'out',d:'M 1 1 L 5 1 L 5 5 L 1 5 Z',angle:0,pitch:2.2,frames:2,opening:.8}
 assert.equal(cropRegion(outside,t),null)
 const [a,b]=cropRegions([ring,core,outside],t)
 assert.equal(a.id,'ring');assert.equal(a.pitch,3.6);assert.equal(b.frames,2);assert.equal(b.angle,123)
 assert.equal(ringsFromPath(a.d).length,2)
 for(const p of ringsFromPath(a.d).flat())assert(p.every(v=>v>=0&&v<=100))
 assert(!zoneOverlap(a.d,b.d))
})
