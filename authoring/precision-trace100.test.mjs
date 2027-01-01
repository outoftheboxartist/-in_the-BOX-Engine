import test from 'node:test';
import assert from 'node:assert/strict';
import {precisionTrace} from '../web/halftone-studio/precision-trace.mjs';

const image=(w,h,fn)=>Uint8Array.from({length:w*h*4},(_,i)=>{
  const p=(i/4)|0;return fn(p%w,(p/w)|0)[i%4];
});
const black=[0,0,0,255], white=[255,255,255,255];
const polyArea=p=>p.reduce((sum,a,i)=>sum+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0)/2;
test('precise registered ring, one-pixel hole, units and white seed',()=>{
  const d=image(10,10,(x,y)=>x>=2&&x<8&&y>=1&&y<9&&!(x===4&&y===4)?white:black);
  const t=precisionTrace(d,10,10,3,2,{tolerance:0,detail:100,smoothing:100,widthMm:50,heightMm:100});
  assert.equal(t.colorHex,'#ffffff');assert.equal(t.area,47);
  assert.equal(t.rings.length,2);
  assert.deepEqual(t.rings.map(polyArea).sort((a,b)=>a-b),[-1,48]);
  assert.deepEqual(t.bounds,{x:10,y:10,width:30,height:80});
  assert.deepEqual(t.anchor,{x:17.5,y:25});
  assert.match(t.d,/M10 10 .*Z M.*Z$/);
  const cleanup=precisionTrace(d,10,10,3,2,{noise:1,tolerance:0});
  assert.equal(cleanup.rings.length,1);
});
test('four-connected islands stay separate even with similar colors',()=>{
  const d=image(12,8,(x,y)=>((x>=1&&x<=3&&y>=1&&y<=3)||(x>=4&&x<=6&&y>=4&&y<=6))?[120,122,124,255]:black);
  const t=precisionTrace(d,12,8,1,1,{tolerance:10,smoothing:0,detail:100});
  assert.equal(t.area,9);assert.equal(t.rings.length,1);
  assert.deepEqual(t.bounds,{x:1,y:1,width:3,height:3});
});
test('tolerance independently grows the local seed island',()=>{
  const d=image(10,6,(x,y)=>x<3?[110,80,70,255]:x<6?[130,95,78,255]:black);
  const low=precisionTrace(d,10,6,1,1,{tolerance:0});
  const high=precisionTrace(d,10,6,1,1,{tolerance:15});
  assert.equal(low.area,18);assert.equal(high.area,36);
  assert.ok(high.area>low.area);
  assert.equal(high.bounds.width,6);
});
test('bounded staircase refinement on circles retains silhouette and exact extrema',()=>{
  const d=image(80,80,(x,y)=>(x-40)**2+(y-40)**2<=25**2?white:black);
  const exact=precisionTrace(d,80,80,40,40,{tolerance:0,detail:100,smoothing:0});
  const smooth=precisionTrace(d,80,80,40,40,{tolerance:0,detail:30,smoothing:100});
  assert.equal(exact.area,smooth.area);assert.equal(smooth.rings.length,1);
  const bounds=p=>[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))];
  assert.ok(bounds(exact.rings[0]).every((v,i)=>Math.abs(v-bounds(smooth.rings[0])[i])<.5));
  assert.ok(Math.abs(polyArea(smooth.rings[0])-polyArea(exact.rings[0]))<10);
  assert.notEqual(exact.d,smooth.d);
});
test('transparent and out-of-range input cannot become geometry; document extents never leak',()=>{
  const d=image(6,4,(x,y)=>x===5?[255,255,255,0]:white);
  assert.equal(precisionTrace(d,6,4,5,0),null);
  assert.equal(precisionTrace(d,6,4,-1,0),null);
  const t=precisionTrace(d,6,4,0,0,{tolerance:100,widthMm:60,heightMm:40,smoothing:100,detail:0});
  assert.equal(t.area,20);
  for(const ring of t.rings)for(const [x,y] of ring){assert.ok(x>=0&&x<=5);assert.ok(y>=0&&y<=4)}
  assert.equal(t.rings.length,1);
});
