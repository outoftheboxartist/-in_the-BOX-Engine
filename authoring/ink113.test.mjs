import test from 'node:test'
import assert from 'node:assert/strict'
import {gestureMeasure,gesturePose,composeMove,swatches,neutralMove} from '../web/workbench-live/ink-tools113.mjs'
import {preferredSvg} from '../web/workbench-live/save-drawing113.mjs'
import {readFileSync} from 'node:fs'
test('motion drag and pinch share one transform for all pose artwork',()=>{
 const a=gestureMeasure([{x:.1,y:.1}]),b=gestureMeasure([{x:.2,y:.3}])
 let p=gesturePose(a,b,neutralMove);assert.ok(Math.abs(p.x-.1)<1e-9&&Math.abs(p.y-.2)<1e-9);assert.equal(p.scale,1)
 const q=gesturePose(gestureMeasure([{x:-.1,y:0},{x:.1,y:0}]),gestureMeasure([{x:-.2,y:0},{x:.2,y:0}]),neutralMove)
 assert.deepEqual(q,{x:0,y:0,scale:2})
 assert.deepEqual(composeMove({x:.1,y:-.1,scale:.5},q),{x:.2,y:-.2,scale:1})
})
test('current SVG geometry wins over stale original on recovery',()=>{
 assert.equal(preferredSvg({svgContent:'<svg id="latest"/>',originalSvgContent:'<svg id="old"/>'}),'<svg id="latest"/>')
 assert.equal(preferredSvg({svgContent:'',originalSvgContent:'<svg id="old"/>'}),'<svg id="old"/>')
 assert.ok(swatches.includes('#00f0ff')&&swatches.includes('#000000'))
})
test('all manual save routes commit the active editor and read fresh state',()=>{
 const s=readFileSync(new URL('../web/workbench-live/index-trace-registered-v1.js',import.meta.url),'utf8')
 assert.match(s,/committedSnapshot113=async\(\)=>\{if\(!await commitVisibleDrawing\(\)/)
 assert.match(s,/cn=async\(\)=>\{if\(h\|\|!Q\)return;const N=await committedSnapshot113\(\)/)
 assert.match(s,/Fc=async\(compact=false\)=>\{try\{const N=await committedSnapshot113\(\)/)
 assert.match(s,/AddProjectButton,\{snapshot:committedSnapshot113/)
 assert.match(s,/initial=\{layer:"back",frames:await intoZoneView\(drawings.frames.*colors:drawings.colors/)
})
