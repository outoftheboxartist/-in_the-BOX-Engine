import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {normalizedSlots,sampleSlots,plateQuad} from '../../../dist/workbench-live/drawing-workspace.mjs'
const read=p=>readFileSync(new URL('../../../dist/workbench-live/'+p,import.meta.url),'utf8')
const source=read('index-trace-registered-v1.js'),desk=read('animate-desk.mjs')
test('normalizes placed poses without rewriting nonselected images, samples imported sequences to calibrated slot count',()=>{
 assert.deepEqual(normalizedSlots(['a','b'],4),['a','b','a','b'])
 assert.deepEqual(normalizedSlots([],3),['','',''])
 assert.deepEqual(sampleSlots(['a','b','c','d','e','f'],3),['a','c','e'])
 assert.deepEqual(sampleSlots(['a','b'],4),['a','a','b','b'])
})
test('miniature uses artwork-relative positions and frame rotation',()=>{
 const p={centerXMm:50,centerYMm:25,widthMm:20,heightMm:10,rotationDeg:0}
 assert.deepEqual(plateQuad(p,100,50),[[.4,.4],[.6,.4],[.6,.6],[.4,.6]])
 assert.deepEqual(plateQuad({...p,rotationDeg:90},100,50),[[.55,.3],[.55,.7],[.45,.7],[.45,.3]])
})
test('both edit paths use the same embedded editor and Animate keeps the frame strip',()=>{
 assert.ok(source.includes('data-frame-editor'));assert.ok(source.includes('ref:mini90'))
 assert.ok(source.includes('w&&j[w.id]&&step80==="animate"?A.jsx(SurfaceEditor92'))
 assert.ok(source.includes('Mt&&A.jsx(SurfaceEditor92'))
 assert.ok(source.includes('pr.destination(u,v,plane)'))
 assert.ok(desk.includes("btn('Edit This Frame',()=>p.editFrame(id,frame)"))
 assert.ok(desk.includes("['Frame','Sliced','Preview'].map"))
 assert.ok(!desk.includes("'Open Frame Stack'"))
})
