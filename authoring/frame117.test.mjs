import test from 'node:test'
import assert from 'node:assert/strict'
import {editPose} from '../web/halftone-studio/frame-strip.mjs'
import {isolate} from '../web/halftone-studio/recover.mjs'
test('One pose can be drawn on without editing its repeated siblings or shared original',()=>{
 const row={frameCount:3,selectedFrameIndices:[0,1,0]},src={id:'shared',frames:['a','b']}
 const edit=editPose(row,src,2,'ink','copy')
 assert.deepEqual(edit.row.selectedFrameIndices,[0,1,2])
 assert.deepEqual(edit.source.frames,['a','b','ink'])
 assert.deepEqual(src.frames,['a','b']);assert.deepEqual(row.selectedFrameIndices,[0,1,0])
 assert.equal(edit.row.sourceId,'copy')
})
test('Editing sampled frame leaves unsampled source images intact',()=>{
 const edit=editPose({frameCount:2,selectedFrameIndices:[1,3]},{frames:['a','b','c','d']},1,'ink','copy')
 assert.deepEqual(edit.source.frames,['a','b','c','ink'])
})
test('Recover only one side of a barrier and retain holes for existing zones',()=>{
 const d=isolate('M0 0L100 0L100 100L0 100Z',['M40 0L60 0L60 100L40 100Z','M10 10L20 10L20 20L10 20Z'],p=>p.includes('M0 0'))
 assert.equal(d.match(/M/g).length,2)
 assert.ok(!d.includes('100 100'))
})
