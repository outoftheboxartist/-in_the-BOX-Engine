import {test} from "node:test";
import assert from "node:assert/strict";
import {insideZone} from "../src/utils/zonePicking";
test("pick an actual concave boundary, not its bounding rectangle",()=>{
  const l=[{x:0,y:0},{x:10,y:0},{x:10,y:2},{x:2,y:2},{x:2,y:10},{x:0,y:10}];
  assert(insideZone({x:1,y:7},l));
  assert(insideZone({x:8,y:1},l));
  assert(!insideZone({x:6,y:7},l));
});
