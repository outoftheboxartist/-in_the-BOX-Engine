import {safeRegionKey} from './import-session.mjs?v=100'
import {colorOutline} from '../trace-registration/trace-registration.js'
import {fitFrames} from './math.mjs?v=95'
import {zoneOverlap} from './directional.mjs?v=95'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const fmt=n=>String(+n.toFixed(5))
const dataURL=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/
export function outlineD(rings,sx=1,sy=1){return rings.map(r=>r.map(([x,y],i)=>(i?'L ':'M ')+fmt(x*sx)+' '+fmt(y*sy)).join(' ')+' Z').join(' ')}
export function photoSettings(zone){const angle=((zone.angle-90)%360+360)%360,a=angle*Math.PI/180;return{frameCount:zone.frames,windowWidth:zone.opening,slitPitchMm:zone.pitch,revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)},phase:0,isStatic:false,sourceId:null,lockToCommonAnchor:true}}
export function makePhotoMaskProject({options:o,front,photoRegions,copyColor=true,name,basePrint={},gap=15,distance=600,importSession}){
 if(!dataURL.test(front))throw Error('Missing photo artwork.')
 const W=o.width,H=o.height;if(![W,H].every(x=>Number.isFinite(x)&&x>0))throw Error('Invalid photo dimensions.')
 if(!photoRegions?.length)throw Error('Add at least one optical region.')
 const zones=[],settings={},paths=[]
 const image=(attr,display='')=>'<image '+attr+'="true" '+display+' href="'+front+'" x="0" y="0" width="'+W+'" height="'+H+'" pointer-events="none" preserveAspectRatio="none"/>'
 const session=importSession&&/^[A-Za-z0-9_-]{1,80}$/.test(importSession)?importSession:null;const xml=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="100%" height="100%" data-editor-layout="sheet" data-inthebox-photo-mask="true"'+(session?' data-import-session="'+session+'"':'')+'>']
 if(copyColor)xml.push(image('data-editor-rear-art','display="none"'))
 xml.push(image('data-inthebox-mask-art'))
 for(const [index,z] of photoRegions.entries()){
  if(!/^[MLZ0-9. -]+$/.test(z.d)||!Number.isInteger(z.frames)||z.frames<2||z.frames>12||!Number.isFinite(z.angle)||!(z.pitch>0&&z.opening>0&&fitFrames(z.pitch,z.opening,.05)>=z.frames))throw Error('A region has incompatible slit spacing or frame count.')
  const key=session&&z.key?safeRegionKey(z.key):String(index+1),id='photo-zone-'+key,title='Photo region '+(index+1),opt=photoSettings(z)
  zones.push({id,originalId:id,tagName:'path',defaultName:title})
  settings[id]={zoneId:id,originalId:id,tagName:'path',zoneName:title,...opt,zOrder:index,notes:'Photo mask · original color on opaque front · '+(copyColor?'registered source color on rear':'empty rear')+' · cut openings only.'}
  const cfg=z.traceConfig,seed=z.traceSeed,anchor=z.anchor,hex=z.color
  const metadata=(cfg&&[cfg.tolerance,cfg.detail,cfg.smoothing,cfg.noise].every(Number.isFinite)?' data-trace-config="'+[cfg.tolerance,cfg.detail,cfg.smoothing,cfg.noise].join('|')+'"':'')+(seed?.length===2&&seed.every(Number.isFinite)?' data-trace-seed="'+seed.join(' ')+'"':'')+(anchor?.length===2&&anchor.every(Number.isFinite)?' data-trace-anchor="'+anchor.join(' ')+'"':'')+(/^#[0-9a-f]{6}$/i.test(hex||'')?' data-trace-color="'+hex+'"':'')
  xml.push('<path id="'+id+'"'+metadata+' data-zone-id="'+id+'" data-trace-outline="true" fill="#141419" fill-opacity="0" fill-rule="evenodd" clip-rule="evenodd" pointer-events="all" d="'+z.d+'"/>')
  const len=z.pitch*distance/gap,dx=opt.revealDirection.dx,dy=opt.revealDirection.dy
  paths.push({id:'photo-walk-'+key,name:title+' · one cycle',preset:'custom',viewingDistanceMm:distance,waypoints:[{xMm:-dx*len/2,yMm:-dy*len/2},{xMm:dx*len/2,yMm:dy*len/2}]})
 }
 xml.push('</svg>')
 const svg=xml.join('')
 return {schemaVersion:'2.0',projectName:(name||'Untitled')+' · Photo Mask',fileName:'photo-mask.svg',svgContent:svg,originalSvgContent:svg,zones,settings,frameSources:{},commonAnchor:{x:W/2,y:H/2},updatedAt:new Date().toISOString(),printSpec:{...basePrint,frontSurface:undefined,widthMm:W,heightMm:H,marginMm:0,paperColor:'#07090d',plateGapMm:gap,calibrationDistanceMm:distance,registerRearArtwork:true},gridPose3D:{gapMm:gap,shiftXMm:0,shiftYMm:0,tiltXDeg:0,tiltYDeg:0,twistZDeg:0},viewerPaths:paths}
}
const el=(tag,attrs={},text='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=text;return e}
const button=(text,fn,attrs={})=>{const b=el('button',{type:'button',...attrs},text);b.onclick=fn;return b}
const check=(label,value)=>{const l=el('label',{class:'itb-hf-check'}),b=el('input',{type:'checkbox'});b.checked=value;l.append(b,document.createTextNode(label));return [l,b]}
const defaults=()=>({angle:90,pitch:3.6,frames:4,opening:.7})
export function createPhotoMaskPanel({apply,hasArtwork}){
 const panel=el('section',{class:'itb-hf-preview itb-photo-mask','aria-label':'Photo mask studio'})
 const heading=el('div',{class:'itb-photo-heading'});heading.append(el('h3',{},'Cut optical windows into the photo'),el('small',{},'Select a color island or outline an area, then set its optics.'))
 const modes=el('div',{class:'itb-hf-toolbar'}),tools=el('div',{class:'itb-hf-toolbar'}),canvas=el('canvas',{role:'img','aria-label':'Photo and optical windows'}),msg=el('p',{role:'status',class:'itb-hf-note'},'Choose a reference image first.')
 let source=null,opts=null,name='',key=null,frontFactory=null,regions=[],draft=null,selected=-1,vertices=[],tool='color',view='slits',busy=false
 const views={}
 for(const [id,label] of [['source','Original'],['slits','Cut mask'],['home','Home match']]){views[id]=button(label,()=>{view=id;if(id==='home')guides.checked=false;render()},{'aria-pressed':String(id===view)});modes.append(views[id])}
 const [guidesLabel,guides]=check('Show boundaries',true);guides.onchange=render;modes.append(guidesLabel)
 const choose=button('Pick color',()=>{tool='color';vertices=[];render()},{'aria-pressed':'true'})
 const outline=button('Draw boundary',()=>{tool='outline';vertices=[];draft=null;selected=-1;render()},{'aria-pressed':'false'})
 const close=button('Close boundary',()=>{if(vertices.length<3)return;try{const d=outlineD([vertices]);if(zoneOverlap(d,d)===false)throw Error('Draw a closed area.');draft={...defaults(),d};selected=-1;vertices=[];render();say('Boundary selected. Adjust optics and add region.')}catch(e){say(e.message)}})
 const undo=button('Undo point',()=>{vertices.pop();render()})
 tools.append(choose,outline,close,undo)
 const tol=el('input',{type:'range',min:10,max:180,step:2,value:48,'aria-label':'Color tolerance'})
 const tolerance=el('label',{},'Color tolerance');tolerance.append(tol)
 const select=el('select',{'aria-label':'Photo regions'});select.onchange=()=>{selected=+select.value;draft=null;vertices=[];render()}
 const controls=el('div',{class:'itb-photo-controls'}),fields={}
 const editing=()=>draft||(selected>=0?regions[selected]:null)
 function change(k,v){
  const z=editing();if(!z)return;
  z[k]=v
  if(k==='pitch'||k==='frames')z.opening=+(z.pitch/z.frames*.78).toFixed(2)
  z.opening=clamp(z.opening,.05,Math.max(.05,z.pitch/z.frames-.05))
  render()
 }
 for(const [k,label,min,max,step] of [['angle','Line angle (°)',0,179,1],['pitch','Pitch (mm)',.6,25,.05],['frames','Frames',2,12,1],['opening','Opening (mm)',.05,10,.01]]){
  const wrap=el('label',{},label),row=el('div',{class:'itb-hf-field'}),range=el('input',{type:'range',min,max,step,'aria-label':label+' slider'}),number=el('input',{type:'number',min,max,step,'aria-label':label,inputmode:'decimal'})
  fields[k]={range,number,wrap}
  range.oninput=()=>change(k,+range.value)
  number.onchange=()=>change(k,clamp(+number.value,min,max))
  row.append(range,number);wrap.append(row);controls.append(wrap)
 }
 const badge=el('p',{class:'itb-photo-readout','aria-live':'polite'})
 const [copyLabel,copy]=check('Copy front colors to rear',true);copy.onchange=render
 const commit=button('Add region',()=>{try{commitDraft();say('Region added. Select another area or edit an existing one.')}catch(e){say(e.message)}},{class:'itb-hf-primary itb-photo-commit'})
 const remove=button('Remove region',()=>{if(draft)draft=null;else if(selected>=0)regions.splice(selected,1);selected=-1;render()})
 const applyButton=button('Add to Canvas',async()=>{
  if(busy||!source)return
  try{
   if(draft)commitDraft()
   if(!regions.length)throw Error('Add a color region or drawn boundary first.')
   busy=true;render();say('Creating a calibrated photo mask…')
   await apply({photoRegions:regions.map(z=>({...z})),copyColor:copy.checked,options:opts,front:frontFactory(),name})
  }catch(e){say(e.message||'Could not add photo mask.')}finally{busy=false;render()}
 },{class:'itb-hf-primary itb-photo-apply'})
 const hint=el('small',{},hasArtwork?'Current work is backed up to Project Library before the new photo sheet opens.':'The transparent slits use the existing engine. Draw or import frames in Animate next.')
 const actions=el('div',{class:'itb-hf-toolbar'});actions.append(commit,remove)
 const info=el('div',{class:'itb-photo-finish'});info.append(copyLabel,applyButton,hint)
 panel.append(heading,modes,tools,canvas,msg,tolerance,select,controls,badge,actions,info)
 function say(t){msg.textContent=t}
 function commitDraft(){
  if(!draft)return
  if(regions.length>=64)throw Error('This sheet supports up to 64 selected regions.')
  if(regions.some(z=>zoneOverlap(z.d,draft.d)))throw Error('Regions overlap. Draw a smaller boundary or remove the existing region.')
  selected=regions.length;regions.push(draft);draft=null;render()
 }
 function xy(e){const b=canvas.getBoundingClientRect();return [clamp((e.clientX-b.left)/b.width*opts.width,0,opts.width),clamp((e.clientY-b.top)/b.height*opts.height,0,opts.height)]}
 canvas.onclick=e=>{
  if(!source)return;const p=xy(e),ctx=canvas.getContext('2d')
  if(tool==='outline'){vertices.push(p);render();say(vertices.length<3?'Tap at least three boundary points.':'Tap more points or Close boundary.');return}
  const hit=regions.findIndex(z=>{ctx.save();ctx.resetTransform();const found=ctx.isPointInPath(new Path2D(z.d),p[0],p[1],'evenodd');ctx.restore();return found})
  if(hit>=0){selected=hit;draft=null;render();say('Region '+(hit+1)+' selected. Change its direction or spacing.');return}
  const w=source.width,h=source.height,x=clamp(Math.floor(p[0]/opts.width*w),0,w-1),y=clamp(Math.floor(p[1]/opts.height*h),0,h-1)
  const pixels=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,j=(x+y*w)*4
  const trace=colorOutline(pixels,w,h,x,y,{r:pixels[j],g:pixels[j+1],b:pixels[j+2]},+tol.value,null,1.2)
  if(!trace||trace.islandPixelIndices.length<8){say('This color island is too small. Increase tolerance or draw a boundary.');return}
  try{const d=outlineD(trace.rings,opts.width/w,opts.height/h);if(regions.some(z=>zoneOverlap(z.d,d))){say('The color island crosses an existing region. Try a lower tolerance or draw a boundary.');return}draft={...defaults(),d};selected=-1;render();say('Color region selected. Set its optics, then Add region.')}
  catch(err){say(err.message)}
 }
 function cut(ctx,z){
  ctx.save();ctx.clip(new Path2D(z.d),'evenodd');ctx.globalCompositeOperation='destination-out';ctx.strokeStyle='#000';ctx.lineWidth=z.opening
  const a=z.angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),nx=Math.sin(a),ny=-Math.cos(a),span=Math.hypot(opts.width,opts.height),W=opts.width/2,H=opts.height/2
  ctx.beginPath();for(let n=-Math.ceil(span/z.pitch);n<=Math.ceil(span/z.pitch);n++){const x=W+nx*n*z.pitch,y=H+ny*n*z.pitch;ctx.moveTo(x-ux*span,y-uy*span);ctx.lineTo(x+ux*span,y+uy*span)}ctx.stroke();ctx.restore()
 }
 function render(){
  const z=editing(),all=draft?[...regions,draft]:regions
  for(const [k,b] of Object.entries(views))b.setAttribute('aria-pressed',String(k===view))
  choose.setAttribute('aria-pressed',String(tool==='color'));outline.setAttribute('aria-pressed',String(tool==='outline'))
  tolerance.hidden=tool!=='color';close.hidden=undo.hidden=tool!=='outline';close.disabled=vertices.length<3;undo.disabled=!vertices.length
  canvas.hidden=!source;tools.hidden=!source;select.hidden=!source;controls.hidden=!z;actions.hidden=!z;badge.hidden=!z;info.hidden=!source
  commit.hidden=!draft;remove.textContent=draft?'Discard selection':'Remove region'
  select.replaceChildren(el('option',{value:-1},draft?'New selection':'Select a saved region'),...regions.map((r,i)=>el('option',{value:i},'Region '+(i+1)+' · '+r.angle+'° · '+r.frames+' frames')));select.value=String(selected)
  for(const [k,f] of Object.entries(fields)){if(!z)break;const max=k==='opening'?Math.max(.05,z.pitch/z.frames-.05):null;if(max!==null)f.range.max=f.number.max=max;f.range.value=f.number.value=String(z[k])}
  if(z)badge.textContent=fmt(z.opening)+' mm open · '+fmt(z.pitch/z.frames)+' mm per slot · '+fitFrames(z.pitch,z.opening,.05)+' geometric slots (estimate)'
  applyButton.disabled=busy||!source||(!regions.length&&!draft)
  if(!source)return
  const scale=1100/Math.max(opts.width,opts.height);canvas.width=Math.round(opts.width*scale);canvas.height=Math.round(opts.height*scale)
  const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,canvas.width,canvas.height);ctx.scale(canvas.width/opts.width,canvas.height/opts.height)
  if(view!=='source'&&!(view==='home'&&copy.checked))for(const r of all)cut(ctx,r)
  if(view==='home'&&!copy.checked){ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#07090d';ctx.fillRect(0,0,opts.width,opts.height);ctx.restore()}
  if(guides.checked){ctx.lineWidth=Math.max(opts.width,opts.height)/450;for(const [i,r] of all.entries()){ctx.strokeStyle=r===z?'#00f0ff':'#ff79b5';ctx.stroke(new Path2D(r.d));}}
  if(vertices.length){ctx.beginPath();vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle='#00f0ff';ctx.lineWidth=Math.max(opts.width,opts.height)/320;ctx.stroke();for(const [x,y] of vertices){ctx.beginPath();ctx.arc(x,y,ctx.lineWidth*1.6,0,Math.PI*2);ctx.fillStyle='#00f0ff';ctx.fill()}}
 }
 return {panel,setSource(c,o,n,k,f){if(k!==key){regions=[];draft=null;vertices=[];selected=-1;key=k;say('Tap a color island or draw a boundary.')}source=c;opts={...o};name=n;frontFactory=f;render()},reset(){source=null;key=null;render()},render}
}
