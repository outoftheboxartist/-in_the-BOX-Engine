import assert from 'node:assert/strict'
import {makeField} from '../../../dist/halftone-studio/math.mjs'
import {move,detach,sample} from '../../../dist/halftone-studio/motion.mjs'
for(const angle of [90,37,0]){
 const o={angle,width:203.2,height:254,min:.18,pitch:2.4,gamma:2.8,contrast:1,guard:.1}
 const tone=(x,y)=>.5+.5*Math.sin(x*.04+y*.02)
 const a=makeField(o,tone),b=makeField({...o,outputMode:'inverse'},tone)
 a.zones.forEach((z,i)=>{
 const v=b.zones[i]
 assert.equal(z.signedFrames,-v.signedFrames)
 assert.equal(z.gap80,v.bar80)
 assert.equal(z.bar80,v.gap80)
 assert.equal(z.opening,v.opening)
 })
}
const rows={a:{sourceId:'gif',frameCount:5,selectedFrameIndices:sample(0,8,5)},b:{frameCount:3}}
const result=move(rows,'a','b')
assert.deepEqual(result.b.selectedFrameIndices,[0,4,8])
assert.equal(result.a.isStatic,true)
assert.equal(detach(result.b).frameCount,3)
assert.equal(detach(result.b).sourceId,null)
console.log('144 polarity checks and motion transfer passed')
