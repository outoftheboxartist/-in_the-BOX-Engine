import {test} from "node:test";
import assert from "node:assert/strict";
import {boneGeometry,BONE_ZONES,BONE_FRAMES,BONE_GAP,BONE_DISTANCE} from "../src/utils/boneOptics";
test("skull and seven separate fin/rib regions have no cut through the main spine",()=>{
 assert.equal(BONE_ZONES.length,8);
 assert.equal(BONE_ZONES[0].id,"eye-shark");
 assert.equal(BONE_ZONES[0].angle,-90);
 assert.ok(!BONE_ZONES.some(z=>/spine/.test(z.id)));
});
test("fins and ribs arrive at the same final reveal across the different fin and rib angles",()=>{
 for(const q of BONE_ZONES){
  const z=boneGeometry(q.angle,q.eye,q.id.startsWith("tail-")?4:5);
  const delta=q.eye?-132*z.revealDirection.dy:-180*z.revealDirection.dx;
  assert.ok(Math.abs(delta*BONE_GAP/BONE_DISTANCE/z.slitPitchMm*z.frameCount-(z.frameCount-1))<.000001);
  assert.ok(z.windowWidth>=.32);
 }
});
