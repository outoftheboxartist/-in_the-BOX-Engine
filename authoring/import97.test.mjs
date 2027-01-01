import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anchoredZoom,toWorld,constrain} from '../web/halftone-studio/linked-zoom.mjs'
import {screenSignature,loadRuler,gaugeMetrics,RULER_KEY,PROFILE_KEY} from '../web/halftone-studio/physical-gauge.mjs'
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} versus ${b}`)
test('pinch midpoint retains the same document location as it moves and magnifies',()=>{
 const start={zoom:2,panX:-35,panY:24},p={x:160,y:270},q={x:202,y:310}
 const next=anchoredZoom(start,p,q,2.5,700,875),a=toWorld(start,p,700,875),b=toWorld(next,q,700,875)
 near(a.x,b.x);near(a.y,b.y);assert.equal(next.zoom,5)
})
test('fit prevents empty edges and the two panes can use matching world coordinates',()=>{
 assert.deepEqual(constrain({zoom:1,panX:100,panY:-100},500,600),{zoom:1,panX:0,panY:0})
 const start={zoom:3,panX:23,panY:-75}
 const pixel1={x:50/200*700,y:80/250*875},pixel2={x:75/300*700,y:120/375*875}
 assert.deepEqual(toWorld(start,pixel1,700,875),toWorld(start,pixel2,700,875))
 assert.equal(constrain({zoom:100,panX:99999,panY:0},700,875).zoom,16)
})
test('physical gauge reuses legacy ruler but requires confirmation on changed display scaling',()=>{
 const map=new Map([[RULER_KEY,'210']]),storage={getItem:k=>map.get(k)}
 const sig=screenSignature({screen:{width:390,height:844},devicePixelRatio:3,visualViewport:{scale:1}})
 assert.deepEqual(loadRuler(storage,sig),{pixels:210,verified:false,status:'recheck'})
 map.set(PROFILE_KEY,JSON.stringify({signature:sig,pixels:210}))
 assert.equal(loadRuler(storage,sig).verified,true)
 assert.equal(loadRuler(storage,screenSignature({screen:{width:390,height:844},devicePixelRatio:3,visualViewport:{scale:2}})).verified,false)
})
test('slit opening and pitch track calibrated CSS pixels; smaller slits warn rather than clamp',()=>{
 const a=gaugeMetrics(4,.25,200,.3);near(a.pitchPx,16);near(a.openingPx,1);assert.equal(a.caution,'below')
 assert.equal(gaugeMetrics(4,.31,200,.3).caution,'near');assert.equal(gaugeMetrics(4,.8,200,.3).caution,'clear')
})
