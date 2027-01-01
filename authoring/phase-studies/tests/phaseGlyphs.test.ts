import {test} from "node:test";
import assert from "node:assert/strict";
import {PHASE_STOPS,binaryOptics,satelliteOptics,WITNESS_OPTICS,expectedWhiteShare,SQUARE_GLYPHS,ROUND_GLYPHS} from "../src/utils/phaseGlyphs";
import {phaseCells,PHASE_COUNTS} from "../src/utils/phaseStudies";
test("four stop camera paths can encode all eight three-bit patterns with only two physical frames",()=>{
  for(let i=0;i<8;i++) for(let alt=0;alt<12;alt++){
    const o=binaryOptics(i,alt);
    assert.equal(o.frames,2);assert.equal(o.slots[0],0);assert.equal(o.slots[1]+2*o.slots[2]+4*o.slots[3],i);
    assert.ok(o.worst<=(1-o.aperture)/2);
  }
});
test("each eclipse slot program reserves a separate pose at four actual angles",()=>{
  for(let n=4;n<=9;n++)for(let alt=0;alt<52;alt++){
    const o=satelliteOptics(n,alt);assert.equal(new Set(o.slots).size,4);assert.ok(o.worst<=(1-o.aperture)/2);
  }
});
test("same move reads 100%, 50%, and 0% across different slit orientations",()=>{
  const right=PHASE_STOPS[1],down=PHASE_STOPS[2];
  const share=(p:typeof PHASE_STOPS[number])=>WITNESS_OPTICS.map(o=>Math.round(100*expectedWhiteShare(o,p.xMm,p.yMm)));
  assert.deepEqual(share(right),[100,50,0]);
  assert.deepEqual(share(down),[0,50,100]);
});
test("art layout and pose assignment agree with each recognizable authored bitmap",()=>{
  for(const [id,art] of [["eclipse-array",ROUND_GLYPHS],["signal-pixels",SQUARE_GLYPHS]] as const){
    const cells=phaseCells(id);assert.equal(cells.length,PHASE_COUNTS[id]);
    for(const c of cells){
      const m=c.id.match(/^cell-(\d+)-(\d+)$/);if(!m)continue;
      for(let i=0;i<3;i++)assert.equal(c.poses[c.optics.slots[i+1]]===1,art[i][Number(m[2])-1][Number(m[1])-1]==="#");
    }
  }
});
