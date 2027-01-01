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

import { clearConnectedColor } from "../src/utils/drawingBackground";
test("tap removes connected backdrop but keeps enclosed details of the same color",()=>{
  const white=[255,255,255,255], black=[0,0,0,255];
  const input=Uint8ClampedArray.from(Array.from({length:25},(_,i)=>{
    const x=i%5,y=Math.floor(i/5);
    return x===0||x===4||y===0||y===4||i===12?white:black;
  }).flat());
  assert.equal(clearConnectedColor(input,5,5,0,0,10),16);
  assert.deepEqual(Array.from(input.slice(48,52)),white);
  assert.deepEqual(Array.from(input.slice(24,28)),black);
  assert.equal(clearConnectedColor(input,5,5,0,0,10),0);
});

import {anchorDrawingZoom,constrainDrawingPan,detailBrushWidth,DRAWING_RASTER} from "../src/utils/drawingViewport";

test("pinch anchors art and two-finger translation works in both axes",()=>{
  const pan={x:14,y:-7}, start={x:80,y:20};
  assert.deepEqual(anchorDrawingZoom(pan,3,3,start,{x:130,y:-9}),{x:64,y:-36});
  assert.deepEqual(anchorDrawingZoom(pan,3,6,start,start),{x:-52,y:-34});
  assert.deepEqual(constrainDrawingPan({x:-40,y:26},300,200,1),{x:-40,y:26});
  assert.deepEqual(constrainDrawingPan({x:400,y:-400},300,200,1),{x:54,y:-36});
});

test("a finer brush at high detail zoom uses a denser but bounded raster",()=>{
  assert.equal(DRAWING_RASTER,1536);
  assert.ok(detailBrushWidth(6,DRAWING_RASTER,24)<detailBrushWidth(6,DRAWING_RASTER,1)/8);
  assert.equal(detailBrushWidth(.25,DRAWING_RASTER,24),.85);
});
