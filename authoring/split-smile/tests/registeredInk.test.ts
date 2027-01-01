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
