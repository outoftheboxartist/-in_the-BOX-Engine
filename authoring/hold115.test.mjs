import test from 'node:test'
import assert from 'node:assert/strict'
import {hold} from '../web/halftone-studio/free.mjs'
import {rear} from '../web/halftone-studio/placement.mjs'
test('hold and lift, regrab, redraw, pinch, commit, and cancel',async()=>{
 globalThis.window=new EventTarget()
 globalThis.DOMPoint=class {constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}}
 const el=()=>({style:{},setAttribute(){},getAttribute(){return 'clip'},removeAttribute(){}})
 const svg={getScreenCTM:()=>({inverse:()=>({})})},node={...el(),previousElementSibling:el(),isConnected:true}
 let saved=[],armed=false
 hold(node,svg,el(),el(),el(),el(),{x:10,y:10,w:20,h:20,angle:0},p=>saved.push(p),false,x=>armed=x)
 const fire=(type,x,y,id=1)=>{const p=Object.assign(new Event(type),{clientX:x,clientY:y,pointerId:id,button:0});if(type==='pointerdown'&&id===1)node.onpointerdown(p);else window.dispatchEvent(p)}
 fire('pointerdown',10,10);await new Promise(r=>setTimeout(r,1550));fire('pointerup',10,10)
 assert.equal(armed,true);assert.equal(saved.length,0)
 fire('pointerdown',10,10);rear(svg);fire('pointermove',15,20)
 fire('pointerdown',25,20,2);fire('pointermove',35,20,2);fire('pointerup',35,20,2);fire('pointerup',15,20)
 assert.deepEqual(saved,[{x:15,y:20,w:40,h:40}]);assert.equal(armed,true)
 fire("pointerdown",18,14);fire("pointermove",19,13);fire("pointerup",19,13);assert.deepEqual(saved[1],{x:16,y:19,w:40,h:40})
 fire('pointerdown',10,10);fire('pointercancel',10,10);assert.equal(saved.length,2);assert.ok(!svg.__moving)
})
