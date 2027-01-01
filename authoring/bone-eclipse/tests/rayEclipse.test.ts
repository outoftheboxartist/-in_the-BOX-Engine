import {test} from "node:test";
import assert from "node:assert/strict";
import rays from "../src/assets/ray-eclipse/rays.json";
import {rearInkProjection} from "../src/utils/registeredInk";
test("curved openings are extracted across the six original bone and fin groups",()=>{
  assert.equal(rays.length,44);assert.equal(new Set(rays.map(r=>r.region)).size,6);
  assert.ok(rays.filter(r=>r.poly.length>=10).length>30);
  assert.ok(rays.some(r=>Math.abs(r.axis)>70)&&rays.some(r=>Math.abs(r.axis)<20));
});
test("both vertical peeks separate the thin outline from center by more than the opening",()=>{
  const rect={x:0,y:0,width:241.3,height:190.5};
  const c=rearInkProjection(rect,15,600),a=rearInkProjection(rect,15,600,{x:0,y:-48}),b=rearInkProjection(rect,15,600,{x:0,y:48});
  assert.ok(a.y-c.y>.72);assert.ok(c.y-b.y>.72);
  assert.ok(Math.abs((a.y+b.y)/2-c.y)<1e-8);
  assert.equal((48*15/600)*5/3,2);
});
