import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeField} from '../web/halftone-studio/math.mjs'
import {imageBox} from '../web/halftone-studio/regions.mjs'
import {makeHalftoneProject} from '../web/halftone-studio/project.mjs'
const o={width:80,height:100,pitch:3.8,min:.18,guard:.1,angle:90,contrast:1,gamma:1}
test('Fit and Fill preserve proportions and pan to both edges',()=>{
 const box=(fill,panX)=>imageBox(80,100,200,200,{fill,zoom:100,panX,panY:0})
 assert.equal(box(false,0).y,10)
 assert.equal(box(true,0).y,0)
 assert.equal(box(true,-100).x,-20)
 assert.equal(box(true,100).x,0)
})
test('Uniform fields map once, inversion swaps signs',()=>{
 const a=makeField(o,()=>.1),b=makeField({...o,outputMode:'inverse'},()=>.1)
 assert.equal(a.zones.length,1)
 assert.equal(a.zones[0].signedFrames,-b.zones[0].signedFrames)
})
test('Closed and nested paths survive project conversion across directions',()=>{
 for(const angle of [0,35,90,123]){
 const options={...o,angle}
 const {zones}=makeField(options,(x,y)=>Math.hypot(x-40,y-50)<18?.9:.1)
 assert(zones.some(z=>z.d.includes('ZM')))
 const p=makeHalftoneProject({options,zones,front:'data:image/png;base64,AA=='})
 assert.equal(p.zones.length,zones.filter(z=>z.frames>=2).length)
 assert(p.zones.length>=2&&p.zones.every(z=>z.tagName==='path'))
 assert(!/NaN|undefined/.test(p.svgContent))
 }
})
