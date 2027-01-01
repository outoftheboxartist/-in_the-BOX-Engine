import {reversePose} from "./stack-turn.mjs?v=3"
import {paintOncePerFrame} from "./fast-path.mjs"
import {fitFrames} from "../halftone-studio/math.mjs?v=95"
// Read-only optical inspector, except for the explicit spacing control.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const opticalCapacity=(pitch,opening,photo=false)=>photo?Math.max(1,fitFrames(pitch,opening,.05)):pitch>0&&opening>0?clamp(Math.floor((pitch+1e-8)/opening),1,32):1
export const configured=z=>z?.isStatic?1:clamp(Math.round(z?.frameCount||1),1,32)
const el=(tag,cls='',str='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(str)e.textContent=str;return e}
const vec=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e}
const button=(s,fn)=>{const b=el('button','',s);b.type='button';b.className='work-control';b.onclick=fn;return b}
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:Math.max(1,Math.round(w)),height:Math.max(1,Math.round(h))})
const capColor=n=>'hsl('+(198+(n-1)*11%115)+' 84% 66%)'
const label=(name,node)=>{const b=el('label');b.append(el('span','',name),node);return b}
if(typeof document!=='undefined'){const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('frame-stack.css?v=106',import.meta.url);document.head.append(css)}
const history=new Map()
export function openFrameStack(host,start,onExit,startHeight=false,{experience=false,direction=null,studioLights=false,ready=()=>{}}={}){
 let closed=false
 let d=start,id=start.rows.find(z=>z.id===start.initial)?.id||start.rows.find(z=>!start.project.settings[z.id].isStatic)?.id||start.rows[0]?.id
 const points=new Map(),poseCache=new Map(),markerCache=new Map()
 const home=experience?(direction?reversePose(direction):{yaw:159,pitch:32}):{yaw:-21,pitch:36}
 const face=experience?180:0
 let zoneInfo=new Map()
 let compact=experience,preferredSpread=70
 let busy=false,slot=0,spread=experience?0:70,pitchAngle=home.pitch,yaw=home.yaw,zoom=1,w=0,h=0,data,selectedOnly=false,run=0,playing=0
 const zz=()=>d.project.settings[id],opt=z=>d.api.qc(z)
 const cap=z=>z.zoneId?.startsWith('halftone-')?(z.measuredSlots||z.frameCount||1):opticalCapacity(d.api.Xs(z),opt(z),z.zoneId?.startsWith('photo-zone-'))
 function indexZones(){
  zoneInfo=new Map(d.rows.map(({id:k})=>{
   const z=d.project.settings[k],g=d.geo[k]
   return [k,{fit:cap(z),placed:configured(z),path:d.api.contourD(g.negativeRings||[g.polygonMm])}]
  }))
 }
 indexZones()
 const signature=o=>o.rows.map(({id:k})=>[k,o.api.Xs(o.project.settings[k]),o.api.qc(o.project.settings[k])].join(':')).join('|')+'|'+(o.project.svgContent.match(/data-hf-ink="([^|" ]+)[^"]*"/)?.[0]?.length||0)
 const projectKey=()=>d.project.projectName
 let sig=signature(d),old=history.get(projectKey()),mode=startHeight||(old&&old!==sig)?'capacity':'layers'
 if(mode==='capacity'){spread=0;pitchAngle=experience?42:45;yaw=experience?155:-25}
 history.set(projectKey(),sig)
 const dialog=el('section','itb-stack'),header=el('header','fs-head'),body=el('div','fs-body'),viewport=el('div','fs-viewport'),rail=el('aside','fs-rail')
 dialog.setAttribute('aria-label','Frame Stack')
 const title=el('h2','fs-title','Frame Stack')
 if(experience){dialog.dataset.stackSurface='rear';dialog.dataset.studioLights=String(studioLights)}
 const close=button(experience?'3D view':'Back',()=>onExit('back',id));close.setAttribute('aria-label','Close Frame Stack')
 const actions=el('div','fs-actions');actions.append(close);if(experience)close.dataset.tone='cyan'

 const scene=el('div','fs-scene'),stage=el('div','fs-stage'), planes=el('div','fs-planes')
 stage.append(planes);scene.append(stage);viewport.append(scene);viewport.tabIndex=0
 viewport.setAttribute('role','group');viewport.setAttribute('aria-label','3D frame preview. Drag to rotate or use arrow keys.')
 const chips=el('div','fs-tabs')
 const layers=button('Exploded',()=>switchMode('layers')),capacity=button('Height map',()=>switchMode('capacity')),focus=button('Selected only',()=>{selectedOnly=!selectedOnly;poseCache.clear();draw();controls()})
 chips.append(layers,capacity,focus)
 const cue=el('div','fs-cue','Drag to rotate · pinch or scroll to zoom')
 const viewbar=el('div','fs-viewbar'),reset=button('Orbit reset',()=>{pitchAngle=home.pitch;yaw=home.yaw;zoom=1;poseCamera()}),front=button(experience?'Rear face-on':'Face on',()=>{pitchAngle=0;yaw=face;zoom=1;poseCamera()})
 viewbar.append(reset,front)
 const loading=el('div','fs-load');loading.setAttribute('role','status')
 const visibility={front:true,rear:true,hot:true}
 const legends=el('div','fs-legend')
 for(const [n,c]of [['Front mask','front'],['Rear print','rear'],['Frame strips','hot']]){
  const b=button(n,()=>{visibility[c]=!visibility[c];b.setAttribute('aria-pressed',String(visibility[c]));draw()})
  b.classList.add(c);b.setAttribute('aria-pressed','true');legends.append(b)
 }
 const viewOptions=el('details','fs-view-options')
 const viewSummary=el('summary','work-control','View options')
 viewOptions.append(viewSummary,viewbar)
 viewbar.append(legends,focus)
 const toolbar=el('div','fs-toolbar');toolbar.append(title,chips,viewOptions,actions);header.append(toolbar)
 viewport.classList.add('work-canvas');viewport.append(cue,loading)
 const zone=el('select');zone.setAttribute('aria-label','Inspect zone')
 zone.onchange=()=>select(zone.value)
 const mini=vec('svg',{role:'group','aria-label':'Artwork zone map'});mini.classList.add('fs-map')
 const stats=el('p','fs-stats')
 const track=el('div','fs-track'),frames=el('div','fs-frames work-strip');frames.setAttribute('aria-label','Frame slots')
 const play=button('Play',()=>{if(playing)stop();else if(configured(zz())>1){playing=setInterval(()=>seek((slot+1)%configured(zz()),false),440);controls()}})
 const flip=button('Walk around',()=>onExit('experience',id))
 const edit=button('Edit zone',()=>onExit(id&&!hasFrames?'add':'animate',id));edit.dataset.tone='pink'
 let hasFrames=false
 const spacing=el('input');Object.assign(spacing,{type:'number',min:'.1',max:'200',step:'any',inputMode:'decimal'});spacing.setAttribute('aria-label','Slit spacing in millimeters')
 const form=el('form','fs-spacing'), apply=el('button','work-control','Apply');apply.type='submit'
 const spacingHelp=el('p','fs-caption')
 form.append(label('Slit spacing · mm',spacing),apply)
 form.onsubmit=e=>{e.preventDefault();if(!zz())return;const v=+spacing.value;if(!Number.isFinite(v)||v<Math.max(.1,opt(zz())*1.051)||v>200)return;d.setPitch(id,v)}
 const slider=el('input');Object.assign(slider,{type:'range',min:'0',max:'100',value:String(spread)});slider.setAttribute('aria-label','Explode layers')
 const rangeOut=el('output','',spread+'%');slider.oninput=()=>{spread=+slider.value;preferredSpread=spread;rangeOut.textContent=spread+'%';reposition()}
 const range=label('Explode',slider);range.classList.add('fs-range');range.append(rangeOut)
 const foot=el('footer','fs-footer'),footActions=el('div','fs-actions');if(!experience)footActions.append(flip);footActions.append(edit);foot.append(range,footActions)
 const report=el('div','fs-fit-report')
 const over=button('Find zone',()=>{
  const issues=d.rows.filter(r=>{const x=zoneInfo.get(r.id);return x.placed>x.fit&&d.api.Cq(d.project.settings[r.id],d.project.frameSources||{}).length})
  if(issues.length)select(issues[(issues.findIndex(r=>r.id===id)+1)%issues.length].id)
 })
 const reportText=el('span');report.append(reportText,over)
 const selectBox=el('div','fs-select');selectBox.append(el('h3','','Zone'),zone,mini,report)
 const inspect=el('div','fs-inspect'),progress=el('span','fs-position')
 track.append(el('h3','','Frames'),progress,play)
 const spacingDetails=el('details','fs-measure')
 spacingDetails.append(el('summary','work-control','Slit spacing'),form,spacingHelp)
 inspect.append(stats,track,frames,spacingDetails)
 rail.append(selectBox,inspect)
 const help=el('p','fs-help');header.append(help)
 body.append(viewport,rail);dialog.append(header,body,foot);host.append(dialog)
 function stop(){if(playing)clearInterval(playing);playing=0;play.textContent='Play'}
 function seek(n,pause=true){
  if(pause)stop();slot=clamp(n,0,configured(zz())-1)
  if(mode==='layers'){
   for(const p of planes.querySelectorAll('.fs-pose'))p.classList.toggle('is-slot',+p.dataset.depth===slot+1)
   const rear=planes.querySelector('.fs-rear')
   rear?.querySelector('.fs-strips')?.remove()
   const mark=visibility.rear&&visibility.hot?markers(data?.entries?.get(id)?.[slot]):null
   if(mark){mark.hidden=!spread;rear?.append(mark)}
  }
  controls()
 }
 function select(k){if(id===k)return;id=k;if(selectedOnly)poseCache.clear();markerCache.clear();slot=0;stop();fill();draw()}
 function switchMode(next){if(next==='layers'&&mode==='capacity'&&!spread){spread=70;slider.value='70';rangeOut.textContent='70%'}mode=next;if(next==='capacity')stop();draw();controls()}
 function controls(){
  layers.setAttribute('aria-pressed',String(mode==='layers'));capacity.setAttribute('aria-pressed',String(mode==='capacity'));focus.setAttribute('aria-pressed',String(selectedOnly));focus.hidden=mode!=='layers'
  play.textContent=playing?'Pause':'Play';play.disabled=!id||configured(zz())<2||mode==='capacity'
  for(const b of frames.children)b.setAttribute('aria-pressed',String(+b.dataset.slot===slot))
  progress.textContent=id?(slot+1)+' / '+configured(zz()):'No frames'
  edit.textContent=id?(hasFrames?'Edit zone':'Add frames'):'Go to Create'
  help.textContent=mode==='layers'?(experience?'Rear view · See how the artwork separates into poses.':'Pick a zone and scrub its frames. Drag to inspect how each pose fits between the plates.'):'Taller zones can fit more frames. Check the estimate before adjusting your spacing.'
  dialog.dataset.stackMode=mode
 }
 function fill(){
  const {layout,geo,project,api,rows}=d
  zone.replaceChildren(...rows.map(r=>Object.assign(el('option','',project.settings[r.id].zoneName||r.id),{value:r.id})))
  zone.disabled=!rows.length;if(!rows.length)zone.add(Object.assign(el('option','', 'No active scanimation zones'),{value:''}));zone.value=id||''
  mini.setAttribute('viewBox','0 0 '+layout.totalWidthMm+' '+layout.totalHeightMm);mini.replaceChildren()
  mini.append(vec('rect',{x:0,y:0,width:layout.totalWidthMm,height:layout.totalHeightMm,fill:'#0b1420'}))
  let overCount=0
  for(const r of rows){
   const z=project.settings[r.id],{fit,placed,path}=zoneInfo.get(r.id),q=vec('path',{d:path,'fill-rule':'evenodd',fill:capColor(fit),stroke:r.id===id?'#ffffff':'#18222c','fill-opacity':r.id===id?.82:.39,'stroke-width':r.id===id?2.3:1.1,'data-zone':r.id})
   if(placed>fit&&api.Cq(z,project.frameSources||{}).length)overCount++
   const t=vec('title');t.textContent=(z.zoneName||r.id)+' · '+fit+' fit';q.append(t)
   q.addEventListener('click',()=>select(r.id));mini.append(q)
  }
  report.hidden=!rows.length
  reportText.textContent=rows.length+' '+(rows.length===1?'zone':'zones')+(overCount?' · '+overCount+' over capacity':'')
  over.hidden=!overCount
  const z=zz()
  const src=z?api.Cq(z,project.frameSources||{}):[]
  stats.replaceChildren()
  if(z){
   stats.append(el('strong','',cap(z)+' fit'),el('span','',src.length?configured(z)+' placed':'No frames placed'))
  }else stats.append(el('span','','No zones yet. Add one in Create to inspect its frames here.'))
  hasFrames=src.length>0
  track.hidden=!hasFrames;frames.hidden=!hasFrames
  stats.dataset.over=String(!!z&&configured(z)>cap(z));stats.title=z?.zoneId?.startsWith('photo-zone-')?'Fit estimate = pitch ÷ (opening + 0.05 mm clearance), as in Create. Not a material guarantee.':'Fit estimate = slit pitch ÷ effective opening. It is not a material or print guarantee.'
  frames.replaceChildren(...Array.from({length:z?configured(z):0},(_,i)=>{
    const b=button('',()=>seek(i)),img=src[i%src.length]
    if(img){const image=el('img');image.src=img;image.loading='lazy';image.alt='';b.append(image)}
    b.append(el('span','',String(i+1)));b.dataset.slot=String(i);b.setAttribute('aria-label','Inspect frame '+(i+1));return b
  }))
  const fixed=!!id&&(id.startsWith('halftone-')||d.project.svgContent.includes('data-inthebox-halftone-zones="true"'))
  form.hidden=!z||fixed||z.isStatic
  spacingDetails.hidden=!z;spacingDetails.open=!!z&&mode==='capacity'&&!fixed&&!z.isStatic
  if(z){spacing.value=Number(api.Xs(z).toFixed(4));spacing.min=String(Math.max(.1,Math.ceil(opt(z)*1051)/1000))}
  spacingHelp.textContent=fixed?'Set halftone spacing in Create → Line Halftone. The cut mask and fit stay in sync.':z?'Fit is geometric, not a print guarantee. Changing spacing leaves your poses in place.':''
  controls()
 }
 function shapeSvg(keep,fillAlpha=.15){
  const {layout,geo,project,api,rows}=d
  const svg=vec('svg',{viewBox:'0 0 '+layout.totalWidthMm+' '+layout.totalHeightMm,preserveAspectRatio:'none','aria-hidden':'true'})
  for(const r of rows)if(keep(r.id,project.settings[r.id])){
   const selected=r.id===id,{fit,path}=zoneInfo.get(r.id),c=selected?'#f8ffff':capColor(fit)
   svg.append(vec('path',{d:path,'fill-rule':'evenodd',fill:c,'fill-opacity':fillAlpha,stroke:c,'stroke-width':selected?1.0:.36}))
  }
  return svg
 }
 function plate(kind,depth,...children){const p=el('div','fs-plane '+kind);p.dataset.depth=depth;p.append(...children.filter(Boolean));planes.append(p);return p}
 function draw(){
  planes.replaceChildren()
  const mask=visibility.front?data?.mask:null,rear=visibility.rear?data?.rear:null
  // The same front and rear canvases used for fabrication, not mock textures.
  if(visibility.front)plate('fs-mask',0,mask)
  if(visibility.rear)plate('fs-rear',-1,rear,mode==='layers'&&visibility.hot?markers(data?.entries?.get(id)?.[slot]):null)
  if(mode==='layers'){
   const n=Math.max(0,...d.rows.filter(r=>!selectedOnly||r.id===id).map(r=>configured(d.project.settings[r.id])))
   for(let i=0;i<n;i++){
    const keep=(k,z)=>(!selectedOnly||k===id)&&configured(z)>i
    const p=plate('fs-pose'+(i===slot?' is-slot':''),i+1,poseCanvas(i),shapeSvg(keep,i===slot?.13:.035))
    p.style.setProperty('--ghost',i===slot?'1':'.57')
   }
  }else{
   const n=Math.max(0,...[...zoneInfo.values()].map(x=>x.fit))
   for(let i=1;i<=n;i++)plate('fs-height',i,shapeSvg(k=>zoneInfo.get(k).fit>=i,i===1?.19:.09))
  }
  reposition()
 }
 function markers(entry){
  if(!entry?.bands?.length||!data?.rear)return null
  if(markerCache.has(entry))return markerCache.get(entry)
  const {api,layout}=d,got=data.rear,node=canvas(got.width,got.height),ctx=node.getContext('2d'),p=data.pixels
  ctx.fillStyle='rgba(255,197,75,.66)'
  if(entry.spill){const a=layout.artRectMm;ctx.beginPath();ctx.rect(a.x*p,a.y*p,a.width*p,a.height*p)}
  else api.beginZone(ctx,entry.zone,p)
  ctx.clip('evenodd');ctx.beginPath()
  for(const band of entry.bands)api.traceBand(ctx,band,p)
  ctx.fill()
  node.classList.add('fs-strips');node.setAttribute('aria-label','Rear strips for selected frame')
  markerCache.set(entry,node)
  if(markerCache.size>2)markerCache.delete(markerCache.keys().next().value)
  return node
 }
 function poseCanvas(i){
  if(!data?.entries)return null
  if(poseCache.has(i))return poseCache.get(i)
  const {layout,api}=d,s=500/Math.max(layout.totalWidthMm,layout.totalHeightMm)
  const node=canvas(layout.totalWidthMm*s,layout.totalHeightMm*s),ctx=node.getContext('2d')
  for(const [k,items] of data.entries){
   if(selectedOnly&&k!==id)continue
   const a=items[i];if(!a||(!a.frame&&!a.placeholder))continue
   ctx.save()
   if(a.spill){const r=layout.artRectMm;ctx.beginPath();ctx.rect(r.x*s,r.y*s,r.width*s,r.height*s)}
   else api.beginZone(ctx,a.zone,s)
   ctx.clip('evenodd')
   if(a.frame){
    const v=a.placement;ctx.globalAlpha=v.opacity;ctx.translate(v.centerXMm*s,v.centerYMm*s);ctx.rotate(v.rotationDeg*Math.PI/180)
    ctx.drawImage(a.frame,-v.widthMm*s/2,-v.heightMm*s/2,v.widthMm*s,v.heightMm*s)
   }else{ctx.fillStyle=a.placeholder;ctx.fillRect(0,0,node.width,node.height)}
   ctx.restore()
  }
  poseCache.set(i,node)
  return node
 }
 function reposition(){
  const px=w/d.layout.totalWidthMm,real=(d.project.printSpec.plateGapMm??0)*px
  const depth=spread/100,sz=Math.min(w,h),first=compact?0:mode==='capacity'?Math.max(.28,depth)*6:depth*33
  for(const p of planes.children){
   const z=+p.dataset.depth
   p.hidden=z>0&&mode==='layers'&&spread===0&&!experience
   // More capacity always means a taller section; exploded lift is inspection-only.
   const factor=Math.min(first,sz*.54/Math.max(1,planes.children.length-2))
   // Positive inspection depth points away from the viewer-facing mask.
   p.style.transform='translateZ('+ ((experience?-1:1)*(z===0?0:z<0?real+depth*sz*.07:real+depth*sz*.07+z*factor)) +'px)'
  }
  const marker=planes.querySelector('.fs-strips');if(marker)marker.hidden=spread===0;viewport.dataset.mode=mode;viewport.dataset.flat=String(spread===0&&mode==='layers');viewport.dataset.compact=String(compact)
  if(!busy){const message=mode==='capacity'?'Height = estimated frame capacity':spread===0?'Assembled layers · physical gap shown':'Exploded for inspection · not to scale';if(loading.textContent!==message)loading.textContent=message}
  poseCamera()
 }
 const poseCamera=paintOncePerFrame(()=>{stage.style.transform='scale('+zoom+') rotateX('+pitchAngle+'deg) rotateY('+yaw+'deg)'})
 function measure(){
  const ratio=d.layout.totalWidthMm/d.layout.totalHeightMm
  // Layout dimensions stay correct even while the parent face is turning.
  w=Math.max(1,Math.min(viewport.clientWidth*.72,viewport.clientHeight*.72*ratio));h=w/ratio
  stage.style.width=w+'px';stage.style.height=h+'px';reposition()
 }
 async function render(){
  const version=++run,now=d;busy=true;loading.textContent='Rendering the plates and poses…'
  const entries=new Map(),pixels=Math.min(16,1450/Math.max(now.layout.totalWidthMm,now.layout.totalHeightMm))
  try{
   const result=await now.api.PA({...now.project,printSpec:{...now.project.printSpec,includeRegistrationMarks:false}},pixels,undefined,e=>{
    if(!entries.has(e.id))entries.set(e.id,[])
    entries.get(e.id)[e.slot]=e
   })
   if(version!==run||closed)return
   result.top.setAttribute('aria-label','Front mask')
   result.rear?.setAttribute('aria-label','Interleaved rear print')
   data={mask:result.top,rear:result.rear,entries,pixels};busy=false;draw();ready()
  }catch(e){if(version===run&&!closed){busy=false;loading.textContent='Could not render plates: '+e.message;ready()}}
 }
 function update(next){
  const changed=signature(next)!==sig
  d=next;sig=signature(d);history.set(projectKey(),sig);indexZones();poseCache.clear();markerCache.clear()
  if(!d.rows.some(r=>r.id===id))id=d.rows[0]?.id
  slot=Math.min(slot,configured(zz())-1)
  if(changed){mode='capacity';spread=0;slider.value='0';rangeOut.textContent='0%';pitchAngle=experience?42:45;yaw=experience?155:-25;stop()}
  data=null;fill();measure();draw();render()
 }
 function pinchDistance(){const [a,b]=points.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0}
 viewport.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,summary,select,input')||e.button!==0||points.size>=2)return
  viewport.focus({preventScroll:true});viewport.setPointerCapture(e.pointerId)
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
 })
 viewport.addEventListener('pointermove',e=>{
  const old=points.get(e.pointerId);if(!old)return
  const gap=pinchDistance();points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(gap>2){zoom=clamp(zoom*pinchDistance()/gap,.45,2.8)}
  else if(points.size===1){yaw=(yaw+(e.clientX-old.x)*.36)%360;pitchAngle=clamp(pitchAngle-(e.clientY-old.y)*.35,-86,86)}
  poseCamera()
 })
 for(const name of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(name,e=>points.delete(e.pointerId))
 viewport.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.45,2.8);poseCamera()},{passive:false})
 viewport.addEventListener('keydown',e=>{
  if(e.target!==viewport)return
  const turn={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowDown:[0,8],ArrowUp:[0,-8]}[e.key];if(!turn)return
  e.preventDefault();yaw+=turn[0];pitchAngle=clamp(pitchAngle+turn[1],-86,86);poseCamera()
 })
 const observe=new ResizeObserver(measure);observe.observe(viewport)
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();if(viewOptions.open){viewOptions.open=false;viewSummary.focus()}else onExit('back',id)}})
 function dispose(){if(closed)return;closed=true;stop();run++;poseCamera.clear();observe.disconnect();dialog.remove();poseCache.clear();markerCache.clear();data=null}
 fill();measure();draw();render();if(!experience)close.focus({preventScroll:true})
 function setExploded(expanded){
  if(!experience||closed)return
  compact=!expanded
  if(!expanded){preferredSpread=spread||preferredSpread;stop()}
  spread=expanded?preferredSpread:0
  slider.value=String(spread);rangeOut.textContent=spread+'%'
  viewport.dataset.depthMotion='true'
  reposition();controls()
 }
 return {update,dispose,setExploded}
}
