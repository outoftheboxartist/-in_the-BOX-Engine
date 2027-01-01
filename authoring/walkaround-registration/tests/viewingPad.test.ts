import {test} from "node:test";
import assert from "node:assert/strict";
import {viewingMmToPad,viewingPadToMm} from "../src/utils/viewingPad";
test("the pad reticle round-trips to the pointer after moving around the physical artwork",()=>{
  for(const mm of [-420,-148,-1,0,1,148,420])assert.equal(viewingPadToMm(viewingMmToPad(mm)),mm);
  assert.equal(viewingPadToMm(0),-420);
  assert.equal(viewingPadToMm(200),420);
});
