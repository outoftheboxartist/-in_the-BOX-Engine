// Run with node --test authoring/studio80.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {audit,delta,installGestures,useStudio80,Material80} from '../web/workbench-live/studio80.mjs'
const files=readdirSync('web'), read=f=>readFileSync('web/'+f,'utf8')
test('All Walks · flags match optical reference without changing points or frames',()=>{
 const p=JSON.parse(read('all-walks-project.json')),a=JSON.stringify(p)
 for(const [slit,count] of [[0,0],[.25,0],[.30,0],[.5,0],[.635,0],[.64,16]]){
  const r=audit(p.settings,{slit})
  assert.equal(r.count,count);assert.equal(r.rows.length,16)
 }
 assert.equal(a,JSON.stringify(p))
})
test('All available projects · readonly preflight',()=>{
 let total=0
 for(const f of files.filter(x=>x.endsWith('-project.json'))){
  const {settings}=JSON.parse(read(f));if(!settings)continue
  const a=JSON.stringify(settings),r=audit(settings,{slit:.254,web:.4})
  assert.equal(r.fixed+r.rows.length,Object.keys(settings).length);assert.equal(a,JSON.stringify(settings));total++
 }
 assert.ok(total>=20)
})
test('invalid, static, signed, overlap and bridge limits',()=>{
 const settings={a:{frameCount:1},b:{frameCount:-3},c:{frameCount:4,windowWidth:.3,slitPitchMm:1},d:null}
 const r=audit(settings,{web:.8,slit:.3})
 assert.equal(r.fixed,1);assert.equal(r.count,3)
 assert.deepEqual(r.rows.find(x=>x.id==='c').flags,['Frame overlap risk','Narrow bridge'])
})
test('one-finger drag, two-finger scale and touch cancellation',()=>{
 const p=(x,y,distance)=>({x,y,distance})
 assert.deepEqual(delta(p(1,1,0),p(6,0,0)),{x:5,y:-1,scale:1})
 assert.equal(delta(p(0,0,80),p(0,0,100)).scale,.8)
 assert.equal(delta(p(0,0,100),p(0,0,80)).scale,1.25)
 globalThis.window=new EventTarget();globalThis.document=new EventTarget()
 const pts=new Map([[1,{}],[2,{}]]),released=[]
 let resets=0
 const dispose=installGestures({hasPointerCapture:()=>true,releasePointerCapture:i=>released.push(i)},pts,()=>resets++)
 window.dispatchEvent(new Event('blur'));assert.equal(pts.size,0);assert.deepEqual(released,[1,2])
 pts.set(3,{});document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));assert.equal(pts.size,0)
 dispose();window.dispatchEvent(new Event('blur'));assert.equal(resets,3)
})
// Minimal hook & storage doubles exercise callbacks without a browser or private data.
function hooks(){
 const slots=[];let i=0
 return {reset(){i=0},createElement:(tag,props,...children)=>({tag,props,children}),
 useState(v){const n=i++;if(!(n in slots))slots[n]=typeof v==='function'?v():v
 return [slots[n],a=>slots[n]=typeof a==='function'?a(slots[n]):a]},
 useRef(v){return slots[i++]??={current:v}},
 useEffect(f,d){const n=i++,old=slots[n];if(old&&d.every((v,k)=>v===old.d[k]))return
 old?.clean?.();slots[n]={d,clean:f()}}}
}
test('separate persistent material profiles and navigation to flagged zone',()=>{
 const R=hooks(),data=new Map();let selected
 globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 function render(){
  R.reset();const tree=Material80({R,settings:{fish:{frameCount:4,windowWidth:.25,slitPitchMm:1.2}},select:id=>selected=id})
  const all=[];function walk(t){if(Array.isArray(t))t.forEach(walk);else if(t?.tag){all.push(t);walk(t.children)}}walk(tree)
  return tag=>all.find(x=>x.tag===tag)
 }
 const set=(tag,value)=>render()(tag).props.onChange({target:{value}})
 set('input','.30');assert.match(render()('strong').children[0],/1 flagged/)
 render()('button').props.onClick();assert.equal(selected,'fish')
 set('select','Transparency film');assert.equal(render()('input').props.value,'')
 set('select','Adhesive vinyl');assert.equal(render()('input').props.value,'.30')
})
test('demo original survives, edits coalesce, earlier copy and restore undo work',async()=>{
 globalThis.window=new EventTarget();globalThis.document=new EventTarget()
 const store=new Map([['demo:A',{projectName:'old'}]])
 globalThis.indexedDB={open(){
   const r={result:{transaction(){
    const tx={objectStore:()=>({get:k=>{const req={result:store.get(k)};queueMicrotask(()=>req.onsuccess?.());return req},put:(v,k)=>{store.set(k,structuredClone(v));return {result:k}}})}
    setImmediate(()=>tx.oncomplete());return tx
   }}}
   queueMicrotask(()=>r.onsuccess());return r
 }}
 const R=hooks();let name='original',loaded
 const tick=async()=>{await new Promise(setImmediate);await new Promise(setImmediate)}
 function render(){R.reset();return useStudio80(R,{key:'demo:A',demo:true,ready:true,project:{projectName:name,updatedAt:new Date().toISOString()},load:p=>loaded=p.projectName,notify:assert.fail})}
 render();await tick();assert.equal(render().label,'Recover')
 render().arm();name='first';render();name='second';render()
 window.dispatchEvent(new Event('pagehide'));await tick()
 assert.equal(render().label,'Saved');assert.equal(store.get('demo:A').projectName,'second')
 assert.equal(store.get('demo:A:prior').projectName,'old')
 const click=async text=>render().recovery.children.find(n=>n?.children?.[0]===text).props.onClick()
 await click('Earlier session');assert.equal(loaded,'old')
 name=loaded;await click('Undo last restore');assert.equal(loaded,'second')
})
test('all studio entry points use the same module, styles and toolbar',()=>{
 const js=read('workbench-live/index-trace-registered-v1.js')
 for(const name of ['Create','Animate','Experience','Fabricate','Focus canvas','Zoom percentage','Undo','Redo','Add to Projects','itb-make-menu'])assert.ok(js.includes(name),name)
 const pages=files.filter(f=>f.endsWith('.html')&&read(f).includes('index-trace-registered-v1.js'))
 assert.ok(pages.length>=33)
 const moduleUrl=read('editor.html').match(/index-trace-registered-v1\.js\?v=[^\"']+/)?.[0]
 assert.ok(moduleUrl,'versioned entry module')
 for(const f of pages){assert.ok(read(f).includes('studio80.css'),f);assert.ok(read(f).includes(moduleUrl),f)}
})
test('existing workbench stage actions open correct tools and preserve selection',()=>{
 const js=read('workbench-live/index-trace-registered-v1.js')
 const code=js.slice(js.indexOf('const stage80='),js.indexOf('const zone80='))
 const state={},pick=k=>v=>state[k]=v
 const bind=new Function('setFlowMake','ve','Q','un','ui80','Me','ae','L','ne','j','se','xe','setAdvanced83','clearStack89','setStackAdd88','B','currentSource','Dt','openCreateSource102','lastCreateDraft',code+';return stage80')
 const stage=bind(pick('menu'),pick('view'),true,assert.fail,{setPane:pick('pane')},pick('boundary'),pick('mode'),null,[{id:'fixed'},{id:'tail'}],{fixed:{frameCount:1},tail:{frameCount:6}},pick('id'),pick('tab'),pick('advanced'),pick('stack'),pick('frameAdd'),pick('drawing'),()=>null,()=>({}),pick('sourceMode'),()=>null)
 stage('create');assert.equal(state.tab,'layers')
 stage('animate');assert.equal(state.advanced,false);assert.equal(state.id,'tail');assert.equal(state.mode,'composer');assert.equal(state.tab,'properties')
 stage('experience');assert.equal(state.view,'walkaround-3d');assert.equal(state.id,'tail')
})
