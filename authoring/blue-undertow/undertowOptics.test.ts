import assert from "node:assert/strict";
import {test} from "node:test";
import {makeUndertowZones,UNDERTOW_DISTANCE,UNDERTOW_GAP,UNDERTOW_STEP,UNDERTOW_DROP,UNDERTOW_STOPS} from "../src/utils/undertowOptics";
test("the eight cutouts share nine calibrated stops with different slit directions",()=>{
  const zones=makeUndertowZones();
  assert.equal(zones.length,8);
  assert.equal(zones[0].angle,0);
  assert.equal(zones[2].angle,90);
  assert.equal(new Set(zones.slice(2,-1).map(x=>x.pitch.toFixed(3))).size,5);
  for(const z of zones)for(let k=0;k<UNDERTOW_STOPS;k++){
    const a=z.angle*Math.PI/180;
    const shift=k*UNDERTOW_GAP/UNDERTOW_DISTANCE*(UNDERTOW_STEP*Math.cos(a)+UNDERTOW_DROP*Math.sin(a));
    assert(Math.abs(shift/(z.pitch/UNDERTOW_STOPS)-k)<1.e-10);
    assert(z.slit<z.pitch/UNDERTOW_STOPS);
  }
});
