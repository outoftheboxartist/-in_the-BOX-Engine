import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeProject,layout} from '../web/workbench-live/witness-project.mjs'
const p={x:.495,y:.483,r:.154,title:'The Witness'}
test('FX regions cover a disk and share their curved boundaries',()=>{
 for(let r of [.06,.154,.4]){
 let area=0
 for(let [,,pts] of layout(p.x,p.y,r)){
 let a=pts.map(pt=>pt.split(' ').map(Number))
 a.forEach(([x,y],i)=>{let [u,v]=a[(i+1)%a.length]; area+=(x*v-y*u)/2})
 }
 assert.ok(Math.abs(area/Math.PI/(190.5*r)**2-1)<.001)
 }
})
test('FX maps all four poses at three independent angles with opaque web between openings',()=>{
 const data=makeProject(p,'data:image/png;base64,AA',['a','b','c','d'])
 const z=Object.values(data.settings)
 assert.deepEqual(z.map(q=>q.revealDirection.angle),[0,90,135])
 for(const a of z){
 assert.ok(a.windowWidth*a.frameCount<a.slitPitchMm)
 assert.equal(data.frameSources[a.sourceId].frames.length,a.frameCount)
 assert.ok(data.svgContent.includes('data-zone-id="'+a.zoneId+'"'))
 }
})
