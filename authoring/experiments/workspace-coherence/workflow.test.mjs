import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
const dist=new URL('../../../dist/',import.meta.url)
const read=name=>readFileSync(new URL(name,dist),'utf8')
const entry=read('workbench-live/index-trace-registered-v1.js')
const stack=read('workbench-live/frame-stack.mjs')
const animate=read('workbench-live/animate-desk.mjs')
test('Frame Stack lives in the stage and exits into the chosen zone',()=>{
 assert.match(entry,/className:"experience-rear89",ref:experienceStack89/)
 assert.match(stack,/host\.append\(dialog\)/)
 assert.doesNotMatch(stack,/showModal\(/)
 assert.match(stack,/onExit\(id&&!hasFrames\?'add':'animate',id\)/)
 const body=entry.slice(entry.indexOf('function exitStack88('),entry.indexOf('J.useLayoutEffect(()=>{\n if(!stackView88'))
 const calls=[]
 const exit=new Function('clearStack89','stage80','se','setStackAdd88','stackInExperience89',body+'return exitStack88')(...['stack','stage','zone','add'].map(k=>v=>calls.push([k,v])),false)
 exit('add','zone-x')
 assert.deepEqual(calls,[['stack',undefined],['stage','animate'],['zone','zone-x'],['add','zone-x']])
 calls.length=0;exit('animate',null)
 assert.deepEqual(calls,[['stack',undefined],['stage','create']])
})
test('all current routes use the shared Animate and Frame Stack skin',()=>{
 let count=0
 for(const f of readdirSync(dist).filter(n=>n.endsWith('.html'))){
  const html=read(f);if(!html.includes('index-trace-registered-v1.js'))continue
  assert.match(html,/workspace-skin.css\?v=editor1/);count++
 }
 assert.ok(count>=33)
 for(const source of [stack,animate])for(const name of ['work-control','work-canvas','work-strip'])assert.ok(source.includes(name),name)
})
test('Animate preview awaits the real front and rear canvases',()=>{
 assert.match(animate,/await Promise\.all\(\[api\.S3\(opts\),mode==='Preview'\?api\.r0\(opts\):null\]\)/)
 assert.match(animate,/mask\?encode\(mask\.canvas\):null/)
})
