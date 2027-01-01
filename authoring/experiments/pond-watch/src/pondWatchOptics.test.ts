import {test} from "node:test";
import assert from "node:assert/strict";
import {POND_D,POND_GAP,POND_H,POND_MARKS,POND_STOPS,POND_W,POND_ZONES,pondArtState,pondPhase} from "../src/utils/pondWatchOptics";

test("Pond Watch carries only the optical patches on the exact physical frame",()=>{
  assert.equal(POND_W,241.3); assert.equal(POND_H,190.5); assert.equal(POND_GAP,31.75);
  assert.equal(POND_ZONES.length,5);
  for(const z of POND_ZONES){
    assert.ok(z.open<z.slot);
    assert.ok(!/NaN|undefined/.test(z.path));
    assert.ok(z.bounds[0]>=0&&z.bounds[1]>=0&&z.bounds[2]<POND_W&&z.bounds[3]<POND_H);
  }
});
test("Both edges of all calibrated slit rays land in exactly one intended frame at each stop",()=>{
  const scale=POND_D/(POND_D-POND_GAP);
  for(const z of POND_ZONES)for(const s of POND_STOPS){
    const mark=POND_MARKS.find(m=>m.id===s.id)!;
    const n=z.angle===0?mark.eye.xMm:-mark.eye.yMm;
    const k=z.angle===0?s.x:s.y;
    const expected=pondPhase(z,k);
    for(const repeats of [-24,-11,0,9,23]) for(const edge of [-.5,0,.5]){
      const ray=(repeats*z.slot*z.count+edge*z.open)*scale-n*POND_GAP/(POND_D-POND_GAP);
      const actual=(-Math.round(ray/(z.slot*scale))%z.count+z.count)%z.count;
      assert.equal(actual,expected,`${z.id} ${s.id} ${repeats} ${edge}`);
    }
    const a=pondArtState(z,expected);
    if(z.kind==="squirrel")assert.equal(a,Math.max(0,-s.x));
    if(z.kind==="mouse")assert.equal(a,Math.max(0,s.x));
    if(z.kind==="fish")assert.equal(a,s.y);
    if(z.kind==="eye")assert.equal(Math.sign(a)||0,(-Math.sign(s.x))||0);
  }
  assert.ok(POND_ZONES.every(z=>pondArtState(z,0)===0));
});
