import {test} from "node:test";
import assert from "node:assert/strict";
import {circuitArtCompensation,circuitEye,circuitZoneOptics,CIRCUIT} from "../src/utils/livingCircuitOptics";
import {branchProgress,GLITCHES} from "../src/utils/livingCircuit";
import {MEASURED_FRAME,squareFrameCells} from "../src/utils/measuredFrame";
import {generateZoneStripsMm} from "../src/utils/interlaceEngine";
import type {ZoneSettings} from "../src/types";

test("all four original slit directions land on the same visible artwork pose along the diagonal",()=>{
  assert.equal(squareFrameCells(MEASURED_FRAME).length,154);
  for(const angle of [0,45,90,135]){
    const o=circuitZoneOptics(angle), r=angle*Math.PI/180, nx=Math.cos(r),ny=Math.sin(r);
    const scale=CIRCUIT.distanceMm/(CIRCUIT.distanceMm-CIRCUIT.gapMm);
    const bbox={x:-8,y:-8,width:16,height:16},anchor={x:0,y:0};
    const z={phase:0,frameCount:CIRCUIT.poses,slitPitchMm:o.slitPitchMm,windowWidth:o.windowWidth,revealDirection:{angle,dx:nx,dy:ny}} as ZoneSettings;
    const front=generateZoneStripsMm(bbox,anchor,z,"slit");
    const slitCenter=front.map(({corners:c})=>(c[0].x+c[2].x)*nx/2+(c[0].y+c[2].y)*ny/2).find(x=>Math.abs(x)<1e-8);
    assert.notEqual(slitCenter,undefined);
    for(let i=0;i<CIRCUIT.poses;i++){
      const e=circuitEye(i),a=circuitArtCompensation(i);
      assert.ok(Math.abs(-e.xMm*CIRCUIT.gapMm/CIRCUIT.distanceMm-a.x)<1e-9);
      assert.ok(Math.abs(-e.yMm*CIRCUIT.gapMm/CIRCUIT.distanceMm-a.y)<1e-9);
      const ray=(a.x*nx+a.y*ny)*scale;
      const pose=o.order.indexOf(i);
      const rear=generateZoneStripsMm(bbox,anchor,z,"pose",pose,scale);
      const matches=rear.filter(({corners:c})=>Math.abs((c[0].x+c[2].x)*nx/2+(c[0].y+c[2].y)*ny/2-ray)<1e-8);
      assert.equal(matches.length,1,`${angle} degrees at pose ${i}`);
      assert.ok(z.windowWidth<o.slot);
    }
  }
});
test("branches go from dormant to fully joined, with sparse glitches only during the sweep",()=>{
  for(const delay of [0,.05,.12,.205]){
    assert.equal(branchProgress(0,delay),0);
    assert.equal(branchProgress(7,delay),1);
    for(let i=1;i<8;i++)assert.ok(branchProgress(i,delay)>=branchProgress(i-1,delay));
  }
  assert.ok(GLITCHES.every(g=>g.pose>0&&g.pose<7));
  assert.ok(CIRCUIT.glitchMm<MEASURED_FRAME.ribMm);
});
