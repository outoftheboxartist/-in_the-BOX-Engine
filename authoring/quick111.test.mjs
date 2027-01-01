import test from 'node:test'
import assert from 'node:assert/strict'
import {doubleTap,opticalValues} from '../web/workbench-live/quick-optics.mjs'
import {patchInk} from '../web/halftone-studio/quick-direction.mjs'
import {makeLineBands} from '../web/halftone-studio/math.mjs'
import {readFileSync} from 'node:fs'
test('double tap is same zone, close in time and position; other zones never trigger',()=>{
 const a=doubleTap(null,'a',100,100,1000);assert(!a.hit);
 assert(doubleTap(a.next,'a',101,102,1200).hit);assert(!doubleTap(a.next,'b',101,102,1200).hit);
 assert(!doubleTap(a.next,'a',150,100,1200).hit);assert(!doubleTap(a.next,'a',100,100,1400).hit)
})
test('quick optical settings preserve valid opening and guard capacity',()=>{
 const row={frameCount:4,slitPitchMm:4,windowWidth:1,revealDirection:{angle:15}};
 assert.deepEqual(opticalValues(row),{frames:4,pitch:4,opening:1,angle:15});
 assert.equal(opticalValues(row,{frames:8}).opening,.5);assert.equal(opticalValues(row,{angle:-90}).angle,270)
})
test('localized halftone cut does not modify untouched rings; added cut stays inside segment',()=>{
 const ink='M0 0L2 0L2 20L0 20ZM6 0L8 0L8 20L6 20Z',shape='M 5 4 L 9 4 L 9 16 L 5 16 Z';
 const bands=makeLineBands({width:20,height:20,pitch:2,angle:0,min:.18,contrast:1,gamma:1,invert:false,guard:.1},()=>.5);
 const next=patchInk(ink,shape,bands,20,20,'normal');
 assert(next.startsWith('M0 0L2 0L2 20L0 20Z'));assert.notEqual(ink,next);assert(next.includes('M6 0'))
})
test('both artwork surfaces route double clicks to settings and keep single taps selecting',()=>{
 const b=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8'),a=readFileSync('web/workbench-live/animate-desk.mjs','utf8');
 assert.match(b,/onEditZone:openQuick111,onSelectZone:N=>\{se\(N\)\}/);assert.match(b,/onPointerUp:touchUp111/);assert.match(a,/p.quickEdit\?\.\(k\)/)
})
