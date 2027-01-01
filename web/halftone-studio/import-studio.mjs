import {doubleTap} from "../workbench-live/quick-optics.mjs?v=111";
import {draftWriter,readCreateDraft,sourceBlob} from './create-draft.mjs?v=110'
import {precisionTrace} from './precision-trace.mjs?v=100'
import {cropTransform,cropRegions,paintCroppedImage} from './recrop.mjs?v=100'
import {stageZones,asPhotoRegions} from './staged-zones.mjs?v=102'
import {preferSourceHit,regionArea,resolveNested} from './nested-regions.mjs?v=101'
import {sessionFromSvg,sessionZoneId} from './import-session.mjs?v=100'
import {anchoredZoom,constrain,toWorld,distance,midpoint,ZOOM_MAX} from './linked-zoom.mjs?v=97'
import {createPhysicalGauge} from './physical-gauge.mjs?v=105'
import {autoColorRegions,colorOutline} from '../trace-registration/trace-registration.js?v=96b'
import {outlineD} from './photo-mask.mjs?v=95'
import {fitFrames} from './math.mjs?v=95'
import {zoneOverlap} from './directional.mjs?v=95'
import {directionDial,normalizeDirection} from './direction-dial.mjs?v=96'
import {imageBox} from './regions.mjs'
let active
export const closeImportForRecovery=()=>{const host=active;if(host){host._close?.(true);return host._finished}}
const el=(tag,attrs={},txt='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=txt;return e}
const btn=(text,fn,attrs={})=>{const e=el('button',{type:'button',...attrs},text);e.onclick=fn;return e}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const defaults=()=>({angle:90,pitch:3.6,frames:4,opening:.7})
export function openImportStudio({widthMm=203.2,heightMm=254,onAddToCanvas,artLayers=[],hasArtwork=false,initialMode='photo',onLegacy,initialSource,initialProject,initialArtwork,onHalftone,getCurrentProject,switchingSource=false,photoSession=null,recoveryDraft=null}={}){
 if(active){if(active._canResume?.()&&!switchingSource&&!recoveryDraft){active._resume?.();return}if(!active._close?.())return}
 if(!document.querySelector('[data-import-style]'))document.head.append(el('link',{rel:'stylesheet',href:new URL('./import-studio.css?v=115',import.meta.url),'data-import-style':''}))
 const host=el('section',{class:'itb-import-workspace','aria-label':'Image trace workspace'});active=host;const initialContext=getCurrentProject?.();let sessionId=initialArtwork?.session||crypto.randomUUID(),publishedSignature=null,reopening=!!initialArtwork?.safePhoto,copyChanged=false,sourceRecord=null,restoring=false,dirty=false;
 const header=document.querySelector('[data-workbench-header]'),prior=document.activeElement
 const root=el('div',{class:'itb-import-inner'}),sourceRow=el('div',{class:'itb-im-source'}),filename=el('span',{},'Choose an image'),picker=el('input',{type:'file',accept:'image/png,image/jpeg,image/webp,image/bmp,image/gif,image/svg+xml','aria-label':'Select image file'});picker.hidden=true
 let W=+widthMm||203.2,H=+heightMm||254,src=null,original=null,sourceName='',seq=0,timer=0,items=[],selected=new Set(),staged=new Map(),partition=0,mode=initialMode==='color'?'pick':'auto',view='compare',multi=false,points=[],zoom=1,panX=0,panY=0,opening=false,sourcePixels=null,showAdvanced=false,busy=false,closed=false,cropping=false,cropCount=0,cropNotice='',precisionRaster=null,regionTimer=0,regionJob=null,retarget=false
 const compare=btn('Compare',()=>{view=view==='compare'?'optics':'compare';render()},{'aria-pressed':'true'})
 const replace=btn('Select file',()=>{if(!staged.size||window.confirm('Replace image and discard the added regions?'))picker.click()},{class:'itb-im-replace'})
 const back=btn('Cancel',()=>close(),{class:'itb-im-cancel'})
 const kind=el('select',{'aria-label':'Artwork output'});[['photo','Front photo'],['vector','Traced art + curves'],['shapes','Shapes only']].forEach(([v,l])=>kind.append(el('option',{value:v},l)));kind.onchange=render
 const savedStatus=el('small',{class:'itb-draft-status',role:'status'},'');sourceRow.append(el('span',{class:'itb-im-icon','aria-hidden':'true'},'◫'),filename,savedStatus,back,picker)
 function loadSample(which='circle'){const circle=which==='circle';W=circle?190.5:203.2;H=circle?241.3:254;width.value=W/25.4;height.value=H/25.4;return decode(new URL(circle?'./living-circle.png':'./cell-symphony.png',import.meta.url).href,circle?'The Living Circle':'Cell Symphony')}
 const workflow=el('div',{class:'itb-im-workflow','aria-label':'Create mode'}),regular=btn('Optical regions',()=>{if(src)say('Tap a color region or draw a boundary. Each zone has its own grid.')},{'aria-pressed':'true'}),halftone=btn('Line halftone',()=>{
  if(!original){say('Choose an image first.');return}
  const c=el('canvas'),scale=1600/Math.max(W,H);c.width=Math.round(W*scale);c.height=Math.round(H*scale);const ctx=c.getContext('2d'),box=imageBox(c.width,c.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0});
  ctx.fillStyle='#08090c';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(original,box.x,box.y,box.width,box.height)
  suspend();if(onHalftone)onHalftone({source:c.toDataURL('image/png'),sameSource:true,photoSession:sessionId,name:sourceName,width:W,height:H,onClose:()=>{if(!closed&&canResume())resume()}});else{resume();say('Open Line halftone from Create.')}
 },{'aria-pressed':'false'});workflow.append(replace,regular,halftone)
 const sourceControls=el('div',{class:'itb-im-source-controls'}),sample=btn('Try Living Circle',()=>loadSample('circle'))
 const more=el('select',{'aria-label':'Other import tools'});[['','Other tools',''],['reference','Image / GIF reference'],['ruler','Screen ruler / cut limit'],['bw','Legacy B&W trace'],['color','Legacy color trace']].forEach(([v,l])=>more.append(el('option',{value:v},l)));more.onchange=()=>{const m=more.value;if(m==='ruler'){more.value='';gauge.openCalibration();return}if(m&&close()){onLegacy?.(m)}else more.value=''}
 sourceControls.append(kind,compare,more)
 const gauge=createPhysicalGauge({onLimitChange:renderCanvas}),gallery=el('div',{class:'itb-im-gallery'}),left=el('figure'),right=el('figure'),originalCaption=el('figcaption',{},'ORIGINAL'),traceCaption=el('figcaption',{},'TRACE'),a=el('canvas',{'aria-label':'Original image preview',tabindex:'0'}),b=el('canvas',{'aria-label':'Trace and optical preview',tabindex:'0'}),empty=el('div',{class:'itb-im-empty'})
 empty.append(el('div',{class:'itb-im-empty-icon'},'◫'),el('strong',{},'Start with an image'),el('small',{},'Trace one region or a whole image. Then turn the selected shapes into optical windows.'),btn('Select file',()=>picker.click(),{class:'itb-im-primary'}),sample)
 left.append(originalCaption,a);right.append(traceCaption,b);gallery.append(left,right,empty,gauge.wrap)
 const selectionRow=el('div',{class:'itb-im-selection'}),message=el('span',{role:'status',class:'itb-im-status'},'Select an image'),counter=el('strong',{},'0 selected'),zoomOut=btn('−',()=>{zoomBy(1/1.3)},{'aria-label':'Zoom out'}),zoomIn=btn('+',()=>{zoomBy(1.3)},{'aria-label':'Zoom in'}),home=btn('Fit',()=>{zoom=1;panX=panY=0;renderCanvas()});const recrop=btn('Recrop',cropCurrentView,{class:'itb-im-recrop','aria-label':'Recrop image to current canvas view',title:'Crop the source to the current linked zoom and pan; then reset zoom'});selectionRow.append(recrop,message,zoomOut,zoomIn,home,counter)
 const segmented=el('div',{class:'itb-im-segmented'}),modeBtns={}
 for(const [m,l] of [['auto','Auto trace'],['pick','Pick region'],['draw','Draw'],['edit','Edit added']]){modeBtns[m]=btn(l,()=>{mode=m;points=[];if(m==='auto'||m==='draw')view='compare';render();if(m==='auto'&&!items.length&&src)trace()},{'aria-pressed':String(mode===m)});segmented.append(modeBtns[m])}
 const dock=el('div',{class:'itb-im-dock'}),traceControls=el('div',{class:'itb-im-trace-controls'}),optics=el('div',{class:'itb-im-optics'}),advanced=el('div',{class:'itb-im-advanced'}),advancedToggle=btn('Advanced trace',()=>{showAdvanced=!showAdvanced;render()},{'aria-expanded':'false'}),tools=el('div',{class:'itb-im-tools'})
 const multiBtn=btn('Multi',()=>{multi=!multi;render()},{'aria-pressed':'false'}),selectAll=btn('Select all',()=>{selected=new Set(items.filter(z=>!z.hidden).slice(0,64).map(z=>z.id));render()})
 const edit=btn('Optics',()=>{view=view==='optics'?'compare':'optics';render()},{'aria-pressed':'false'})
 const clear=btn('Clear',()=>{selected.clear();render()},{'aria-label':'Clear selection'});const quick=el('div',{class:'itb-im-quick'});quick.hidden=true;selectionRow.append(quick)
 const closeOutline=btn('Close shape',()=>{if(points.length<3)return;try{const d=outlineD([points]);if(!zoneOverlap(d,d))throw Error('Outline must enclose an area.');addItem(d,'#39c9e8');points=[];render()}catch(e){say(e.message)}}),undoPoint=btn('Undo point',()=>{points.pop();render()})
 const deselect=btn('Clear selection',()=>{selected.clear();say(staged.size+' added · tap another region');render()},{class:'itb-im-deselect'});const remove=btn('Remove added',()=>{for(const id of selected)staged.delete(id);selected.clear();say('Zone removed from working mask');render()},{'aria-label':'Remove selected added zones'});tools.append(multiBtn,selectAll,clear,closeOutline,undoPoint)
 const regionControls=el('section',{class:'itb-im-region-controls','aria-label':'Selected region settings',tabindex:'0'}),opticsTitle=el('div',{class:'itb-im-section-label'},'Optical settings'),boundaryTitle=el('div',{class:'itb-im-section-label itb-im-boundary-title'},'Boundary refinement')
 const precision=el('div',{class:'itb-im-precision','aria-label':'Selected region precision trace'}),seedBar=el('div',{class:'itb-im-seed'}),seedChip=el('span',{class:'itb-im-seed-chip','aria-hidden':'true'}),seedInfo=el('small',{},'Source color'),retargetBtn=btn('Resample color',()=>{retarget=true;say('Tap either image to choose a new color for this region');render()},{'aria-pressed':'false'});seedBar.append(seedChip,seedInfo,retargetBtn);precision.append(seedBar)
 const fields={}
 function slider(parent,key,label,min,max,step,initial,handler,withDial=false){
  const row=el('div',{class:'itb-im-field'}),lab=el('label',{for:'itb-im-'+key},label),range=el('input',{id:'itb-im-'+key,type:'range',min,max,step,value:initial,'aria-label':label+' slider'}),num=el('input',{type:'number',min,max,step,value:initial,'aria-label':label,inputmode:'decimal'})
  fields[key]={range,num,row};row.append(lab)
  if(withDial){const dia=directionDial({get:()=>+range.value,set:handler});fields[key].dial=dia;row.append(dia.box);gauge.bindControl(dia.box.querySelector('.itb-dial-bubble'))}
  const update=v=>{if(Number.isFinite(v)){v=clamp(v,min,max);range.value=num.value=v;handler(v)}}
  if(parent===optics)gauge.bindControl(range);range.oninput=()=>update(+range.value);num.onchange=()=>{if(num.value!=='')update(+num.value)}
  row.append(range,num);parent.append(row);return fields[key]
 }
 let colors=15,detail=72,tolerance=12,minArea=14,ignoreBackground=true,mono=initialMode==='bw'
 slider(traceControls,'colors','Colors',2,24,1,colors,v=>{colors=v;schedule()})
 slider(traceControls,'detail','Detail',10,100,1,detail,v=>{detail=v;schedule()})
 slider(traceControls,'tolerance','Color range',1,70,1,tolerance,v=>{tolerance=v;saveChange()})
 slider(advanced,'minArea','Min area',4,160,2,minArea,v=>{minArea=v;schedule()})
 const mkCheck=(parent,label,value,fn)=>{const l=el('label',{class:'itb-im-check'}),i=el('input',{type:'checkbox'});i.checked=value;i.onchange=()=>fn(i.checked);l.append(document.createTextNode(label),i);parent.append(l);return i}
 const ignoreCheck=mkCheck(advanced,'Ignore outer background',ignoreBackground,v=>{ignoreBackground=v;schedule()});const monoCheck=mkCheck(advanced,'Black / white',mono,v=>{mono=v;schedule()})
 const size=el('div',{class:'itb-im-size'}),width=el('input',{type:'number',min:1,max:78,step:.01,value:(W/25.4).toFixed(3),'aria-label':'Sheet width inches'}),height=el('input',{type:'number',min:1,max:78,step:.01,value:(H/25.4).toFixed(3),'aria-label':'Sheet height inches'})
 let fill=false;const fitToggle=btn('Fit image',()=>{fill=!fill;fitToggle.textContent=fill?'Fill image':'Fit image';if(original)prepare()});size.append(el('span',{},'Sheet (in)'),width,el('span',{},'×'),height,fitToggle);advanced.append(size)
 width.onchange=height.onchange=()=>{if(+width.value>0&&+height.value>0){W=clamp(+width.value*25.4,15,2000);H=clamp(+height.value*25.4,15,2000);if(original)prepare()}}
 function chosen(){return items.filter(z=>selected.has(z.id))}
 let previewGeometry=null,previewKey=''
 function previewZones(){
  const draft=chosen();if(!draft.length)return staged
  const key=JSON.stringify([...staged.values(),...draft].map(z=>[z.id,z.d,z.traceSeed,z.partition]))
  if(key!==previewKey){previewKey=key;try{previewGeometry=resolveNested(staged,draft)}catch{previewGeometry=new Map(staged)}}
  const opts=new Map([...staged,...draft.map(z=>[z.id,z])])
  return new Map([...previewGeometry].map(([id,z])=>[id,{...opts.get(id),d:z.d,partition:z.partition}]))
 }
 function syncStagedItems(){for(const [id,z] of staged){const i=items.findIndex(v=>v.id===id);if(i<0)items.push({...z});else items[i]={...z}}}
 function activeZones(){return [...previewZones().values()]}
 function countText(){return staged.size?staged.size+' added · '+selected.size+' sel':selected.size+' selected'}
 function updateOpt(k,v){
  for(const z of chosen()){if(k==='direction')z.angle=(v+90)%360;else z[k]=v}
  renderCanvas();updateFit();gauge.pulse();counter.textContent=countText();if(fields.direction.dial)fields.direction.dial.update()
 }
 slider(optics,'direction','Direction',0,359,1,0,v=>{fields.direction.range.value=fields.direction.num.value=v;updateOpt('direction',v)},true)
 slider(optics,'pitch','Slit pitch mm',.6,25,.05,3.6,v=>updateOpt('pitch',v));slider(optics,'frames','Poses / frames',2,12,1,4,v=>updateOpt('frames',v));slider(optics,'opening','Opening mm',.05,10,.01,.7,v=>updateOpt('opening',v))
 const LOCAL_DEFAULTS={tolerance:12,detail:85,smoothing:20,noise:0}
 slider(precision,'localTolerance','Color range',1,70,1,12,v=>scheduleRefine('tolerance',v))
 slider(precision,'localDetail','Edge detail',0,100,1,85,v=>scheduleRefine('detail',v))
 slider(precision,'localSmooth','Smoothing',0,100,1,20,v=>scheduleRefine('smoothing',v))
 const clean=el('details',{class:'itb-im-local-clean'});clean.append(el('summary',{},'Noise cleanup'));slider(clean,'localNoise','Pinhole area',0,100,1,0,v=>scheduleRefine('noise',v));precision.append(clean)
 const refineNow=btn('Trace source edge',()=>{const z=chosen()[0];if(z){scheduleRefine(null,null,true)}},{class:'itb-im-refine-now'})
 const precisionTip=el('small',{class:'itb-im-precision-tip'},'Smaller nested regions can carve out a separate zone. More detail preserves corners; smoothing reduces pixel stair-steps.')
 precision.append(refineNow,precisionTip)

 const fitText=el('div',{class:'itb-im-fit','aria-live':'polite'}),fix=btn('Fit opening',()=>{for(const z of chosen())z.opening=+Math.max(.05,z.pitch/z.frames-.06).toFixed(2);render();gauge.pulse()});optics.append(fitText,fix)
 const footer=el('footer',{class:'itb-im-footer'}),copy=mkCheck(footer,'Copy front to rear',true,()=>{copyChanged=true;saveChange()}),actions=el('div',{class:'itb-im-actions'}),add=btn('Add zones',stage,{class:'itb-im-primary'}),accept=btn('Accept all',apply,{class:'itb-im-accept'});actions.append(add,accept,btn('Cancel',()=>close()));footer.append(deselect,remove,actions);if(hasArtwork){const note=el('small',{class:'itb-im-backup'},'New sheet · current artwork backed up to Projects');footer.append(note)}
 const reused=el('details',{class:'itb-im-reused'});reused.append(el('summary',{},'Reuse existing image'));for(const layer of artLayers){if(layer.photo?.startsWith('data:image/'))reused.append(btn(layer.name||'Canvas image',()=>decode(layer.photo,layer.name||'Canvas image')))}
 regionControls.append(opticsTitle,optics,boundaryTitle,precision);dock.append(segmented,tools,traceControls,regionControls,advancedToggle,advanced);root.append(sourceRow,workflow,sourceControls,reused,gallery,selectionRow,dock,footer);host.append(root);document.body.append(host)
 function lay(){if(!host.isConnected)return;host.style.top=Math.max(0,header?.getBoundingClientRect().bottom||0)+'px'}
 const ro=new ResizeObserver(lay);if(header)ro.observe(header);window.addEventListener('resize',lay);lay()
 const canResume=()=>{const p=getCurrentProject?.();return !p||sessionFromSvg(p.svgContent)===sessionId||p.svgContent===initialContext?.svgContent};
 const writer=draftWriter('photo',()=>sourceRecord&&dirty?{source:sourceRecord,name:sourceName,sessionId,W,H,items,selected:[...selected],staged:[...staged],partition,mode,view,multi,points,zoom,panX,panY,colors,detail,tolerance,minArea,ignoreBackground,mono,fill,kind:kind.value,copy:copy.checked,copyChanged,cropCount,showAdvanced,needsTrace:!!timer,regionJob,published:publishedSignature===signature()}:null,t=>{savedStatus.textContent=t})
 function saveChange(){if(src&&sourceRecord&&!restoring&&!closed){dirty=true;writer.change()}}
 const signature=()=>JSON.stringify([seq,cropCount,W,H,kind.value,copy.checked,asPhotoRegions(staged)]);
 function suspend(){void writer.flush();host.hidden=true;fields.direction.dial.close();gauge.update(null)}
 function resume(){if(closed||!canResume())return;const project=getCurrentProject?.();if(publishedSignature===signature()&&(sessionFromSvg(project?.svgContent)===sessionId||reopening&&project?.svgContent===initialContext?.svgContent)){for(const [id,z] of staged){const v=project.settings?.[sessionZoneId(id)];if(!v){staged.delete(id);items=items.filter(item=>item.id!==id);selected.delete(id);continue}const updated={...z,frames:v.frameCount,pitch:v.slitPitchMm,opening:v.windowWidth,angle:normalizeDirection(v.revealDirection.angle+90)};staged.set(id,updated);if(!selected.has(id)){const i=items.findIndex(v=>v.id===id);if(i>=0)items[i]={...updated}}}publishedSignature=signature()}host.hidden=false;lay();render();say(staged.size+' added · selections and zoom restored')}
 host._resume=resume;host._canResume=canResume;host._close=close;
 const navClick=e=>{const control=e.target.closest('[data-workbench-header] button');if(!control)return;const flow=control.dataset.flow||(control.getAttribute('aria-label')==='PRINT EXPORT'?'fabricate':'');if(flow==='create'){if(host.hidden&&canResume()&&!document.querySelector('.itb-hf-workspace:not([hidden])'))requestAnimationFrame(resume);return}if(host.hidden)return;
  if(flow==='fabricate'&&(selected.size||busy)){e.preventDefault();e.stopImmediatePropagation();say(busy?'Wait for the current regions to finish saving.':'Add or clear the selected region before fabricating.');return}
  if((flow==='experience'||flow==='animate'||flow==='fabricate')&&staged.size&&signature()!==publishedSignature){e.preventDefault();e.stopImmediatePropagation();void publish(flow,flow==='fabricate');return}
  if(flow==='fabricate'&&publishedSignature&&signature()!==publishedSignature&&!staged.size){e.preventDefault();e.stopImmediatePropagation();say('No regions remain. Add a region or cancel before fabricating.');return}
  if(flow||control.closest('.s80-actions')||control.getAttribute('aria-label')==='Open project library')suspend()
 };document.addEventListener('click',navClick,true)
 function close(force=false){if(closed)return true;if(dirty){host._finished=writer.finish()}else writer.stop();closed=true;seq++;clearTimeout(timer);clearTimeout(regionTimer);ro.disconnect();window.removeEventListener('resize',lay);document.removeEventListener('click',navClick,true);document.removeEventListener('keydown',keyboard);fields.direction.dial.destroy();gauge.destroy();host.remove();active=null;if(prior?.isConnected)prior.focus({preventScroll:true});return true}
 function keyboard(e){if(e.key==='Escape'&&host.isConnected&&!host.hidden){if(fields.direction.dial.box.dataset.open==='true'){fields.direction.dial.close();return}close()}}document.addEventListener('keydown',keyboard)
 const say=t=>{message.textContent=t;if(!src)filename.textContent=t}
 picker.onchange=async()=>{const f=picker.files?.[0];picker.value='';if(!f)return;if(f.size>20*1024*1024){say('Image must be below 20 MB');return}const url=URL.createObjectURL(f);try{await decode(url,f.name)}finally{URL.revokeObjectURL(url)}}
 async function decode(url,name,restore=null){const ticket=++seq;if(!restore){reopening=false;sessionId=crypto.randomUUID();publishedSignature=null;copyChanged=false;copy.checked=true;}say('Opening image…');const im=new Image();try{im.src=url;await im.decode();if(ticket!==seq||closed)return;original=im;sourceRecord=Promise.resolve(await sourceBlob(url,im));if(ticket!==seq||closed)return;sourceName=name;cropCount=0;cropNotice='';
 if(restore?.draft){
  const v=restore.draft;restoring=true;sessionId=v.sessionId;reopening=sessionFromSvg(initialContext?.svgContent)===sessionId;W=v.W;H=v.H;width.value=W/25.4;height.value=H/25.4;
  ({colors,detail,tolerance,minArea,ignoreBackground,mono,fill,mode,multi,cropCount,showAdvanced}=v);
  for(const [k,n] of Object.entries({colors,detail,tolerance,minArea})){fields[k].range.value=fields[k].num.value=n}
  ignoreCheck.checked=ignoreBackground;monoCheck.checked=mono;fitToggle.textContent=fill?'Fill image':'Fit image';kind.value=v.kind;copy.checked=v.copy;copyChanged=v.copyChanged;
  prepare(null,true);items=v.items;staged=new Map(v.staged);selected=new Set(v.selected);partition=v.partition;view=v.view;points=v.points;zoom=v.zoom;panX=v.panX;panY=v.panY;previewKey='';dirty=true;render();restoring=false;if(v.published&&reopening){publishedSignature=signature();resume()}savedStatus.textContent='Draft restored';if(v.regionJob){regionJob=v.regionJob;runRefine()}if(v.needsTrace)schedule();else say('Restored '+staged.size+' added zones · continue where you left off');if(recoveryDraft){saveChange();void writer.flush()}
 }else if(restore?.safePhoto){W=restore.width;H=restore.height;width.value=(W/25.4).toFixed(4);height.value=(H/25.4).toFixed(4);copy.checked=restore.hasRear;const saved=new Map(restore.restored.map(z=>[z.id,z]));mode='pick';prepare({staged:saved,drafts:[],view:'compare'});syncStagedItems();publishedSignature=signature();say('Current artwork reopened · '+saved.size+' added · tap a region')}
 else prepare()}catch{if(ticket===seq)say('Image could not open. Try PNG, JPEG or WebP.')}}
 function prepare(carry=null,skipTrace=false){precisionRaster=null;clearTimeout(regionTimer);regionJob=null;retarget=false;const scale=700/Math.max(W,H);src=el('canvas',{width:Math.max(1,Math.round(W*scale)),height:Math.max(1,Math.round(H*scale))});const ctx=src.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#08090c';ctx.fillRect(0,0,src.width,src.height);const box=imageBox(src.width,src.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0});ctx.drawImage(original,box.x,box.y,box.width,box.height);sourcePixels=ctx.getImageData(0,0,src.width,src.height).data;selected.clear();staged=carry?.staged||new Map();items=carry?.drafts||[];for(const z of items)selected.add(z.id);syncStagedItems();zoom=1;panX=panY=0;points=[];view=carry?.view||'compare';render();if(!skipTrace)schedule()}

 async function cropCurrentView(){
  if(!src||cropping||busy)return
  cropping=true;recrop.disabled=true;say('Cropping to the current canvas…')
  const ticket=++seq
  try{
   const t=cropTransform({zoom,panX,panY},src.width,src.height,W,H),drafts=cropRegions(chosen(),t),all=cropRegions([...staged.values()],t),kept=new Map(all.map(z=>[z.id,z])),removed=staged.size-kept.size
   const carry={staged:kept,drafts,view},long=Math.min(3600,Math.max(1800,original.naturalWidth,original.naturalHeight)),ratio=long/Math.max(W,H),out=el('canvas',{width:Math.max(1,Math.round(W*ratio)),height:Math.max(1,Math.round(H*ratio))})
   const fit=imageBox(out.width,out.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0})
   paintCroppedImage(out.getContext('2d'),original,fit,t)
   const blob=await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('Crop could not be rendered.')),'image/png'))
   const url=URL.createObjectURL(blob),im=new Image()
   try{im.src=url;await im.decode();if(ticket!==seq||closed)return;original=im;sourceRecord=Promise.resolve(blob);cropCount++;fill=false;fitToggle.textContent='Fit image';cropNotice='Crop '+cropCount+' · '+(kept.size?kept.size+' added '+(kept.size===1?'zone':'zones')+' kept':'tap a region')+(removed?' · '+removed+' outside crop removed':'');prepare(carry)}
   finally{URL.revokeObjectURL(url)}
  }catch(e){if(ticket===seq&&!closed)say(e.message||'Unable to crop this view.')}
  finally{cropping=false;if(!closed)recrop.disabled=!src}
 }

 function getPrecisionRaster(){
  if(precisionRaster)return precisionRaster;
  const native=Math.max(original.naturalWidth,original.naturalHeight),limit=Math.min(1920,Math.max(1000,native)),ratio=limit/Math.max(W,H),c=el('canvas',{width:Math.max(1,Math.round(W*ratio)),height:Math.max(1,Math.round(H*ratio))}),ctx=c.getContext('2d',{willReadFrequently:true});
  const box=imageBox(c.width,c.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0});
  ctx.fillStyle='#08090c';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(original,box.x,box.y,box.width,box.height);
  precisionRaster={data:ctx.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};return precisionRaster;
 }
 function localResult(seed,config){
  const raster=getPrecisionRaster(),x=clamp(Math.floor(seed[0]/W*raster.width),0,raster.width-1),y=clamp(Math.floor(seed[1]/H*raster.height),0,raster.height-1);
  return precisionTrace(raster.data,raster.width,raster.height,x,y,{...config,widthMm:W,heightMm:H});
 }
 function ensureLocal(z,p){if(!z.traceConfig)z.traceConfig={...LOCAL_DEFAULTS};if(!z.traceSeed)z.traceSeed=p||z.anchor||null;return z}
 function scheduleRefine(k,v,instant=false){
  const z=chosen()[0];if(!z||selected.size!==1||!original)return;ensureLocal(z);if(!z.traceSeed){retarget=true;say('Tap the color you want in either preview');render();return}
  if(k)z.traceConfig={...z.traceConfig,[k]:v};clearTimeout(regionTimer);regionJob={id:z.id,config:{...z.traceConfig},seed:[...z.traceSeed]};if(instant){runRefine();return}
  say('Refining selected boundary…');regionTimer=setTimeout(runRefine,130);saveChange()
 }
 function runRefine(){
  clearTimeout(regionTimer);regionTimer=0;const job=regionJob;regionJob=null;if(!job||closed||!original)return;
  const z=items.find(v=>v.id===job.id);if(!z||!selected.has(z.id))return;
  try{const r=localResult(job.seed,job.config);if(!r||r.area<3){say('No usable connected region. Try a wider color range.');return}
    z.d=r.d;z.color=r.colorHex;z.anchor=[r.anchor.x,r.anchor.y];z.partition=null;z.traceConfig=job.config;z.traceSeed=job.seed;say('Local contour updated · '+r.areaMm2.toFixed(1)+' mm²');render()
  }catch(e){say(e.message||'Could not refine this boundary.')}
 }
 function schedule(){clearTimeout(timer);if(!src)return;say('Tracing…');timer=setTimeout(trace,120);saveChange()}
 function trace(){timer=0;if(!src||closed)return;const prev=chosen(),manual=items.filter(z=>z.partition==null||staged.has(z.id));partition++;const regions=autoColorRegions(sourcePixels,src.width,src.height,{colors,detail,minArea,ignoreBackground,monochrome:mono,maxShapes:64});items=regions.map((r,i)=>({...defaults(),id:'a'+partition+'-'+i,partition,d:outlineD(r.rings,W/src.width,H/src.height),anchor:[r.anchor[0]*W/src.width,r.anchor[1]*H/src.height],color:r.colorHex,area:r.area}));selected.clear();for(const old of prev){if(old.partition==null||staged.has(old.id)){selected.add(old.id);continue}const match=old.anchor&&items.find(z=>!selected.has(z.id)&&pathHit(z,old.anchor));if(match){Object.assign(match,{angle:old.angle,pitch:old.pitch,frames:old.frames,opening:old.opening});selected.add(match.id)}}items.push(...manual);say(cropNotice|| (staged.size?'Trace updated · added regions preserved':prev.length?'Trace updated · '+selected.size+' selections retained':'Tap a shape to select it'));cropNotice='';render()}
 function addItem(d,color,local=null){const z={...defaults(),id:'m'+Date.now()+Math.random(),d,color,...(local||{})};items.push(z);if(!multi)selected.clear();selected.add(z.id);regionControls.scrollTop=0;view=local?view:'optics'}
 function transform(canvas){return {scale:zoom,tx:(canvas.width*(1-zoom)/2)+panX,ty:(canvas.height*(1-zoom)/2)+panY}}
 function pixel(e,c){const box=c.getBoundingClientRect();return {x:(e.clientX-box.left)/box.width*c.width,y:(e.clientY-box.top)/box.height*c.height,cx:e.clientX,cy:e.clientY}}
 function pos(e,c){const p=toWorld({zoom,panX,panY},pixel(e,c),c.width,c.height);return [clamp(p.x/c.width*W,0,W),clamp(p.y/c.height*H,0,H)]}
 function applyView(v){({zoom,panX,panY}=v);renderCanvas()}
 function zoomBy(ratio,anchor){if(!src)return;const p=anchor||{x:src.width/2,y:src.height/2};applyView(anchoredZoom({zoom,panX,panY},p,p,ratio,src.width,src.height))}
 let lastRegionSelection='';
 const shapeCache=new Map();function getShape(z){let cached=shapeCache.get(z.d);if(!cached){const pts=[...z.d.matchAll(/([\-\d.]+)\s+([\-\d.]+)/g)].map(v=>[+v[1],+v[2]]);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);cached={path:new Path2D(z.d),pts,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};if(shapeCache.size>=256)shapeCache.delete(shapeCache.keys().next().value);shapeCache.set(z.d,cached)}return cached}
 function pathHit(z,p){const c=b.getContext('2d');c.save();c.resetTransform();const hit=c.isPointInPath(getShape(z).path,p[0],p[1],'evenodd');c.restore();return hit}
 function toggleZone(z,p){if(!z)return;clearTimeout(regionTimer);regionJob=null;retarget=false;let item=items.find(v=>v.id===z.id);if(!item){item={...z};items.push(item)}if(selected.has(item.id))selected.delete(item.id);else{if(!multi)selected.clear();selected.add(item.id);ensureLocal(item,p);regionControls.scrollTop=0}say(staged.has(item.id)?'Edit added region or remove it':'Adjust optics or refine boundary, then Add zone');render()}
 let lastTap111=null;
 function tap(e,c){
  if(!src)return;const p=pos(e,c);
  if(mode!=='draw'&&!retarget){const q=doubleTap(lastTap111,'trace',e.clientX,e.clientY);lastTap111=q.next;if(q.hit&&selected.size===1&&chosen().some(z=>pathHit(z,p))){regionControls.scrollTop=0;say('Region settings · adjust direction, frames or spacing');render();return}}else lastTap111=null;
  if(retarget&&selected.size===1){const z=chosen()[0];z.traceSeed=p;retarget=false;scheduleRefine(null,null,true);return}
  if(mode==='draw'){points.push(p);say('Tap points, then Close shape');render();return}
  // Pick from the source first, not the covering cut mask. Either pane has
  // identical hit semantics. Explicit Edit added is available for larger zones.
  const saved=[...staged.values()].filter(z=>pathHit(z,p)).sort((a,b)=>regionArea(a.d)-regionArea(b.d))[0]
  if(mode==='edit'){if(saved)toggleZone(saved,p);else say('Tap an added zone, or choose Pick region.');return}
  if(mode==='pick'){
   try{
    const config={...LOCAL_DEFAULTS,tolerance},r=localResult(p,config);
    if(r&&r.area>=3&&preferSourceHit(r,saved)){
     addItem(r.d,r.colorHex,{traceConfig:config,traceSeed:p,anchor:[r.anchor.x,r.anchor.y],partition:null});say(saved?'Smaller source region selected · Add zone carves it from the outer region':'Selected source color · refine locally or set optics');render()
    }else if(saved)toggleZone(saved,p)
    else say('Try a larger island or increase Color range.')
   }catch(e){say(e.message)}return
  }
  const z=items.filter(z=>!staged.has(z.id)&&pathHit(z,p)).sort((a,b)=>regionArea(a.d)-regionArea(b.d))[0]
  if(z&&preferSourceHit(z,saved)){toggleZone(z,p);if(saved)say('Smaller region selected · Add zone carves it from the outer region');return}
  if(saved){toggleZone(saved,p);return}
  if(z){toggleZone(z,p);return}
  say('No trace region here. Try Pick region.')
 }
 // Every pointer is converted to the same backing-pixel coordinate system.
 // Two fingers zoom about their midpoint, one finger pans at higher zoom;
 // a completed pinch can never commit a selection or freehand vertex.
 const pointers=new Map();let drag=null,pinch=null,suppressTap=false,savedPoints=[]
 function beginPinch(){const [p,q]=[...pointers.values()];if(!p||!q)return;pinch={view:{zoom,panX,panY},center:midpoint(p,q),span:Math.max(1,distance(p,q))};suppressTap=true;drag=null;if(mode==='draw'){points=savedPoints.slice();renderCanvas();closeOutline.disabled=points.length<3;undoPoint.disabled=!points.length}}
 for(const c of [a,b]){
  c.onpointerdown=e=>{if(!src||e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch{};const p=pixel(e,c);pointers.set(e.pointerId,p)
   if(pointers.size===1){suppressTap=false;pinch=null;savedPoints=points.slice();drag={id:e.pointerId,start:p,startClient:{x:e.clientX,y:e.clientY},view:{zoom,panX,panY},moved:false}}
   else if(pointers.size===2)beginPinch()
  }
  c.onpointermove=e=>{if(!pointers.has(e.pointerId)||!src)return;e.preventDefault();const p=pixel(e,c);pointers.set(e.pointerId,p)
   if(pointers.size>=2){if(!pinch)beginPinch();const [p,q]=[...pointers.values()];applyView(anchoredZoom(pinch.view,pinch.center,midpoint(p,q),distance(p,q)/pinch.span,c.width,c.height));return}
   if(!drag)return;const moved=Math.hypot(e.clientX-drag.startClient.x,e.clientY-drag.startClient.y)>5
   if(mode==='draw'&&!suppressTap&&moved){if(!drag.moved){points.push(pos({clientX:drag.startClient.x,clientY:drag.startClient.y},c));drag.moved=true}const xy=pos(e,c);if(!points.length||Math.hypot(xy[0]-points.at(-1)[0],xy[1]-points.at(-1)[1])>Math.max(W,H)/500){points.push(xy);renderCanvas();closeOutline.disabled=points.length<3;undoPoint.disabled=false}return}
   if(moved)drag.moved=true
   if(drag.moved&&zoom>1)applyView(constrain({zoom:drag.view.zoom,panX:drag.view.panX+p.x-drag.start.x,panY:drag.view.panY+p.y-drag.start.y},c.width,c.height))
  }
  function release(e,cancel=false){if(!pointers.has(e.pointerId))return;const wasPinching=!!pinch||pointers.size>1||suppressTap;pointers.delete(e.pointerId)
   if(!cancel&&!wasPinching&&drag&&!drag.moved)tap(e,c)
   if(pointers.size>=2)beginPinch();else if(pointers.size===1){pinch=null;suppressTap=true;const [id,p]=pointers.entries().next().value;drag={id,start:p,startClient:{x:p.cx,y:p.cy},view:{zoom,panX,panY},moved:false}}else{pinch=null;drag=null;suppressTap=false}
  }
  c.onpointerup=e=>release(e);c.onpointercancel=e=>release(e,true);c.onlostpointercapture=e=>release(e,true)
  c.onwheel=e=>{e.preventDefault();if(src)zoomBy(e.deltaY<0?1.12:.89,pixel(e,c))}
 }

 function drawSlits(ctx,z){ctx.save();ctx.clip(getShape(z).path,'evenodd');const a=z.angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),nx=Math.sin(a),ny=-Math.cos(a),span=Math.hypot(W,H);ctx.strokeStyle=gauge.caution(z)==='below'?'#ff5776':gauge.caution(z)==='near'?'#ffc66a':'#020406';ctx.lineWidth=z.opening;ctx.beginPath();const {x0,x1,y0,y1}=getShape(z),projections=[[x0,y0],[x0,y1],[x1,y0],[x1,y1]].map(([x,y])=>(x-W/2)*nx+(y-H/2)*ny);for(let n=Math.floor((Math.min(...projections)-z.opening)/z.pitch);n<=Math.ceil((Math.max(...projections)+z.opening)/z.pitch);n++){const x=W/2+nx*n*z.pitch,y=H/2+ny*n*z.pitch;ctx.moveTo(x-ux*span,y-uy*span);ctx.lineTo(x+ux*span,y+uy*span)}ctx.stroke();ctx.restore()}
 function zoneLabel(ctx,z,c){const {x0,x1,y0,y1}=getShape(z),px=Math.max(.01,c.getBoundingClientRect().width/W*zoom);if(Math.min(x1-x0,y1-y0)*px<23)return;const text=(x1-x0)*px>68?z.frames+'F · '+normalizeDirection(z.angle-90)+'°':z.frames+'F',font=10/px;ctx.save();ctx.font='bold '+font+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';const x=(x0+x1)/2,y=(y0+y1)/2,w=ctx.measureText(text).width+5/px;ctx.fillStyle='#071418dd';ctx.fillRect(x-w/2,y-font*.65,w,font*1.3);ctx.fillStyle='#80f7ff';ctx.fillText(text,x,y);ctx.restore()}
 function paint(c,t){if(!src)return;if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height}const ctx=c.getContext('2d'),T=transform(c);ctx.resetTransform();ctx.fillStyle='#08090c';ctx.fillRect(0,0,c.width,c.height);ctx.translate(T.tx,T.ty);ctx.scale(T.scale,T.scale)
  if(!t||view==='optics'||staged.size&&kind.value==='photo'){const box=imageBox(c.width,c.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0});ctx.fillStyle='#08090c';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(original,box.x,box.y,box.width,box.height)}
  ctx.scale(c.width/W,c.height/H)
  if(t&&view==='compare'&&!(staged.size&&kind.value==='photo'))for(const z of items){ctx.fillStyle=z.color;ctx.fill(getShape(z).path,'evenodd')}
  if(t)for(const z of activeZones())drawSlits(ctx,z)
  for(const z of previewZones().values()){if(!staged.has(z.id))continue;ctx.lineWidth=Math.max(W,H)/360/zoom;ctx.strokeStyle='#13d6d7';ctx.stroke(getShape(z).path);if(t)zoneLabel(ctx,z,c)}
  for(const draft of chosen()){const z=previewZones().get(draft.id)||draft;ctx.lineWidth=Math.max(W,H)/185/zoom;ctx.strokeStyle='#00f0ff';ctx.stroke(getShape(z).path);if(t)zoneLabel(ctx,z,c)}
  if(points.length){ctx.strokeStyle='#ff65af';ctx.lineWidth=Math.max(W,H)/200/zoom;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
 }
 function renderCanvas(){paint(a,false);paint(b,true);home.textContent=zoom>1.01?Math.round(zoom*100)+'%':'Fit';home.title='Reset linked zoom';zoomIn.disabled=zoom>=ZOOM_MAX;zoomOut.disabled=zoom<=1;saveChange()}
 function updateFit(){const zs=chosen();gauge.update(zs.at(-1)||null);const slots=zs.map(z=>fitFrames(z.pitch,z.opening,.05)),valid=zs.length&&zs.every((z,i)=>slots[i]>=z.frames);fitText.textContent=zs.length?(Math.min(...slots)+' optical slots · '+(valid?'fits selected frames':'opening too wide')):'Select a region';fitText.dataset.warn=String(!valid);fix.hidden=!!valid||!zs.length;add.disabled=!valid||busy;accept.disabled=busy||!staged.size||!!zs.length;return valid}
 function render(){if(closed)return;const has=!!src,choice=chosen(),z=choice.at(-1);halftone.disabled=!has||busy;filename.textContent=has?sourceName+(cropCount?' · crop '+cropCount:'')+' · '+(W/25.4).toFixed(2)+' × '+(H/25.4).toFixed(2)+' in':'No image loaded';replace.textContent=has?'Replace':'Select file';back.hidden=has;left.hidden=!has||view==='optics';right.hidden=!has;empty.hidden=has;gallery.dataset.single=String(view==='optics');host.dataset.optics=String(view==='optics');sourceControls.hidden=false;kind.hidden=compare.hidden=!has;selectionRow.hidden=!has;recrop.disabled=!has||cropping||busy;dock.hidden=!has;footer.hidden=!has;reused.hidden=has||reused.children.length<2;traceCaption.textContent=(view==='optics'?'CUT MASK':staged.size&&kind.value==='photo'?'UPDATED MASK':'TRACE · '+items.length+' SHAPES')+(staged.size?' · '+staged.size+' ADDED':'');counter.textContent=countText();compare.textContent=view==='optics'?'Compare':'Cut preview';compare.setAttribute('aria-pressed',String(view==='compare'));for(const [m,k] of Object.entries(modeBtns))k.setAttribute('aria-pressed',String(mode===m));multiBtn.setAttribute('aria-pressed',String(multi));edit.setAttribute('aria-pressed',String(view==='optics'));edit.disabled=!selected.size;clear.hidden=!selected.size;selectAll.hidden=mode!=='auto'||view==='optics';multiBtn.hidden=view==='optics';edit.textContent=view==='optics'?'Trace':'Optics';closeOutline.hidden=undoPoint.hidden=mode!=='draw';closeOutline.disabled=points.length<3;undoPoint.disabled=!points.length;segmented.hidden=false;modeBtns.edit.hidden=!staged.size;segmented.dataset.added=String(!!staged.size);const tuck=!!z&&mode!=='draw'&&view!=='optics'&&matchMedia('(max-width:799px)').matches;quick.hidden=!tuck;if(tuck){quick.append(multiBtn,selectAll,clear);tools.hidden=true}else{tools.prepend(multiBtn,selectAll,clear);tools.hidden=view==='optics'}traceControls.hidden=view==='optics'||!!z;fields.colors.row.hidden=fields.detail.row.hidden=mode!=='auto';fields.tolerance.row.hidden=mode!=='pick';regionControls.hidden=!z;host.dataset.regionSelected=String(!!z);opticsTitle.textContent=choice.length===1?'Optical settings':choice.length+' selected · shared optical settings';optics.hidden=!z;boundaryTitle.hidden=!z||choice.length!==1;precision.hidden=!z||choice.length!==1;advanced.hidden=!showAdvanced||view==='optics'||!!z;advancedToggle.hidden=view==='optics'||!!z;width.disabled=height.disabled=fitToggle.disabled=!!staged.size;advancedToggle.setAttribute('aria-expanded',String(showAdvanced));add.textContent=choice.some(v=>staged.has(v.id))?'Update '+choice.length+' zone'+(choice.length===1?'':'s'):'Add '+choice.length+' zone'+(choice.length===1?'':'s');add.hidden=!choice.length&&staged.size>0;accept.hidden=!staged.size;accept.textContent=busy?'Accepting…':'Accept all ('+staged.size+')';accept.classList.toggle('itb-im-primary',!choice.length);deselect.hidden=view!=='optics'||!choice.length;remove.hidden=!choice.some(v=>staged.has(v.id));if(z){ensureLocal(z);seedChip.style.background=z.color||'#000';seedInfo.textContent='Source color '+(z.color||'');retargetBtn.setAttribute('aria-pressed',String(retarget));for(const [key,k] of [['localTolerance','tolerance'],['localDetail','detail'],['localSmooth','smoothing'],['localNoise','noise']])fields[key].range.value=fields[key].num.value=z.traceConfig[k];}if(z)for(const k of ['direction','pitch','frames','opening']){fields[k].range.value=fields[k].num.value=k==='direction'?normalizeDirection(z.angle-90):z[k];fields[k].dial?.update()}
 updateFit();renderCanvas();const regionKey=choice.map(x=>x.id).join('|');if(regionKey!==lastRegionSelection){lastRegionSelection=regionKey;if(z)regionControls.scrollTop=0}}
 function stage(){if(regionJob)runRefine();if(!updateFit()||busy)return;try{const before=staged;staged=stageZones(staged,chosen(),{nested:true});const carved=[...before].some(([id,z])=>!selected.has(id)&&staged.get(id)?.d!==z.d);syncStagedItems();previewKey='';selected.clear();points=[];say(staged.size+' added · '+(carved?'nested region subtracted from outer zone':'tap another region or Accept all'));render();void writer.flush()}catch(e){say(e.message)}}
 function apply(){return publish('create',true)}
 async function publish(targetStage='create',final=false){if(busy||!staged.size||final&&selected.size)return;const requested=signature();if(publishedSignature===requested&&(sessionFromSvg(getCurrentProject?.()?.svgContent)===sessionId||reopening&&getCurrentProject?.()?.svgContent===initialContext?.svgContent)){if(final){dirty=false;await writer.clear().catch(()=>{});savedStatus.textContent='All zones saved'}suspend();return}
 busy=true;render();try{const s=el('canvas'),r=1600/Math.max(W,H);s.width=Math.round(W*r);s.height=Math.round(H*r);const c=s.getContext('2d');c.fillStyle='#08090c';c.fillRect(0,0,s.width,s.height);if(kind.value==='photo'){const fit=imageBox(s.width,s.height,original.naturalWidth,original.naturalHeight,{fill,zoom:100,panX:0,panY:0});c.drawImage(original,fit.x,fit.y,fit.width,fit.height)}else if(kind.value==='vector'){c.scale(s.width/W,s.height/H);for(const z of items){c.fillStyle=z.color;c.fill(new Path2D(z.d),'evenodd')}}await onAddToCanvas({options:{width:W,height:H},front:s.toDataURL('image/png'),resumeFrom:reopening?initialContext?.svgContent:null,preserveRegistered:reopening&&cropCount===0&&kind.value==='photo',keepRear:!copyChanged,photoRegions:asPhotoRegions(staged),copyColor:copy.checked&&kind.value!=='shapes',name:sourceName.replace(/\.[^.]+$/,''),importSession:sessionId,targetStage});publishedSignature=requested;busy=false;if(final){dirty=false;await writer.clear().catch(()=>{});savedStatus.textContent='All zones saved'}else{void writer.flush()}suspend()}catch(e){say(e.message||'Unable to add zones.');busy=false;render()}}
 render();async function start(){
 const draft=recoveryDraft||await readCreateDraft('photo');
 if(closed)return;
 if(draft?.source&&(recoveryDraft||!switchingSource)&&(recoveryDraft||!initialArtwork?.photo||photoSession===draft.sessionId||window.confirm('Resume your saved Create draft for '+draft.name+' ('+draft.staged.length+' added '+(draft.staged.length===1?'zone':'zones')+')? Choose Cancel to open the current artwork instead.'))){const url=URL.createObjectURL(draft.source);try{await decode(url,draft.name,{draft})}finally{URL.revokeObjectURL(url)}return}
 if(initialArtwork?.photo)decode(initialArtwork.photo,initialArtwork.name,initialArtwork.safePhoto?initialArtwork:null);else if(initialSource)decode(initialSource,'Cell Symphony');else if(new URLSearchParams(location.search).get('sample')==='circle')loadSample('circle');else if(new URLSearchParams(location.search).get('sample')==='cell'||new URLSearchParams(location.search).get('demo')==='cell')loadSample('cell');else picker.click()
 }void start()
}
