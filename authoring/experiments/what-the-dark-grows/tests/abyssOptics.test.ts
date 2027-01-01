import test from "node:test";
import assert from "node:assert/strict";
import {ABYSS_BUD,ABYSS_APERTURE,ABYSS_EDGE_PITCH,ABYSS_FRAMES,ABYSS_MARKS,ABYSS_STEP,abyssOptics} from "../src/utils/abyssOptics";
test("the actual optical stops reveal the eye, glances and bloom in order",()=>{
  for(let i=0;i<ABYSS_MARKS.length;i++){
    const slot=abyssOptics(ABYSS_MARKS[i].eye).slot;
    assert.ok(Math.abs(slot-[0,-1,1,3,0][i])<1e-8);
    assert.equal(ABYSS_FRAMES[(Math.round(slot)+5)%5],i%4);
  }
  assert.ok(ABYSS_APERTURE<ABYSS_STEP);
  assert.ok(Math.abs(abyssOptics(ABYSS_BUD.eye).slot-2)<1e-8);
  assert.equal(ABYSS_FRAMES[2],4);
});
test("the edge fireflies use a brighter two-slot gate registered to YOU",()=>{
  const home=abyssOptics(ABYSS_MARKS[0].eye);
  const end=abyssOptics(ABYSS_MARKS[3].eye);
  assert.ok(home.shiftY===0);
  assert.ok(Math.abs(end.shiftY-ABYSS_EDGE_PITCH/2)<1e-8);
});
