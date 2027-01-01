import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {pose,study,paintMask,evolve,attachMotion,effects,dimensions,defaults} from '../web/workbench-live/motion81.mjs'
import {audit} from '../web/workbench-live/studio80.mjs'
const require=createRequire(import.meta.url)
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const w=128,h=96
function sample(mode='Ribbons',seed=31){
 const c=createCanvas(w,h),ctx=c.getContext('2d')
 study(ctx,w,h,mode,seed);return ctx.getImageData(0,0,w,h).data
}
const src=sample(),all=paintMask(w,h,[]).field
const render=(effect,t,mask=all,input=src)=>pose(input,new Uint8ClampedArray(input.length),w,h,mask,{...defaults,effect},t)
test('Every motion has distinct poses at two and eight slots and a closed loop',()=>{
 for(const effect of effects){
  const a=render(effect,0),b=render(effect,1)
  assert.deepEqual(a,b,effect)
  assert.notDeepEqual(a,render(effect,.5),effect)
  const steps=new Set(Array.from({length:8},(_,i)=>Buffer.from(render(effect,i/8)).toString('base64')))
  assert.equal(steps.size,8,effect)
 }
 assert.deepEqual(src,sample())
})
test('pins override paint, erasing clears, unpainted pixels do not move',()=>{
 const mask=paintMask(w,h,[{tool:'paint',points:[[.1,.5],[.9,.5]],radius:.14},{tool:'pin',points:[[.5,.5]],radius:.12},{tool:'erase',points:[[.8,.5]],radius:.08}]).field
 assert.equal(mask[48*w+64],0);assert.equal(mask[48*w+102],0);assert.equal(mask[48*w+32],1)
 assert.equal(mask[0],0)
 const frame=render('Field',.25,mask)
 for(let i=0;i<mask.length;i++)if(!mask[i])for(let c=0;c<4;c++)assert.equal(frame[4*i+c],src[4*i+c])
 assert.notDeepEqual(src,frame)
})
test('Evolve gives 3 repeatable non-destructive choices',()=>{
 const old={...defaults},a=evolve(old,249)
 assert.deepEqual(old,defaults);assert.deepEqual(a,evolve(old,249));assert.equal(a.length,3)
 assert.equal(new Set(a.map(x=>JSON.stringify(x))).size,3)
 assert.notDeepEqual(sample('Bloom'),sample('Bloom',25))
 assert.deepEqual(dimensions(.8,1200),[960,1200])
})
test('Real artwork, all 16 animated zones · render, encode, attach, serialize and decode',async()=>{
 const project=JSON.parse(readFileSync('web/all-walks-project.json')),before=JSON.stringify(project)
 const settings={}
 for(const [id,row] of Object.entries(project.settings)){
  const current=project.frameSources[row.sourceId],image=await loadImage(current.frames[row.selectedFrameIndices[0]])
  const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,w,h)
  const input=ctx.getImageData(0,0,w,h).data
  const frames=Array.from({length:row.frameCount},(_,i)=>{
   const next=ctx.createImageData(w,h);next.data.set(render('Wave',i/row.frameCount,all,input));ctx.putImageData(next,0,0)
   return canvas.toDataURL('image/webp',.96)
  })
  assert.ok(new Set(frames).size>1,id)
  const source=JSON.parse(JSON.stringify({id:'test-'+id,frames,width:w,height:h}))
  const next=attachMotion(row,source,{scale:1})
  assert.equal((await loadImage(source.frames.at(-1))).width,w)
  assert.equal(next.sourceId,source.id);assert.equal(next.selectedFrameIndices.length,row.frameCount)
  for(const key of ['zoneId','phase','frameCount','slitPitchMm','windowWidth','revealDirection'])assert.deepEqual(next[key],row[key])
  settings[id]=next
 }
 assert.equal(Object.keys(settings).length,16)
 assert.deepEqual(audit(settings,{slit:.3}),audit(project.settings,{slit:.3}))
 assert.equal(JSON.stringify(project),before)
})
test('Static zone activation respects pitch and invalid slot changes are rejected',()=>{
 const row={frameCount:1,slitPitchMm:2,windowWidth:1,isStatic:true}
 const s={frames:Array(6).fill('data:image/png;base64,test'),width:20,height:30}
 const r=attachMotion(row,s,{})
 assert.equal(r.frameCount,6);assert.equal(r.isStatic,false);assert.equal(r.windowWidth,.3)
 assert.throws(()=>attachMotion({...row,frameCount:4},s,{}))
})
test('Generate on empty sheet and populated zone uses existing source and update callbacks',async()=>{
 const js=readFileSync('web/workbench-live/index-trace-registered-v1.js','utf8')
 const generated=js.slice(js.indexOf('const motion81=async'),js.indexOf('const step80=ze'))
 .replace("import('./generate81.mjs')",'api.ui').replace("import('./motion81.mjs')",'api.math')
 const shape={setAttribute(k,v){this[k]=v}}
 const state={sources:{},settings:{},errors:[]},noop=()=>{},set=k=>v=>state[k]=v
 const f={api:{ui:{openMotion:o=>state.dialog=o},math:{attachMotion}},ne:[],L:null,j:{},Q:'sheet',Se:{widthMm:203.2,heightMm:254},Ar:noop,Mf:()=>({vbWidth:8,vbHeight:10,minX:0,minY:0}),Il:()=>({a:{bboxMm:{width:4,height:3}}}),pt:{},$:[],dr:{scale:1},document:{querySelector:()=>null},DOMParser:class{parseFromString(){return {documentElement:{localName:'svg',append:noop},createElementNS:()=>shape}}},XMLSerializer:class{serializeToString(){return 'sheet'}},Sa:()=>({zones:[{id:shape.id}],instrumentedSvgContent:'sheet'}),rf:z=>({[z[0].id]:{zoneId:z[0].id}}),K:noop,Z:noop,T:set('zones'),Nt:update=>{state.sources=update(state.sources)},Jn:row=>state.settings[row.zoneId]=row,se:set('id'),et:noop,At:noop,Me:noop,ae:noop,ui80:{setPane:set('pane')},xe:noop,ve:set('screen'),Lt:(msg,type)=>{if(type==='error')state.errors.push(msg)}}
 const run=()=>new Function(...Object.keys(f),generated+';return motion81()')(...Object.values(f))
 await run();assert.deepEqual(state.errors,[]);assert.equal(state.dialog.ratio,.8)
 const frames=Array.from({length:6},(_,i)=>'data:image/png;base64,'+i)
 const data={frames,width:80,height:100,effect:'Ripple',still:frames[0]}
 state.dialog.commit(data,true)
 assert.equal(shape.points,'0,0 8,0 8,10 0,10')
 assert.equal(state.screen,'walkaround-3d');assert.equal(state.settings[state.id].frameCount,6)
 assert.equal(Object.keys(state.sources).length,2)
 const original={zoneId:'a',frameCount:6,windowWidth:.3,slitPitchMm:2.4,sourceId:'old'}
 Object.assign(f,{ne:[{id:'a'}],L:'a',j:{a:original},pt:{old:{id:'old',frames}}})
 await run();assert.deepEqual(state.errors,[]);assert.equal(state.dialog.initial,frames[0])
 state.dialog.commit({...data,still:null},false)
 assert.equal(state.screen,'editor');assert.equal(state.settings.a.windowWidth,.3);assert.equal(state.settings.a.slitPitchMm,2.4)
 assert.equal(original.sourceId,'old');assert.notEqual(state.settings.a.sourceId,'old')
})
test('Motion dialog callbacks with simulated controls and real canvas pixels',async()=>{
 const {openMotion}=await import('../web/workbench-live/generate81.mjs')
 const control=()=>({children:[],append(...e){this.children.push(...e)},add(){},setAttribute(){},classList:{toggle(){}},scrollIntoView(){},replaceChildren(){this.children=[]},querySelector:()=>({})})
 const view=createCanvas(1,1)
 Object.assign(view,{style:{},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:320,height:400})})
 const items=new Map([['.g-stage canvas',view],['.g-stage',{clientWidth:320,clientHeight:400}]])
 const q=s=>{if(!items.has(s))items.set(s,control());return items.get(s)}
 const tools=['paint','pin','arrow','erase'].map(tool=>({dataset:{tool},...control()}))
 const d={...control(),querySelector:q,querySelectorAll:()=>tools,showModal(){this.open=true},close(){this.open=false;this.onclose()},remove(){}}
 globalThis.document={querySelector:()=>null,createElement:t=>t==='canvas'?createCanvas(1,1):t==='dialog'?d:control(),body:control(),createTextNode:t=>t}
 globalThis.ResizeObserver=class{observe(){}disconnect(){}}
 globalThis.Option=class{}
 const btn=n=>q('[data-act="'+n+'"]')
 let saved
 try{
  openMotion({name:'Motion study',ratio:.8,count:2,commit:(data,preview)=>saved={data,preview}})
  assert.equal(q('#count').disabled,true)
  const drag=(x,y)=>{const a={pointerId:1,button:0,clientX:80,clientY:140};view.onpointerdown(a);view.onpointermove({...a,clientX:x,clientY:y});view.onpointerup({...a,clientX:x,clientY:y})}
  drag(265,240);tools[1].onclick();drag(115,116);tools[2].onclick();drag(200,240)
  btn('evolve').onclick();assert.equal(q('.g-choices').children.length,3)
  q('.g-choices').children[0].onclick();btn('original').onclick();btn('undo').onclick()
  await btn('view').onclick()
  assert.ok(saved,q('.g-note').textContent);assert.equal(saved.data.frames.length,2)
  assert.equal(saved.preview,true);assert.notEqual(saved.data.frames[0],saved.data.frames[1])
  assert.equal(d.open,false)
 }finally{d.onclose?.()}
})
