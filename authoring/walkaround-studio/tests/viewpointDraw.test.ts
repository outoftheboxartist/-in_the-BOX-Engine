import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleMotionPath } from "../src/components/ViewpointDraw";

test("sample a sketched path by distance, keeping both endpoints", () => {
  assert.deepEqual(sampleMotionPath([{x: 0,y:0},{x: 3,y:0},{x: 3,y:1}], 5), [
    {x:0,y:0}, {x:1,y:0}, {x:2,y:0}, {x:3,y:0}, {x:3,y:1},
  ]);
});

test("sample motion with stationary duplicate points safely", () => {
  assert.deepEqual(sampleMotionPath([{x: 2,y:4},{x:2,y:4}], 2), [{x:2,y:4},{x:2,y:4}]);
  assert.deepEqual(sampleMotionPath([], 7), []);
});

import { encodeViewpointGif } from "../src/utils/viewpointGif";
import { parseGIF, decompressFrames } from "gifuct-js";

test("downloaded GIF decodes multiple poses with transparent pixels", () => {
  const width=251, height=2;
  const red = Uint8Array.from({length:width*height*4},(_,i)=>i%4===0 || (i%4===3 && i>3) ? 255 : 0);
  const blue = Uint8Array.from({length:width*height*4},(_,i)=>i%4>=2 ? 255 : 0);
  const result = encodeViewpointGif(width,height,[red,blue]);
  const decoded = decompressFrames(parseGIF(result.buffer as ArrayBuffer),true);
  assert.equal(decoded.length,2);
  assert.deepEqual(Array.from(decoded[0].patch!.slice(0,8)),[255,255,255,0,255,0,0,255]);
  assert.deepEqual(Array.from(decoded[0].patch!.slice(-4)),[255,0,0,255]);
  assert.deepEqual(Array.from(decoded[1].patch!.slice(-4)),[0,0,255,255]);
});
