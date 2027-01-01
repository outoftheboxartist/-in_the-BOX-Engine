import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gaugeLifetime} from '../web/halftone-studio/physical-gauge.mjs'
function fake(){
 let now=0,id=0;const jobs=new Map(),states=[]
 const h=gaugeLifetime(v=>states.push([now,v]),{schedule:(fn,d)=>{jobs.set(++id,{fn,at:now+d});return id},cancel:i=>jobs.delete(i)})
 function advance(ms){const end=now+ms;while(true){const next=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;jobs.delete(next[0]);now=next[1].at;next[1].fn()}now=end}
 return {h,states,advance}
}
test('sample stays visible while manipulating a slider, disappears exactly 500ms after release',()=>{
 const {h,states,advance}=fake();assert.deepEqual(states,[])
 h.begin(1);advance(800);h.pulse();advance(1000);assert.deepEqual(states,[[0,true]])
 h.end(1);advance(499);assert.deepEqual(states,[[0,true]]);advance(1);assert.deepEqual(states,[[0,true],[2300,false]])
})
test('keyboard and number adjustments restart the half-second delay; selecting a new zone clears it',()=>{
 const {h,states,advance}=fake();h.pulse();advance(300);h.pulse();advance(499)
 assert.deepEqual(states,[[0,true]]);advance(1);assert.deepEqual(states,[[0,true],[800,false]])
 h.begin(2);h.reset();advance(1000);assert.deepEqual(states.slice(-2),[[800,true],[800,false]])
})
