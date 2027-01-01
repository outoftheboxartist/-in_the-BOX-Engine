import assert from "node:assert/strict";
import {test} from "node:test";
import {boundaryMatrix,mapAffine,parentSpaceDelta,mulAffine,NEUTRAL_BOUNDARY,type Affine2D} from "../src/utils/zoneBoundary";
test("the boundary pivots around its center and offsets are measured in millimeters",()=>{
  const m=boundaryMatrix({...NEUTRAL_BOUNDARY,xMm:10,yMm:-5,widthPct:200,rotationDeg:90},27,45,.5);
  const center=mapAffine(m,27,45);
  assert(Math.abs(center.x-47)<1e-9&&Math.abs(center.y-35)<1e-9);
  const edge=mapAffine(m,32,45);
  assert(Math.abs(edge.x-47)<1e-9&&Math.abs(edge.y-45)<1e-9);
});
test("a shape nested inside a translated, rotated group moves in plate axes",()=>{
  const parent:Affine2D=[0,2,-2,0,41,18];
  const m=boundaryMatrix({...NEUTRAL_BOUNDARY,xMm:12},0,0,1);
  const start=mapAffine(parent,5,9);
  const result=mapAffine(mulAffine(parent,parentSpaceDelta(m,parent)),5,9);
  assert.deepEqual(result,{x:start.x+12,y:start.y});
});
