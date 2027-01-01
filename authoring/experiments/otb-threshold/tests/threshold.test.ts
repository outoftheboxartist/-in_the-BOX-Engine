import test from "node:test";
import assert from "node:assert/strict";
import {CHAPTERS,DIR,D,EYE_STEP,GAP,MICRO_CELLS,MICRO_D,MICRO_WIDTH,MICRO_PITCH,MICRO_FRAME_COUNT,STEPS,thresholdSlot,microEye,BALL} from "../src/utils/thresholdOptics";
test("every slit direction starts dark and resolves the authored chapter at its saved position",()=>{
 for(const angle of [0,45,90,135]){
  const {pitch,width,indices}=thresholdSlot(angle);
  assert.ok(width<pitch/STEPS.length);
  for(const {k} of CHAPTERS){
   const a=angle*Math.PI/180,n=Math.round((GAP/D*EYE_STEP*k*(DIR.x*Math.cos(a)+DIR.y*Math.sin(a)))/pitch*STEPS.length);
   assert.equal(STEPS[indices[((n%STEPS.length)+STEPS.length)%STEPS.length]],k);
  }
 }
});
test("the paired microscope positions translate without rotating or reusing adjacent slit bands",()=>{
 assert.deepEqual(MICRO_CELLS.map(c=>c.id),["square-8-3","square-10-3"]);
 assert.equal(MICRO_CELLS[0].x,MICRO_CELLS[1].x);
 const delta=(microEye(1).xMm-microEye(0).xMm)*GAP/MICRO_D;
 assert.ok(Math.abs(delta-MICRO_PITCH/MICRO_FRAME_COUNT)<1e-10);
 assert.ok(delta>MICRO_WIDTH);
 assert.equal(BALL.filter(p=>p===null).length,2);
 assert.deepEqual(BALL.filter(p=>p).map(p=>p!.zone),[1,1,0,0,1]);
});
