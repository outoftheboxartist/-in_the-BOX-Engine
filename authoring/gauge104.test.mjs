import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gaugePreview} from '../web/halftone-studio/physical-gauge.mjs'
test('calibrated gauge rotates the slit normal and direction arrow without scaling pitch or opening',()=>{
 const base={angle:90,pitch:4,opening:.5,frames:4},a=gaugePreview(base,200,.3)
 assert.equal(a.angle,90);assert.equal(a.reveal,0);assert.equal(a.pitchPx,16);assert.equal(a.openingPx,2);assert.match(a.gradient,/90deg/)
 const b=gaugePreview({...base,angle:225},200,.3)
 assert.equal(b.reveal,135);assert.equal(b.pitchPx,16);assert.equal(b.openingPx,2);assert.match(b.gradient,/225deg/)
 const c=gaugePreview({...base,angle:0,pitch:2.5,opening:.2,frames:6},200,.3)
 assert.equal(c.reveal,270);assert.equal(c.pitchPx,10);assert.equal(c.openingPx,.8);assert.equal(c.frames,6);assert.equal(c.caution,'below')
})
