import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stageZones} from '../web/halftone-studio/staged-zones.mjs'
import {regionArea,regionContains,preferSourceHit} from '../web/halftone-studio/nested-regions.mjs'
import {zoneOverlap} from '../web/halftone-studio/directional.mjs'
const zone=(id,x,y,n,frames=3)=>({id,d:`M ${x} ${y} L ${x+n} ${y} L ${x+n} ${y+n} L ${x} ${y+n} Z`,angle:frames*20,pitch:4,opening:.6,frames,traceSeed:[x+n/2,y+n/2]})
const staged=(a,b)=>stageZones(a,b,{nested:true})
test('outside selection after inner zones preserves both holes and their optics',()=>{
 const a=zone('a',5,5,10,2),b=zone('b',25,25,10,4),outside=zone('outer',0,0,40)
 const before=staged(new Map(),[a,b]);const after=staged(before,[outside])
 assert.equal(after.size,3);assert.equal(regionArea(after.get('outer').d),1400)
 assert.equal(after.get('a').d,a.d);assert.equal(after.get('b').frames,4)
 assert.ok(!regionContains(after.get('outer').d,[10,10]))
 assert.ok(!regionContains(after.get('outer').d,[30,30]))
 assert.equal(zoneOverlap(after.get('outer').d,a.d),false)
})
test('small child selected after outer mask carves a true hole without changing prior optics',()=>{
 const outer=zone('outer',0,0,40,4),child=zone('child',8,9,12,2)
 const before=staged(new Map(),[outer]);assert.ok(preferSourceHit(child,outer))
 const after=staged(before,[child]);assert.equal(regionArea(after.get('outer').d),1456)
 assert.equal(after.get('outer').frames,4);assert.equal(after.get('child').frames,2)
 assert.ok(!regionContains(after.get('outer').d,[14,15]))
 assert.ok(regionContains(after.get('child').d,[14,15]))
 assert.equal(zoneOverlap(after.get('outer').d,child.d),false)
 assert.equal(before.get('outer').d,outer.d)
 assert.equal(preferSourceHit(outer,outer),false)
})
test('later refinement of outer region cannot erase child, including third nested level',()=>{
 const outer=zone('outer',0,0,40,4),child=zone('child',8,8,20,3),tiny=zone('tiny',10,10,5,2)
 const initial=staged(new Map(),[outer,child,tiny])
 const expanded=staged(initial,[{...outer,d:zone('outer',0,0,45).d}])
 for(const [a,b] of [['outer','child'],['outer','tiny'],['child','tiny']])assert.equal(zoneOverlap(expanded.get(a).d,expanded.get(b).d),false)
 assert.equal(regionArea(expanded.get('outer').d),2025-400)
 assert.equal(regionArea(expanded.get('child').d),400-25)
})
test('partial overlap clicked outside previous zone preserves the previous mask and clips new one',()=>{
 const left=zone('left',0,0,10),right=zone('right',8,2,8)
 const after=staged(staged(new Map(),[left]),[right]);assert.equal(after.get('left').d,left.d)
 assert.equal(regionArea(after.get('right').d),48)
 assert.equal(zoneOverlap(after.get('left').d,after.get('right').d),false)
})
