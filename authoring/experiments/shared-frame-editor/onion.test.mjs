import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {onionDefault,onionLayers,onionSettings} from '../../../dist/workbench-live/onion-guides.mjs'
test('one neighbor at 30 percent by default, looking forward at the first frame',()=>{
 assert.deepEqual(onionSettings(null),{enabled:true,layers:1,opacity:30})
 assert.deepEqual(onionLayers(['a','b','c'],0,onionDefault).map(x=>[x.url,x.opacity]),[['b',.3]])
 assert.deepEqual(onionLayers(['a','b','c'],1,onionDefault).map(x=>x.url),['a'])
})
test('independent opacity and up to four existing noncurrent frames, with falloff',()=>{
 const layers=onionLayers(['a','b','c','','e','f','g'],2,{layers:9,opacity:80})
 assert.equal(layers.length,4)
 assert.deepEqual(layers.map(x=>x.url),['f','e','a','b'])
 assert.equal(layers.at(-1).opacity,.8)
 assert.ok(layers[0].opacity<layers[1].opacity)
 assert.deepEqual(onionLayers(['a','b'],1,{enabled:false}),[])
 assert.deepEqual(onionLayers(['a','b'],1,{opacity:0}),[])
})
test('both modes share a view-only onion-guide element, separate from the save canvas',()=>{
 const s=readFileSync(new URL('../../../dist/workbench-live/index-trace-registered-v1.js',import.meta.url),'utf8')
 assert.ok(s.includes("ink-ghosts91','aria-hidden':true"))
 assert.ok(s.includes("const ghosts91=onionLayers(f,R,onion91)"))
 assert.ok(s.includes("Mt&&A.jsx(SurfaceEditor92"))
 assert.ok(s.includes("w&&j[w.id]&&step80===\"animate\"?A.jsx(SurfaceEditor92"))
 assert.ok(s.includes("mergeFills(f,colors92,m,h,hc,ld)"))
})
