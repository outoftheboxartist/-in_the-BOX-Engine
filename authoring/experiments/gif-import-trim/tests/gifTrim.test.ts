import {test} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_GIF_FRAME_COUNT,sampleGifClip} from "../src/utils/gifTrim";
test("12 frames by default, with both endpoints included and time preserved",()=>{
  const delays=Array.from({length:60},()=>50);
  const clip=sampleGifClip(delays,10,35,DEFAULT_GIF_FRAME_COUNT);
  assert.equal(clip.indices.length,12);
  assert.equal(clip.indices[0],10);
  assert.equal(clip.indices.at(-1),35);
  assert.equal(new Set(clip.indices).size,12);
  assert.equal(clip.delaysMs.reduce((a,b)=>a+b),1300);
});
test("short ranges never duplicate poses and variable delays survive",()=>{
  assert.deepEqual(sampleGifClip([20,70,180,40],1,2,12),{indices:[1,2],delaysMs:[70,180],durationMs:250});
  assert.deepEqual(sampleGifClip([20,70,180,40],1,3,1),{indices:[1],delaysMs:[290],durationMs:290});
});
