import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeField,vectorSVG} from '../web/halftone-studio/math.mjs'
import {contours,exportPlate,traceInk,paintPlate} from '../web/halftone-studio/cut.mjs'
import {makeHalftoneProject} from '../web/halftone-studio/project.mjs'
const o={width:56,height:74,pitch:3.8,min:.3,angle:90,contrast:1,gamma:1,guard:.1}
const tone=(x,y)=>.5+.42*Math.sin(y*.6+x*.2)
function area(d){
 let total=0
 for(const ring of d.split('Z').filter(Boolean)){
 const points=ring.slice(1).split('L').map(q=>q.split(' ').map(Number));assert(points.length>=3)
 for(const [i,[x,y]] of points.entries()){
 assert(x>=0&&x<=o.width&&y>=0&&y<=o.height)
 const [a,b]=points[(i+1)%points.length];total+=(x*b-y*a)/2
 }}
 return total
}
for(const angle of [0,27,90,136])test('One contour layer, inverse complement, save and export '+angle,async()=>{
 const options={...o,angle},field=makeField(options,tone)
 let sum=0
 for(const mode of ['normal','inverse']){
 const ink=contours(field,options,mode)
 sum+=area(ink)
 const p=makeHalftoneProject({options,ink,zones:field.zones,front:'data:image/png;base64,AA=='})
 const layout={totalWidthMm:o.width,totalHeightMm:o.height,artRectMm:{x:0,y:0,width:o.width,height:o.height},printSpec:p.printSpec}
 const {svg}=await exportPlate(JSON.parse(JSON.stringify(p)).svgContent,layout)
 assert.equal(svg,vectorSVG(field,options,mode,'in'))
 assert.equal(svg.split('<path ').length,2)
 assert(!/clipPath|image|rect|stroke|NaN|undefined/.test(svg))
 assert(ink.split('L').length>300)
 }
 assert(Math.abs(sum-o.width*o.height)<.02)
})
test('Legacy image trace retains holes and disconnected islands',()=>{
 const rgba=Uint8Array.from([0,0,0,255,0,255,0,0,0].flatMap(v=>[v,v,v,255]))
 assert.equal(area(traceInk(rgba,3,3,3,3)),7)
})
