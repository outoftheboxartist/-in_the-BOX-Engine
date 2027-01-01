import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cylinderSettings,cylinderDefaults,hitRing,slitCount,column} from '../web/workbench-live/cylinder-study.mjs';
const tau=2*Math.PI;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} differs from ${b}`);
test('vase baselines are editable and radius always exceeds gap',()=>{
 assert.deepEqual(cylinderSettings(),cylinderDefaults);
 assert.deepEqual(cylinderSettings({diameter:38,height:390,gap:11,frames:7,angle:-9}),{diameter:40,height:330,gap:6,frames:4,angle:351});
});
test('near-side ray hits the outer sleeve before the rear sleeve',()=>{
 const D=280,R=44.5,r=41.5;
 close(hitRing(0,D,R).depth,D-R);
 close(hitRing(0,D,r).depth,D-r);
 for(const q of [-23,-10,10,23]){
  const a=hitRing(q,D,R),b=hitRing(q,D,r);
  assert.ok(b.depth>a.depth);
  assert.ok(Math.abs(b.angle)>Math.abs(a.angle));
  close(Math.hypot(a.depth*q/D,D-a.depth),R);
  close(Math.hypot(b.depth*q/D,D-b.depth),r);
 }
 assert.equal(hitRing(55,D,R),null);
});
test('three poses reveal as rays cross the curved wrap, with no discontinuity at 360°',()=>{
 const D=280,R=44.5,r=41.5,n=slitCount(R),poses=new Set();
 for(let a=0;a<360;a+=.5){
  for(let q=-28;q<=28;q+=2.17){
   const c=column(q,D,R,r,a*tau/360,n,3), loop=column(q,D,R,r,a*tau/360+tau,n,3);
   assert.equal(c.visible,loop.visible);
   assert.equal(c.frame,loop.frame);
   if(c.visible&&c.rearHit)poses.add(c.frame);
  }
 }
 assert.deepEqual([...poses].sort(),[0,1,2]);
 assert.equal(column(0,D,R,r,0,n,3).frame,0);
});
test('study is opt-in and shares the existing workbench without replacing it',()=>{
 const source=readFileSync(new URL('../web/workbench-live/index-trace-registered-v1.js',import.meta.url),'utf8');
 assert.match(source,/Cylinder study · 360°/);
 assert.match(source,/return import\("\.\/cylinder-study\.mjs\?v=1"\)/);
 assert.match(source,/\.get\("study"\)==="cylinder"/);
});
