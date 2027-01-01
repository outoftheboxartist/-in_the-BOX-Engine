import test from 'node:test'
import assert from 'node:assert/strict'
import {projectedZone,pickZone,slotCapacity,fitZonePose,assignZonePoses,containsZone} from '../web/workbench-live/viewport-zone.mjs'
import {bounds} from '../web/gif-placement.mjs'
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]
const geo={bboxMm:{x:20,y:40,width:10,height:20},polygonMm:rect(20,40,10,20)}
const row={zoneId:'eye',zoneName:'Eye',frameCount:3,slitPitchMm:2.4,windowWidth:.8,revealDirection:{angle:39},phase:.2}
const view={z:15,uv:(x,y)=>[.5+x/100,.5-y/100]}
test('selected zone maps to camera plane, capacity and exact contour',()=>{
 const target=projectedZone(geo,row,view,100,100)
 assert.equal(target.id,'eye');assert.equal(target.slots,3)
 assert.ok(Math.abs(target.bounds.x-.2)<1e-9)
 assert.ok(Math.abs(target.bounds.y-.4)<1e-9)
 assert.match(target.path,/M0.2 0.4/)
 const p=fitZonePose(target,1000,1000,600,300),[x,y,w,h]=bounds(1000,1000,600,300,p)
 assert.ok(x<=200&&x+w>=300&&Math.abs(y-400)<1e-7&&Math.abs(h-200)<1e-7)
})
test('exact rings let taps reach an isolated island inside a hole',()=>{
 const outer={bboxMm:{x:0,y:0,width:100,height:100},negativeRings:[rect(0,0,100,100),rect(15,35,20,30)]}
 assert.equal(containsZone(outer,25,50),false)
 assert.equal(pickZone([{id:'outer'},{id:'eye'}],{outer,eye:geo},25,50),'eye')
 assert.equal(pickZone([{id:'outer'},{id:'eye'}],{outer,eye:geo},16,36),null)
})
test('saving retains selected cut settings, exact count and clips spill',()=>{
 const next=assignZonePoses({...row,allowSpill:true,freePlacement:true,zOrder:5},{id:'new',width:100,height:200,frames:['a','b','c']},geo.bboxMm)
 for(const field of ['frameCount','windowWidth','slitPitchMm','revealDirection','phase'])assert.deepEqual(next[field],row[field])
 assert.equal(next.sourceId,'new');assert.equal(next.allowSpill,false);assert.equal(next.freePlacement,false);assert.deepEqual(next.selectedFrameIndices,[0,1,2])
 assert.equal(slotCapacity({frameCount:1}),1)
})
