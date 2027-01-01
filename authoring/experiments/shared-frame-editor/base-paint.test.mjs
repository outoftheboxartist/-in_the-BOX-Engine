import test from 'node:test'
import assert from 'node:assert/strict'
import {colorValue,frontSurface,frameFill,slotDrawings,mergeFills,paintFront,artPixels} from '../../../dist/workbench-live/base-paint.mjs'
const png='data:image/png;base64,c3Ryb2tl'
test('project fill values are normalized without treating unfilled frames as opaque',()=>{
 assert.equal(colorValue('#FF0077'),'#ff0077')
 assert.equal(frontSurface({color:'url(foo)',ink:'bad'}),undefined)
 assert.deepEqual(frontSurface({color:'#FF0077',ink:png}),{color:'#ff0077',ink:png})
 assert.deepEqual(frameFill([null,{color:'#aa22bb',ink:png}],3),[null,{color:'#aa22bb',ink:png},null])
})
test('reopening draws only the editable ink, not the rendered solid background',()=>{
 const fill={color:'#aa22bb',ink:''},source={frames:['opaque','art'],editableFill:[fill]}
 assert.deepEqual(slotDrawings(['art','opaque','opaque'],source),{frames:['art','',''],colors:[null,'#aa22bb','#aa22bb']})
})
test('rear fill does not change neighboring frame or replace the editable stroke data',async()=>{
 const ops=[]
 const c=()=>({getContext:()=>({clearRect(){ops.push('clear')},set fillStyle(x){ops.push(x)},fillRect(){ops.push('fill')},drawImage(x){ops.push(x)}}),toDataURL:()=> 'composite'})
 const r=await mergeFills([png,'existing',''],['#e8008a',null,'#00bce8'],10,10,async x=>x,c)
 assert.deepEqual(r.frames,['composite','existing','composite'])
 assert.deepEqual(r.editableFill,[{color:'#e8008a',ink:png},null,{color:'#00bce8',ink:''}])
 assert.deepEqual(ops,['clear','#e8008a','fill',png,'clear','#00bce8','fill'])
})
test('front raster paint applies color and ink with source-atop, never inserting slit alpha',async()=>{
 const ops=[],rect=artPixels({x:1,y:2,width:3,height:4},4)
 const layer={width:100,height:100,getContext:()=>({
  save(){ops.push('save')},restore(){ops.push('restore')},beginPath(){},rect(...x){ops.push(x)},clip(){ops.push('clip')},
  set globalCompositeOperation(x){ops.push(x)},set fillStyle(x){ops.push(x)},fillRect(){ops.push('fill')},drawImage(x){ops.push(x)}
 })}
 await paintFront(layer,{color:'#aa22bb',ink:png},async x=>x,rect)
 assert.deepEqual(ops,['save',[4,8,12,16],'clip','source-atop','#aa22bb','fill',png,'restore'])
})
