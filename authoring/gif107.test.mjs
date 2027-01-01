import test from 'node:test'
import assert from 'node:assert/strict'
import {zonePoseCount,trimForZone,applyZoneGif} from '../web/workbench-live/zone-gif.mjs'
import {readFileSync} from 'node:fs'
test('zone trim follows duration and uses exactly four poses from selected clip',()=>{
 const a=trimForZone([10,10,10,80,100,20,30],2,5,4)
 assert.deepEqual(a.indices,[2,3,4,5])
 assert.deepEqual(a.poseIndices,[0,1,2,3])
 assert.equal(a.durationMs,210)
 assert.equal(a.delaysMs.reduce((a,b)=>a+b,0),210)
})
test('short or variable-duration GIFs repeat source poses without changing optical slots',()=>{
 const a=trimForZone([20,100,10],1,2,4)
 assert.equal(a.poseIndices.length,4)
 const row={zoneId:'photo-zone-1',frameCount:4,windowWidth:.7,slitPitchMm:3.6,revealDirection:{angle:43}}
 const next=applyZoneGif(row,{id:'sample',frames:a.indices.map(String),zonePoseIndices:a.poseIndices},4)
 assert.equal(next.frameCount,4);assert.deepEqual(next.selectedFrameIndices,a.poseIndices)
 assert.equal(next.windowWidth,.7);assert.equal(next.slitPitchMm,3.6);assert.deepEqual(next.revealDirection,row.revealDirection)
 assert.equal(zonePoseCount({...row,isStatic:true}),1)
})
test('Animate More and Add menu call the shared motion picker, trim locks to selected zone',()=>{
 const desk=readFileSync(new URL('../web/workbench-live/animate-desk.mjs',import.meta.url),'utf8')
 const main=readFileSync(new URL('../web/workbench-live/index-trace-registered-v1.js',import.meta.url),'utf8')
 assert.match(desk,/panel==='More'.*btn\('Add GIF',p.upload/)
 assert.match(desk,/panel==='Add'.*btn\('Add GIF',p.upload/)
 assert.match(main,/upload:\(\)=>\{zr.current=L;lockedGif107.current=true;openMotionLibrary\(Wi.current\)\}/)
 assert.match(main,/lockedSlots:dn.locked/)
})
