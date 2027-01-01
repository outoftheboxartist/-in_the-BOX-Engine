import test from "node:test";
import assert from "node:assert/strict";
import {straightOnDrag,straightOnDolly} from "../src/utils/straightOnCamera";
import {sanitizeStudio,sampleStudioRoute,type StudioMark} from "../src/utils/walkaroundStudioState";
import {createViewpointSampler} from "../src/utils/viewpointProjection";

test("diagonal drag shifts eye and target with the same XY offset at fixed depth",()=>{
  const delta=straightOnDrag(95,-70,500,60,3.175,48,1);
  assert.ok(delta.x<0&&delta.y<0);
  const eye={x:delta.x,y:delta.y,z:60};
  const target={x:delta.x,y:delta.y,z:0};
  assert.deepEqual([eye.x-target.x,eye.y-target.y],[0,0]);
  const close=straightOnDrag(95,-70,500,12,3.175,48,1);
  assert.ok(Math.abs(close.x)<Math.abs(delta.x));
});
test("pinch moves the actual eye in depth, stopping ahead of the mask",()=>{
  assert.equal(straightOnDolly(55,3,.5,6,220),29);
  assert.equal(straightOnDolly(7,3,.25,6,220),6);
  assert.equal(straightOnDolly(100,3,4,6,220),220);
});
test("two straight-on marks stay perpendicular and keep the lens when recalled or replayed",()=>{
  const a:StudioMark={id:"center",eye:{xMm:0,yMm:0,zMm:600},target:{xMm:0,yMm:0,zMm:0},holdS:0,fovDeg:45};
  const b:StudioMark={id:"lower-left",eye:{xMm:-110,yMm:-85,zMm:72},target:{xMm:-110,yMm:-85,zMm:0},holdS:0,fovDeg:45};
  const {marks}=sanitizeStudio({marks:[a,b]});
  assert.deepEqual(marks,[a,b]);
  const mid=sampleStudioRoute(marks,.5,5)!;
  assert.equal(mid.eye.xMm,mid.target.xMm);
  assert.equal(mid.eye.yMm,mid.target.yMm);
  assert.equal(mid.fovDeg,45);
  const sample=createViewpointSampler({widthMm:241.3,heightMm:190.5,gapMm:31.75},{...b.eye,target:b.target});
  const p=sample.frontIntersection(b.target.xMm,b.target.yMm);
  assert.deepEqual(p,[-110,-85]);
});
