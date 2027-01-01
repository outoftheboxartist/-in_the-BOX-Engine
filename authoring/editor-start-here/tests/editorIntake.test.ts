import test from "node:test";
import assert from "node:assert/strict";
import { artworkFit,transformArtworkPoint } from "../src/utils/editorIntake";
test("traced and imported art fits within the same canvas without stretching",()=>{
  const fit=artworkFit({x:10,y:20,width:100,height:100},{x:0,y:0,width:200,height:100});
  assert.deepEqual(transformArtworkPoint({x:10,y:20},fit),{x:50,y:0});
  assert.deepEqual(transformArtworkPoint({x:110,y:120},fit),{x:150,y:100});
});
test("source viewBox offsets survive proportional fit into an offset canvas",()=>{
  const fit=artworkFit({x:-30,y:25,width:300,height:100},{x:20,y:10,width:150,height:90});
  assert.deepEqual(transformArtworkPoint({x:-30,y:25},fit),{x:20,y:30});
  assert.deepEqual(transformArtworkPoint({x:270,y:125},fit),{x:170,y:80});
});
