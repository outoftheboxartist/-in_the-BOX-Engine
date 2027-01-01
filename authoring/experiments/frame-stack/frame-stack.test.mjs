import test from 'node:test'
import assert from 'node:assert/strict'
import {configured,opticalCapacity} from '../../../dist/workbench-live/frame-stack.mjs'
test('opening and pitch determine an integer fit; capacity is separate from assigned frames',()=>{
 const z={frameCount:3,windowWidth:1.09}
 assert.equal(configured(z),3)
 assert.equal(opticalCapacity(3.8,1.09),3)
 assert.equal(opticalCapacity(6.2,1.09),5)
 assert.equal(configured(z),3)
 assert.equal(opticalCapacity(3,.5),6)
})
test('capacity obeys renderer limits and static zones have one pose',()=>{
 assert.equal(opticalCapacity(200,0.1),32)
 assert.equal(opticalCapacity(6,0),1)
 assert.equal(configured({isStatic:true,frameCount:8}),1)
})
