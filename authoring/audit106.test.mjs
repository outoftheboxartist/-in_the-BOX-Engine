import {test} from 'node:test'
import assert from 'node:assert/strict'
import {generatedRings} from '../web/motion-lab/geometry.js'
import {precisionTrace} from '../web/halftone-studio/precision-trace.mjs'
import {readFileSync} from 'node:fs'
test('precisely picked compound region paths are readable by the print and drawing engine',()=>{
 const d='M10 10 L20 10 L20 20 L10 20 Z M 13 13 L 17 13 L17 17 L 13 17 Z'
 const r=generatedRings(d,(x,y)=>({x,y}));assert.equal(r.length,2);assert.equal(r[0].length,4);assert.deepEqual(r[1][0],{x:13,y:13})
 const w=12,h=12,rgba=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i+3]=255;if(x>=2&&x<=9&&y>=2&&y<=9)rgba[i]=255}
 const result=precisionTrace(rgba,w,h,4,4,{tolerance:5,widthMm:12,heightMm:12,smoothing:0,detail:100})
 assert.ok(result.d.startsWith('M'));assert.ok(generatedRings(result.d,(x,y)=>({x,y})).flat().length>=4)
})
test('fabrication checks pending selected region and publishes staged mask before opening the make menu',()=>{
 const studio=readFileSync('web/halftone-studio/import-studio.mjs','utf8'),workbench=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8')
 assert.match(studio,/flow==='fabricate'&&\(selected.size\|\|busy\)/)
 assert.match(studio,/flow==='experience'\|\|flow==='animate'\|\|flow==='fabricate'/)
 assert.match(workbench,/if\(input.targetStage==="fabricate"\)setFlowMake\(true\)/)
})
import {opticalCapacity} from '../web/workbench-live/frame-stack.mjs'
import {fitFrames} from '../web/halftone-studio/math.mjs'
test('Frame Stack uses the same 0.05 mm photo clearance and max count as Create',()=>{
 for(const [pitch,opening] of [[3.6,.7],[4.2,.8],[.6,.05],[6,.25]])assert.equal(opticalCapacity(pitch,opening,true),Math.max(1,fitFrames(pitch,opening,.05)))
 assert.equal(opticalCapacity(3.6,.7,true),4)
 assert.equal(opticalCapacity(3.6,.7),5) // legacy nominal estimate unchanged
})
test('renderer respects the chosen 0.05 mm photo slit without clamping it to 0.08 mm',()=>{
 const s=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8')
 const block=s.slice(s.indexOf('function Xs('),s.indexOf('function vo('))
 const qc=new Function(block+';return qc')()
 assert.equal(qc({zoneId:'photo-zone-a',slitPitchMm:3.6,windowWidth:.05,frameCount:4}),.05)
 assert.equal(qc({zoneId:'old-zone',slitPitchMm:3.6,windowWidth:.05,frameCount:4}),.08)
})
test('Animate preview composites the registered photo and front artwork through the true mask',async()=>{
 const s=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8'),block=s.slice(s.indexOf('async function animateFront106'),s.indexOf('async function PA('))
 const calls=[],canvas={},layout={artRectMm:{}};
 const render=new Function('Q3','r0','hfContour','_q','paintFront','hc','artPixels',block+'return animateFront106')(()=> 'picture',async o=>{calls.push(['mask',o.opaqueSurround]);return {canvas,layout}},()=>false,async()=>calls.push('photo'),async()=>calls.push('front paint'),()=>{},()=>({}))
 assert.equal((await render({svgContent:'photo',printSpec:{},pxPerMm:4})).canvas,canvas)
 assert.deepEqual(calls,[['mask',true],'photo','front paint'])
 assert.ok(s.includes('r0:animateFront106'))
})
