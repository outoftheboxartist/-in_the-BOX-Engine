import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {reversePose,turnDuration,spreadDuration,stackChoreography} from '../../../dist/workbench-live/stack-turn.mjs'
const root=new URL('../../../dist/workbench-live/',import.meta.url)
const read=name=>readFileSync(new URL(name,root),'utf8')
const entry=read('index-trace-registered-v1.js'),stack=read('frame-stack.mjs'),css=read('workspace-skin.css')
test('rear starts on the opposite side of the current camera and handles head-on',()=>{
 assert.deepEqual(reversePose({x:0,y:0,z:1}),{yaw:160,pitch:19})
 assert.deepEqual(reversePose({x:1,y:0,z:1}),{yaw:135,pitch:-0})
 assert.deepEqual(reversePose({x:-1,y:0,z:1}),{yaw:225,pitch:-0})
 assert.deepEqual(reversePose({x:0,y:0,z:0}),{yaw:159,pitch:32})
})
test('Experience has one viewport, with the same WebGL component and an inert hidden face',()=>{
 assert.match(entry,/"experience-turn89".*className:"experience-front89",inert:.*children:A.jsx\(rQ,/)
 assert.match(entry,/className:"experience-rear89",ref:experienceStack89,inert:/)
 assert.doesNotMatch(entry,/className:"stack-host88",ref:stackHost88/)
 assert.match(entry,/camera\.position\.clone\(\)/)
 assert.match(stack,/viewport\.clientWidth.*viewport\.clientHeight/)
 assert.match(css,new RegExp('opacity '+turnDuration+'ms'))
 assert.match(css,/prefers-reduced-motion:reduce/)
 assert.doesNotMatch(css,/filter:\s*invert/)
})
function harness(reduced=false){
 const output=[],scheduled=new Map()
 const h=stackChoreography({
  rear:v=>output.push('rear:'+v),spread:v=>output.push('spread:'+v),closed:()=>output.push('closed'),
  reduced:()=>reduced,after:(f,ms)=>{const key=Symbol();scheduled.set(key,{f,ms});return key},cancel:k=>scheduled.delete(k)
 })
 function step(ms){
  assert.equal(scheduled.size,1)
  const [[key,value]]=scheduled
  assert.equal(value.ms,ms);scheduled.delete(key);value.f()
 }
 return {h,step,output,scheduled}
}
test('flip before spreading; collapse before return',()=>{
 const {h,step,output}=harness()
 h.ready();assert.deepEqual(output,['rear:true'])
 step(turnDuration);assert.deepEqual(output,['rear:true','spread:true'])
 h.close();assert.deepEqual(output,['rear:true','spread:true','spread:false'])
 step(spreadDuration);assert.deepEqual(output,['rear:true','spread:true','spread:false','rear:false'])
 step(turnDuration);assert.equal(output.at(-1),'closed')
})
test('rapid input cancels pending phases rather than opening a stale view',()=>{
 const {h,step,output}=harness()
 h.ready();h.close()
 assert.deepEqual(output,['rear:true','rear:false'])
 h.open();step(turnDuration);h.close();h.open()
 assert.deepEqual(output,['rear:true','rear:false','rear:true','spread:true','spread:false','spread:true'])
})
test('reduced motion changes views without scheduling transitions',()=>{
 const {h,output,scheduled}=harness(true)
 h.ready();h.close()
 assert.deepEqual(output,['rear:true','spread:true','spread:false','rear:false','closed'])
 assert.equal(scheduled.size,0)
})
test('only 3D Walkaround renders the cyan Stack toggle after Camera',()=>{
 assert.match(entry,/className:'d78-camera'[^\n]+children:camera\}\),stack/)
 assert.match(entry,/stackToggle89:ze==="walkaround-3d"&&Q\?A.jsxs/)
 assert.equal(entry.split('"data-stack-trigger":true').length,2)
 const stackCss=read('frame-stack.css')
 assert.doesNotMatch(stackCss,/color-scheme:light|filter:\s*invert/)
})
