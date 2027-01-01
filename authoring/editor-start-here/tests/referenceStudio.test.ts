import assert from "node:assert/strict";
import {test} from "node:test";
import {sampleReferenceAnimation} from "../src/components/ReferenceStudio";

test("GIF reference sampling retains first and final frames and total timing",()=>{
  const frames=Array.from({length:40},(_,i)=>`frame-${i}`);
  const delays=frames.map((_,i)=>i+20);
  const sample=sampleReferenceAnimation(frames,delays,24);
  assert.equal(sample.frames.length,24);
  assert.equal(sample.sourceFrameCount,40);
  assert.equal(sample.frames[0],frames[0]);
  assert.equal(sample.frames.at(-1),frames.at(-1));
  assert.equal(sample.delaysMs.reduce((a,b)=>a+b,0),delays.reduce((a,b)=>a+b,0));
});
test("GIF reference uses a default delay for missing frames",()=>{
  assert.deepEqual(sampleReferenceAnimation(["frame-0","frame-1"],[40]),{frames:["frame-0","frame-1"],delaysMs:[40,100],sourceFrameCount:2});
});
