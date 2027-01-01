import {test} from "node:test";
import assert from "node:assert/strict";
import {stillFrameOrder} from "../src/utils/stillPoses";
test("still treatment preserves the explicit frame count, or alternates two slots",()=>{
  assert.deepEqual(stillFrameOrder(6,"hold"),[0,0,0,0,0,0]);
  assert.deepEqual(stillFrameOrder(9,"hold"),new Array(9).fill(0));
  assert.deepEqual(stillFrameOrder(9,"solid"),[0,1]);
  assert.deepEqual(stillFrameOrder(9,"invert"),[0,1]);
});
