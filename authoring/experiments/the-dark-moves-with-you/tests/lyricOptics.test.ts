import test from "node:test";
import assert from "node:assert/strict";
import {LYRIC_GAP,LYRIC_ROUTE,LYRIC_SLOT_FRAMES,LYRIC_TRANSIT_SECONDS,LYRIC_WINDOW,LYRIC_STEP,lyricOptics} from "../src/utils/lyricOptics";

test("lyric camera stops hit each respective optical pose",()=>{
  const slots=[0,-1,1,2,3,0];
  for(let i=0;i<LYRIC_ROUTE.length;i++){
    const {slot}=lyricOptics(LYRIC_ROUTE[i].eye);
    assert.ok(Math.abs(slot-slots[i])<1e-8);
    assert.equal(LYRIC_SLOT_FRAMES[(Math.round(slot)+6)%6],i===5?0:i);
  }
  assert.equal(LYRIC_SLOT_FRAMES[4],5);
});
test("lyric route sways then nods and leans, loops home in 12 seconds",()=>{
  const [home,left,right,nod,lean,end]=LYRIC_ROUTE;
  assert.ok(left.eye.xMm<0&&right.eye.xMm>0&&nod.eye.yMm<right.eye.yMm);
  assert.ok(lean.eye.zMm<nod.eye.zMm&&lean.eye.zMm>LYRIC_GAP);
  assert.deepEqual(home.eye,end.eye);
  assert.ok(Math.abs(LYRIC_ROUTE.reduce((s,m)=>s+m.holdS,LYRIC_TRANSIT_SECONDS)-12)<1e-8);
  assert.ok(LYRIC_WINDOW<LYRIC_STEP);
});
