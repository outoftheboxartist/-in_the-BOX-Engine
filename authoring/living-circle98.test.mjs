import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {zoneOverlap} from '../web/halftone-studio/directional.mjs'
const p=JSON.parse(fs.readFileSync(new URL('../web/living-circle-project.json',import.meta.url)))
test('The Living Circle is an editable calibrated photo-mask project with one circle within physical portrait box',()=>{
 assert.equal(p.projectName,'The Living Circle')
 assert.equal(p.printSpec.widthMm,190.5)
 assert.equal(p.printSpec.heightMm,241.3)
 assert.equal(p.printSpec.plateGapMm,47.625)
 assert(p.printSpec.registerRearArtwork)
 assert(p.svgContent.includes('data-inthebox-mask-art="true"'))
 assert.equal(p.zones.length,18)
 const counts=new Set(),angles=new Set(),pitches=new Set()
 for(const z of Object.values(p.settings)){
   counts.add(z.frameCount);angles.add(z.revealDirection.angle);pitches.add(z.slitPitchMm)
   const f=p.frameSources[z.sourceId];assert(f);assert.equal(f.frames.length,z.frameCount);assert.equal(new Set(f.frames).size,z.frameCount)
   assert(z.windowWidth>0&&z.windowWidth<z.slitPitchMm/z.frameCount)
 }
 for(const n of [2,3,4,5,6])assert(counts.has(n))
 assert(angles.size>=12);assert(pitches.size>=5)
})
test('compound nested zones are disjoint, with actual apertures and no overlapping cut regions',()=>{
 const paths=[...p.svgContent.matchAll(/id="([^"]+)" data-zone-id="[^"]+"[^>]+ d="([^"]+)"/g)]
 assert.equal(paths.length,p.zones.length)
 for(let i=0;i<paths.length;i++)for(let j=i+1;j<paths.length;j++)assert(!zoneOverlap(paths[i][2],paths[j][2]),paths[i][1]+' overlaps '+paths[j][1])
})
