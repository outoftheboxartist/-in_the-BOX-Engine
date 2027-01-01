import test from "node:test";
import assert from "node:assert/strict";
import {CAT_D,CAT_GAP,CAT_MARKS,CAT_OPEN,CAT_PHASES,CAT_PITCH,CAT_SLOT,catScene} from "../src/utils/catHalftoneOptics";
test("each walk stop shows exactly one prey group and the opposite eye direction",()=>{
  for(const [i,k] of [0,-1,-2,-3,1,2,3,0].entries()){
    const mark=CAT_MARKS[i];
    const phase=Math.round(mark.eye.xMm*CAT_GAP/CAT_D/CAT_SLOT);
    assert.equal(phase,k);
    assert.equal(CAT_PHASES[(phase+7)%7],k);
    const pose=catScene(k);
    assert.equal(pose.fish,k<0);assert.equal(pose.mice,k>0);assert.equal(pose.gaze,k===0?0:-Math.sign(k));
  }
  assert.ok(CAT_OPEN<CAT_SLOT && CAT_OPEN/CAT_PITCH>.1);
});
