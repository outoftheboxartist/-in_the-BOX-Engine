import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {autoColorRegions} from '../web/trace-registration/trace-registration.js'

test('auto trace is repeatable for identical pixels and parameters',()=>{
 const w=48,h=32,px=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=(x+y*w)*4;px[k]=x<24?225:36;px[k+1]=y<16?100:240;px[k+2]=(x+y)%8;px[k+3]=255
 }
 const opts={colors:4,detail:90,minArea:4,ignoreBackground:false}
 assert.deepEqual(autoColorRegions(px,w,h,opts),autoColorRegions(px.slice(),w,h,opts))
})
test('both working Create drafts retain source and local settings independently',()=>{
 const source=readFileSync('web/halftone-studio/create-draft.mjs','utf8'),photo=readFileSync('web/halftone-studio/import-studio.mjs','utf8'),half=readFileSync('web/halftone-studio/studio.mjs','utf8')
 assert.match(source,/indexedDB.open/);assert.match(source,/beforeunload/);assert.match(source,/visibilitychange/)
 assert.match(photo,/draftWriter\('photo'/);assert.match(photo,/items,selected:\[\.\.\.selected\],staged:\[\.\.\.staged\]/);assert.match(photo,/prepare\(null,true\);items=v.items/);assert.match(photo,/sameSource:true,photoSession:sessionId/)
 assert.match(half,/draftWriter\('halftone'/);assert.match(half,/restoreOverrides/);assert.match(half,/draft.photoSession===photoSession/)
})
