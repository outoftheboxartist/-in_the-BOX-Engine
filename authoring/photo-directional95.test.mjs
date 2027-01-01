import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeField,fitFrames} from '../web/halftone-studio/math.mjs'
import {directionalContours,adjustedZones,variantCache,zoneOverlap} from '../web/halftone-studio/directional.mjs'
import {makeHalftoneProject} from '../web/halftone-studio/project.mjs'
import {outlineD,makePhotoMaskProject} from '../web/halftone-studio/photo-mask.mjs'
const rgba='data:image/webp;base64,AA=='
function area(d){return d.split('Z').filter(Boolean).reduce((sum,ring)=>{const pts=ring.replace(/^M/,'').split('L').map(p=>p.trim().split(/\s+/).map(Number));return sum+pts.reduce((v,[x,y],i)=>{const [a,b]=pts[(i+1)%pts.length];return v+(x*b-y*a)/2},0)},0)}
test('reorientation preserves complementary whole-sheet geometry and per-zone directions',()=>{
 const o={width:60,height:48,pitch:3.4,min:.25,angle:90,contrast:1,gamma:1,guard:.1,outputMode:'normal'}
 const tone=(x,y)=>x<30?.2:.74,base=makeField(o,tone),variant=variantCache(o,tone)
 const region=base.zones.find(z=>z.frames>=2),overrides=new Map([[region.id,25]])
 const ink=directionalContours(base,o,'normal',overrides,variant),neg=directionalContours(base,o,'inverse',overrides,variant)
 assert(Math.abs(area(ink)+area(neg)-o.width*o.height)<.2)
 const zones=adjustedZones(base,o,overrides,variant)
 const project=makeHalftoneProject({options:o,ink,zones,front:'data:image/png;base64,AA=='})
 assert(Object.values(project.settings).some(z=>z.revealDirection.angle===295))
 assert(Object.values(project.settings).every(z=>z.windowWidth>0))
})
test('photo zones remain ordinary editable engine settings, opaque source and optional registered rear',()=>{
 const o={width:80,height:50},regions=[{d:outlineD([[[4,4],[35,4],[35,45],[4,45]]]),angle:90,pitch:3.6,frames:4,opening:.7},{d:outlineD([[[40,4],[75,4],[75,45],[40,45]]]),angle:0,pitch:5,frames:5,opening:.8}]
 assert(!zoneOverlap(regions[0].d,regions[1].d));assert(zoneOverlap(regions[0].d,regions[0].d))
 const p=makePhotoMaskProject({options:o,front:rgba,photoRegions:regions,copyColor:true,gap:15,distance:600})
 assert(p.svgContent.includes('data-inthebox-photo-mask="true"'))
 assert(p.svgContent.includes('data-editor-rear-art="true"'));assert(p.svgContent.includes('data-inthebox-mask-art="true"'))
 assert.equal(p.settings['photo-zone-1'].revealDirection.angle,0);assert.equal(p.settings['photo-zone-2'].revealDirection.angle,270)
 assert(p.printSpec.registerRearArtwork);assert.equal(p.settings['photo-zone-2'].frameCount,5)
 assert(!makePhotoMaskProject({options:o,front:rgba,photoRegions:regions,copyColor:false}).svgContent.includes('data-editor-rear-art'))
 assert.throws(()=>makePhotoMaskProject({options:o,front:rgba,photoRegions:[{...regions[0],opening:3}]}))
})
