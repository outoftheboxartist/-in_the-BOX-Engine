import test from "node:test";
import assert from "node:assert/strict";
import { sampleStudioRoute, sanitizeStudio, type StudioMark } from "../src/utils/walkaroundStudioState";
const m=(id:string,xMm:number,holdS=0):StudioMark=>({id,eye:{xMm,yMm:0,zMm:600},target:{xMm:0,yMm:0,zMm:0},holdS});
test("numbered route spends more time on longer segments and holds at the start",()=>{
  const marks=[m("a",0,2),m("b",100),m("c",400)];
  assert.equal(sampleStudioRoute(marks,.15,8)?.eye.xMm,0);
  assert.equal(sampleStudioRoute(marks,.4,8)?.eye.xMm,100);
  assert.equal(sampleStudioRoute(marks,.7,8)?.eye.xMm,250);
  assert.equal(sampleStudioRoute(marks,1,8)?.eye.xMm,400);
});
test("serialized poses, timing and marks survive; invalid URLs and references do not",()=>{
  const marks=[m("a",0),m("b",80)];
  const frame="data:image/png;base64,AA==";
  const clean=sanitizeStudio({marks,ink:[{id:"p",label:"Fish",layer:"back",frames:[frame,"https://example.com/img.png",frame],markIds:["a","b","missing"]}],timing:{p:{speed:.25,durationS:12}}});
  assert.deepEqual(clean.ink[0].frames,[frame]);
  assert.deepEqual(clean.ink[0].markIds,["a"]);
  assert.equal(clean.timing.p.speed,.25);
  assert.deepEqual(clean.marks,marks);
});
