import assert from "node:assert/strict";
import {test} from "node:test";
import {FRAME_TRIAL_DEPTH,galleryWallOffsetMm} from "../src/utils/laptopFrame";
test("the 15 mm setup sets the gallery wall against the rear without moving either plate",()=>{
  assert.equal(FRAME_TRIAL_DEPTH.gap,15);
  assert(Math.abs(galleryWallOffsetMm(15)+10.15)<1e-9);
  assert(Math.abs(galleryWallOffsetMm(38.1)+4.7)<1e-9);
});
