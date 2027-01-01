import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stageZones,asPhotoRegions} from '../web/halftone-studio/staged-zones.mjs'
const zone=(id,x,angle,frames=3)=>({id,d:`M ${x} 0 L ${x+10} 0 L ${x+10} 10 L ${x} 10 Z`,angle,pitch:4.2,opening:.7,frames})
test('staging two independent zones retains each direction and count without mutating first draft',()=>{
 const a=zone('a',0,31,4),b=zone('b',12,110,2)
 const step1=stageZones(new Map(),[a]);a.angle=80
 const step2=stageZones(step1,[b])
 assert.equal(step1.size,1);assert.equal(step2.size,2)
 assert.deepEqual(asPhotoRegions(step2).map(z=>[z.angle,z.frames]),[[31,4],[110,2]])
 const update=stageZones(step2,[{...step2.get('a'),angle:240}])
 assert.equal(update.size,2);assert.equal(update.get('a').angle,240);assert.equal(step2.get('a').angle,31)
})
test('overlap and impossible slit capacity are refused before final acceptance',()=>{
 const old=stageZones(new Map(),[zone('a',0,1)])
 assert.throws(()=>stageZones(old,[zone('b',3,2)]),/overlap/)
 assert.throws(()=>stageZones(old,[{...zone('b',20,3),opening:2,frames:5}]),/wide/)
 assert.equal(old.size,1)
})
