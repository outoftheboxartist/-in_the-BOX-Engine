import {test} from "node:test";
import assert from "node:assert/strict";
import {rearInkProjection} from "../src/utils/registeredInk";
test("15 mm gap at 600 mm uses 40/39 registration expansion around the artwork center",()=>{
 const r={x:0,y:0,width:234,height:195};
 const p=rearInkProjection(r,15,600);
 assert.ok(Math.abs(p.width-240)<1e-8);assert.ok(Math.abs(p.height-200)<1e-8);
 assert.ok(Math.abs(p.x+3)<1e-8);assert.ok(Math.abs(p.y+2.5)<1e-8);
});
test("centered registration stays fixed, while a sideways move shifts the rays locally",()=>{
 const r={x:0,y:0,width:234,height:195};
 const a=rearInkProjection(r,15,600),b=rearInkProjection(r,15,600,{x:132,y:0});
 assert.ok(Math.abs(a.x-b.x-132/39)<1e-8);assert.equal(a.y,b.y);
 assert.deepEqual(rearInkProjection(r,0,600),r);
});

import {getRearRegistrationRect, type SheetLayout} from "../src/utils/interlaceEngine";
test("calibration registers a rear zone about the whole artwork center, not its own center",()=>{
  const artRectMm={x:0,y:0,width:240,height:190};
  const rect={x:10,y:20,width:32,height:25};
  const printSpec={registerRearArtwork:true, calibrationDistanceMm:600, plateGapMm:31.75};
  const out=getRearRegistrationRect({artRectMm,printSpec} as SheetLayout,rect);
  const ray=(rear:number,center:number)=>center+(rear-center)*(600-31.75)/600;
  assert.ok(Math.abs(ray(out.x,120)-10)<1e-8);
  assert.ok(Math.abs(ray(out.x+out.width,120)-42)<1e-8);
  assert.ok(Math.abs(ray(out.y,95)-20)<1e-8);
  assert.ok(Math.abs(ray(out.y+out.height,95)-45)<1e-8);
  assert.deepEqual(getRearRegistrationRect({artRectMm,printSpec:{...printSpec,registerRearArtwork:false}} as SheetLayout,rect),rect);
});
