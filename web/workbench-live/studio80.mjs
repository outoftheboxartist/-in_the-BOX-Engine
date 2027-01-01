// Preview-only material profiles. Never rewrite the artwork or assume an untested cut passes.
export const materials=['Adhesive vinyl','Cardstock','Transparency film','Custom']
export function audit(settings,limits={}){
 const rows=[],min=Number(limits.slit),web=Number(limits.web)
 let fixed=0
 for(const [id,z] of Object.entries(settings||{})){
  const n=Number(z?.frameCount),w=Number(z?.windowWidth),p=Number(z?.slitPitchMm)
  if(n===1){fixed++;continue}
  const flags=[],valid=Number.isInteger(n)&&n>1&&Number.isFinite(w)&&w>0&&Number.isFinite(p)&&p>0
  if(!valid) flags.push('Check geometry or polarity')
  else{
   if(p<=w)flags.push('No opaque bridge')
   if(w>p/n+1e-8)flags.push('Frame overlap risk')
   if(min>0&&w+1e-8<min)flags.push('Narrow slit')
   if(web>0&&p-w+1e-8<web)flags.push('Narrow bridge')
  }
  rows.push({id,name:z?.zoneName||id,n,w,p,valid,flags})
 }
 return {rows:rows.sort((a,b)=>Number(!!b.flags.length)-Number(!!a.flags.length)),fixed,count:rows.filter(r=>r.flags.length).length}
}
export function delta(a,b){
 const dx=b.x-a.x,dy=b.y-a.y
 return {x:dx,y:dy,scale:a.distance>=12&&b.distance>=12?Math.min(1.35,Math.max(.74,a.distance/b.distance)):1}
}
export function installGestures(canvas,points,reset){
 const cancel=()=>{const ids=[...points.keys()];points.clear();reset()
  for(const id of ids)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}catch{}
 }
 const hide=()=>{if(document.hidden)cancel()}
 window.addEventListener('blur',cancel)
 document.addEventListener('visibilitychange',hide)
 window.addEventListener('pagehide',cancel)
 return ()=>{window.removeEventListener('blur',cancel);window.removeEventListener('pagehide',cancel);document.removeEventListener('visibilitychange',hide);cancel()}
}
let dbPromise
function openDB(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const r=indexedDB.open('itb-studio-recovery-v1',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('drafts')
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 }).catch(e=>{dbPromise=null;throw e})
 return dbPromise
}
export async function record(key,value,preserve=false){
 const db=await openDB()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts',value?'readwrite':'readonly'),s=tx.objectStore('drafts')
  if(preserve&&value){
   const old=s.get(key)
   old.onsuccess=()=>{if(old.result)s.put(old.result,key+':prior')}
  }
  const r=value?s.put(value,key):s.get(key)
  tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
 })
}
export function useStudio80(R,{key,ready,demo,project,load,download,downloadCompact,library,mainState,notify,onBackup}){
 const h=R.createElement,[focus,setFocus]=R.useState(false),[pane,setPane]=R.useState('create')
 const [status,setStatus]=R.useState(''),[info,setInfo]=R.useState(null),[busy,setBusy]=R.useState(false)
 const first=R.useRef(true),dialog=R.useRef(null),pending=R.useRef(null),active=R.useRef(null),dirty=R.useRef(false),revision=R.useRef(0),saving=R.useRef(0),failed=R.useRef(false),backup=R.useRef(onBackup);backup.current=onBackup
 const write=async(item)=>{
  saving.current++;try{backup.current?.(item.data);const keep=first.current;first.current=false;await record(item.key,item.data,keep)
   if(active.current===item.key&&item.rev===revision.current){setStatus('Saved');setInfo({name:item.data.projectName,time:item.data.updatedAt})}
   failed.current=false;return true
  }catch{if(active.current===item.key){first.current=true;setStatus('Save failed')}failed.current=true;return false}finally{saving.current--}
 }
 const flush=()=>{const item=pending.current
  if(item){pending.current=null;clearTimeout(item.timer);return write(item)}
 }
 R.useEffect(()=>{
  const esc=e=>{if(e.key==='Escape')setFocus(false)}
  const hide=()=>{if(document.hidden)flush()}
  const leave=e=>{if(pending.current||saving.current||failed.current){flush();e.preventDefault();e.returnValue=''}}
  const interval=setInterval(flush,60000);interval?.unref?.();window.addEventListener('keydown',esc);window.addEventListener('beforeunload',leave);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hide)
  return ()=>{clearInterval(interval);window.removeEventListener('keydown',esc);window.removeEventListener('beforeunload',leave);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide);flush()}
 },[])
 R.useEffect(()=>{
  flush();first.current=true;active.current=key;dirty.current=false;setInfo(null);setStatus('');setFocus(false)
  const rev=++revision.current
  let live=true
  record(key).then(v=>{if(live&&rev===revision.current&&v){setInfo({name:v.projectName,time:v.updatedAt});setStatus('Recover')}}).catch(()=>{if(live)setStatus('No backup')})
  return ()=>{live=false}
 },[key])
 R.useEffect(()=>{
  if(!ready||!dirty.current)return
  const item={key,data:project,rev:++revision.current}
  clearTimeout(pending.current?.timer);pending.current=item;setStatus('Saving…')
  item.timer=setTimeout(flush,650)
 },[ready,key,project.projectName,project.fileName,project.svgContent,project.originalSvgContent,project.zones,project.settings,project.printSpec,project.commonAnchor,project.frameSources,project.viewerPaths,project.gridPose3D,project.savedGridPoses,project.walkaroundStudio])
 const close=()=>dialog.current?.close()
 async function restore(source=key){
  setBusy(true)
  try{
   const old=await record(source)
   if(!old||active.current!==key){close();return notify('No recovery copy available.','info')}
   await record(key+':before',project)
   if(active.current!==key)throw Error()
   dirty.current=false;load(old);setStatus('Restored');close()
  }catch{close();notify('Could not restore. Your current view was kept.','error')}
  finally{setBusy(false)}
 }
 const recoverPrevious=async()=>{
  setBusy(true)
  try{
   const previous=await record(key+':before')
   if(!previous||active.current!==key)return notify('No earlier backup for this workspace.','info')
   await record(key+':before',project)
   dirty.current=false;load(previous);setStatus('Restored');close()
  }catch{notify('Backup unavailable. Use Save JSON.','error')}
  finally{setBusy(false)}
 }
 const fail=status==='Save failed'||status==='No backup',label=fail?status:status||(!demo&&mainState==='saved'?'Saved':!demo&&mainState==='failed'?'Save failed':demo?'Original':'Backups')
 const button=(name,fn,props={})=>h('button',{type:'button',onClick:fn,...props},name)
 return {pane,setPane,focus,arm:()=>{if(ready)dirty.current=true},disarm:()=>{flush();dirty.current=false},toggle:()=>setFocus(f=>!f),label,
  indicator:button(label,()=>dialog.current.showModal(),{className:'s80-state','data-warn':fail||label==='Save failed','aria-label':'Save and recover · '+label,title:'Save and recover'}),
  recovery:h('dialog',{className:'s80-dialog',ref:dialog,'aria-label':'Save and recover'},
   h('header',null,'Save and recover',button('×',close,{'aria-label':'Close recovery'})),
   h('strong',null,project.projectName||'Untitled'),
   h('p',null,demo?'The original opens on reload. Edits autosave separately on this device.':'Edits autosave in this browser. Save JSON for a portable copy.'),
   h('p',{role:'status'},fail?'Local recovery unavailable. Save JSON now.':info?'Recovery copy · '+info.name+' · '+new Date(info.time).toLocaleString():'No recovery copy yet.'),
   status==='Recover'&&h('p',null,'Restore before editing. The first edit keeps one earlier session.'),
   button('Restore recovery copy',()=>restore(),{disabled:busy||!ready||!info||status==='Saving…'||status==='Saved'}),
   button('Earlier session',()=>restore(key+':prior'),{disabled:busy||!ready||status==='Saving…'}),
   button('Undo last restore',recoverPrevious,{disabled:busy||status!=='Restored'}),
   downloadCompact&&button('Save compact JSON',()=>{close();downloadCompact()},{disabled:!ready,title:'Stores repeated animation images once. Opens in the current engine.'}),
   button('Save JSON',()=>{close();download()},{disabled:!ready,title:'Compatible export for older engine builds.'}),
   button('Open project library',()=>{close();library()}))
 }
}
export function Material80({R,settings,select,selected}){
 const h=R.createElement
 const [store,update]=R.useState(()=>{try{return JSON.parse(localStorage.getItem('itb.materials.80'))||{}}catch{return {}}})
 const [failed,setFailed]=R.useState(false)
 const type=materials.includes(store.type)?store.type:materials[0],values=store[type]||{}
 const save=next=>{update(next);try{localStorage.setItem('itb.materials.80',JSON.stringify(next));setFailed(false)}catch{setFailed(true)}}
 const field=(key,label)=>h('label',null,label,h('input',{type:'number',min:0,step:'any',inputMode:'decimal',placeholder:'Untested',value:values[key]??'',onChange:e=>{let v=e.target.value;if(v===''||Number(v)>=0)save({...store,[type]:{...values,[key]:v}})}}))
 const {rows,count,fixed}=audit(settings,values)
 return h('div',{className:'s80-check'},
 h('label',null,'Material',h('select',{value:type,onChange:e=>save({...store,type:e.target.value})},materials.map(t=>h('option',{key:t},t)))),
 h('div',{className:'s80-pair'},field('slit','Min slit · mm'),field('web',type===materials[2]?'Min black bar · mm':'Min bridge · mm')),
 h('small',null,failed?'Settings are temporary. Storage unavailable.':'Enter your tested limits. Blank limits are skipped. Only nominal geometry is checked.'),
 h('strong',{'data-warn':count>0,role:'status'},count+' flagged / '+rows.length+' zones'+(fixed?' · '+fixed+' static':'')),
 rows.length>0&&h('details',{open:count>0},h('summary',null,'Inspect zones · slit / bridge in mm'),
 h('div',{className:'s80-list'},rows.map(r=>h('button',{key:r.id,type:'button','aria-current':selected===r.id,onClick:()=>select(r.id)},
 h('span',null,r.name),h('span',null,r.valid?r.w.toFixed(3)+' / '+(r.p-r.w).toFixed(3):'—'),
 r.flags.length>0&&h('small',null,r.flags.join(' · ')))))))
}
