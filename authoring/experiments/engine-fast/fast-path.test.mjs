import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import test from 'node:test'
import {gzipSync,brotliCompressSync,constants} from 'node:zlib'
import {retainGeometry,paintOncePerFrame} from '../../../dist/workbench-live/fast-path.mjs'
const root=new URL('../../../',import.meta.url)
const entry='dist/workbench-live/index-trace-registered-v1.js'
const base=()=>execFileSync('git',['show','9ecb408fd0b94f31155e3ce27b25b08bfa742fb7:'+entry],{cwd:root,maxBuffer:20e6})
test('repeated geometry matches the uncached result; SVG or placement edits replace it',()=>{
 let runs=0
 const make=(svg,p)=>{runs++;return {svg,x:p.offsetXMm,y:p.offsetYMm,s:p.scaleSvgToMm}}
 const geometry=retainGeometry(make), A={scaleSvgToMm:1,offsetXMm:2,offsetYMm:3}
 const before=geometry('svg-a',A)
 for(let i=0;i<100;i++)assert.equal(geometry('svg-a',{...A,irrelevantGap:i}),before)
 assert.equal(runs,1)
 const B={...A,offsetYMm:4}
 assert.equal(geometry('svg-a',B).y,4)
 assert.equal(geometry('svg-a',A),before)
 assert.equal(geometry('svg-b',A).svg,'svg-b')
 assert.notEqual(geometry('svg-a',B),before)
 assert.equal(runs,4)
})
test('gesture updates batch to display rate and are canceled on close',()=>{
 let observed=[],frame,seq=0,pose=0
 const flush=paintOncePerFrame(()=>observed.push(pose),fn=>{frame=fn;return ++seq},()=>{frame=null})
 for(let i=0;i<100;i++){pose=i;flush()}
 assert.equal(seq,1);frame();assert.deepEqual(observed,[99])
 pose=101;flush();flush.clear();assert.equal(frame,null)
 flush();frame();assert.deepEqual(observed,[99,101])
})
test('split demos preserve every original source byte and remain importable',async()=>{
 const old=base().toString()
 const newEntry=readFileSync(new URL(entry,root))
 for(const [name,varName] of Object.entries({'current-of-three':'n9','hard-edge-wingbeat':'f9','matte-black':'M9','silver-duet':'Q9'})){
  const {default:project}=await import('../../../dist/workbench-live/demo-data/'+name+'.mjs')
  const start=old.indexOf(varName+"=JSON.parse('")
  const literal=old.slice(start+varName.length+13,old.indexOf("'),",start))
  const sources=new Function('return JSON.parse(\''+literal+'\')')()
  assert.deepEqual(project.frameSources,sources)
  assert.equal(newEntry.includes(Buffer.from(literal)),false)
 }
 const {default:wave}=await import('../../../dist/workbench-live/demo-data/waveform-calibration.mjs')
 assert.equal(wave.gridPose3D.gapMm,8)
 assert.ok(wave.viewerPaths.length)
})
test('first entry is smaller in raw and compressed transfer; retain useful budget',()=>{
 const before=base(),after=readFileSync(new URL(entry,root))
 const sizes=(b)=>[b.length,gzipSync(b,{level:6}).length,brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}).length]
 const a=sizes(before),b=sizes(after)
 console.log(JSON.stringify({initialEngineBefore:a,initialEngineAfter:b,fields:['raw','gzip','brotli']}))
 assert.ok(b.every((size,i)=>size<a[i]*.4))
})
