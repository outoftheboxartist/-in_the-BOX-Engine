import {test} from "node:test";
import assert from "node:assert/strict";
import {fitLiveZone,sourceFrameRange,evenlySample,sourceBoundaries,nearestSourceBoundary} from "../src/utils/liveZoneOptics";

test("auto slit width stays at 88% of each frame slot",()=>{
  assert.deepEqual(fitLiveZone(6,6,.5,"auto"),{slitPitchMm:6,frameCount:6,windowWidth:.88});
  const tight=fitLiveZone(.2,32,.5,"auto");
  assert(tight.windowWidth<=tight.slitPitchMm/tight.frameCount);
});
test("manual widen reduces frames; explicit count raises pitch to fit",()=>{
  assert.deepEqual(fitLiveZone(6,6,1.6,"manual"),{slitPitchMm:6,frameCount:3,windowWidth:1.6});
  assert.deepEqual(fitLiveZone(6,6,1.6,"manual","count"),{slitPitchMm:9.6,frameCount:6,windowWidth:1.6});
});
test("includes trimmed source endpoints and preserves selected phase ordering",()=>{
  assert.deepEqual(sourceFrameRange(3,12,4,14),[3,6,9,12]);
  assert.deepEqual(sourceFrameRange(3,12,4,5),[3,3,4,4]);
  assert.deepEqual(evenlySample([0,1,2,3,2,1,0],4),[0,2,2,0]);
});
test("variable delays map to inclusive-start/exclusive-end frame boundaries",()=>{
  const time=sourceBoundaries([80,240,120,20],4)!;
  assert.deepEqual(time,[0,80,320,440,460]);
  assert.equal(nearestSourceBoundary(time,370),2);
  assert.equal(sourceBoundaries([0,40],2),undefined);
});
