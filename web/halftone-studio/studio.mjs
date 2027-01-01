import {regionReadiness,reviewCaption,reviewLabel} from './zone-review.mjs?v=114'
import {draftWriter,readCreateDraft,sourceBlob,imageBlob} from './create-draft.mjs?v=110'
import {contours,cutSVG} from './cut.mjs'
import {directionalContours,measureRegion,variantCache,direction} from './directional.mjs?v=95'
import {createPhotoMaskPanel} from './photo-mask.mjs?v=95'
import {makeField,vectorSVG,clamp} from './math.mjs?v=95';
import {imageBox} from './regions.mjs'
import {directionDial} from './direction-dial.mjs?v=96'
import {anchoredZoom,toWorld,distance,midpoint} from './linked-zoom.mjs?v=97'
import {rasterTone,latestOnly} from './halftone-preview.mjs'
let active;
export const closeHalftoneForRecovery=()=>active?._dismiss?.();
const elt=(tag,attrs={},txt='')=>{
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  if(txt)e.textContent=txt;
  return e;
};
function btn(text,fn,attrs={}){
  const e=elt('button',{type:'button',...attrs},text);e.addEventListener('click',fn);return e;
}
function section(title){
  const s=elt('section',{class:'itb-hf-section'});s.append(elt('h3',{},title));return s;
}
const mm=n=>(+n.toFixed(2)).toFixed(2)+' mm';
const caption=mode=>mode==='normal'?'Normal · light slit':'Inverse · dark slit';
function download(blob,name){
  const a=elt('a',{download:name,href:URL.createObjectURL(blob)});
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function demo(){
  const c=elt('canvas',{width:750,height:590});
  const x=c.getContext('2d'),g=x.createLinearGradient(0,0,750,590);
  g.addColorStop(0,'#f2f2f2');g.addColorStop(.6,'#a4a4a4');g.addColorStop(1,'#303030');x.fillStyle=g;x.fillRect(0,0,750,590);
  const r=x.createRadialGradient(325,243,12,378,283,173);r.addColorStop(0,'#080808');r.addColorStop(.45,'#444');r.addColorStop(1,'#dedede');
  x.beginPath();x.ellipse(375,281,215,146,-.23,0,Math.PI*2);x.fillStyle=r;x.fill();
  for(let i=0;i<5;i++){x.fillStyle=['#fff','#bbb','#808080','#484848','#101010'][i];x.fillRect(100+i*110,478,110,50);}
  return c;
}
export function openHalftoneStudio({widthMm=241.3,heightMm=190.5,onAddToCanvas,artLayers=[],hasArtwork=false,initialMode='halftone',initialSource,initialName,initialSettings,onClose,onChoosePhoto,photoSession=null,switchingSource=false,recoveryDraft=null}={}){
  if(active?.open){if(!recoveryDraft)return;active._dismiss?.()}
  const previous=document.activeElement;
  if(!document.querySelector('link[data-hf-style]')){
    document.head.append(elt('link',{rel:'stylesheet',href:new URL('./studio.css?v=108',import.meta.url),'data-hf-style':''}));
    document.head.append(elt('link',{rel:'stylesheet',href:new URL('./halftone-workspace.css?v=114',import.meta.url)}));
  }
  if(!document.querySelector('[data-import-style]'))document.head.append(elt('link',{rel:'stylesheet',href:new URL('./import-studio.css?v=115',import.meta.url),'data-import-style':''}));
  const d=elt('section',{class:'itb-import-workspace itb-hf-workspace','aria-labelledby':'itb-hf-heading'});active=d;d.open=true;d._dismiss=()=>{onClose=null;d.close();return d._finished};
  d.close=()=>{if(!d.open)return;d.open=false;d.dispatchEvent(new Event('close'))};
  const workHeader=document.querySelector('[data-workbench-header]');
  const lay=()=>{d.style.top=Math.max(0,workHeader?.getBoundingClientRect().bottom||0)+'px'};
  const ro=new ResizeObserver(lay);if(workHeader)ro.observe(workHeader);window.addEventListener('resize',lay);
  const nav=e=>{const control=e.target.closest('[data-workbench-header] button');if(!control||!d.open)return;const flow=control.dataset.flow||(control.getAttribute('aria-label')==='PRINT EXPORT'?'fabricate':'');if(flow&&flow!=='create'){e.preventDefault();e.stopImmediatePropagation();status.textContent='Use halftone on canvas first, or Cancel to leave this workspace.'}};
  document.addEventListener('click',nav,true);const keydown=e=>{if(e.key==='Escape'&&d.open){if(dials.some(d=>d.box.dataset.open==='true'))dials.forEach(d=>d.close());else d.close()}};document.addEventListener('keydown',keydown);
  const root=elt('div',{class:'itb-hf-root'});
  const close=btn('Cancel',()=>d.close(),{'aria-label':'Close Halftone Studio',class:'itb-im-cancel'});
  const heading=elt('header');const modeBar=elt('div',{class:'itb-hf-toolbar itb-studio-modes'});
  let studioMode=initialMode==='photo'?'photo':'halftone';
  const halfButton=btn('Line Halftone',()=>switchMode('halftone'),{'aria-pressed':String(studioMode==='halftone')});
  const photoButton=btn('Optical regions',()=>{if(onChoosePhoto){let source=src?captureSource(true):initialSource;const sameSource=!!photoSession;onClose=null;d.close();onChoosePhoto({source,name:name||initialName,width:+controls.width.value*25.4,height:+controls.height.value*25.4,sameSource,photoSession});}else switchMode('photo')},{'aria-pressed':String(studioMode==='photo')});
  modeBar.className='itb-im-workflow';modeBar.append(photoButton,halfButton);
  const sourceRow=elt('div',{class:'itb-im-source'}),sourceTitle=elt('span',{id:'itb-hf-heading'},'Choose an image');
  const body=elt('div',{class:'itb-hf-body'}),panel=elt('aside',{class:'itb-hf-panel'});
  const upload=section('01 · Image');upload.classList.add('itb-hf-upload');
  const pick=elt('input',{type:'file',class:'itb-hf-picker',accept:'image/*','aria-label':'Select File'});
  pick.hidden=true;
  const choose=btn('Select file',()=>pick.click(),{class:'itb-im-replace'});const draftStatus=elt('small',{class:'itb-draft-status',role:'status'});sourceRow.append(elt('span',{class:'itb-im-icon','aria-hidden':'true'},'◫'),sourceTitle,draftStatus,pick);modeBar.prepend(choose);
  heading.className='itb-hf-header';heading.append(sourceRow,modeBar);
  const status=elt('p',{role:'status',class:'itb-hf-note'},'Choose an image up to 20 MB. GIFs use a single still.');
  const paste=elt('div',{contenteditable:'true',role:'textbox','aria-label':'Paste a copied image',class:'itb-hf-paste',spellcheck:'false'});
  paste.onbeforeinput=e=>e.preventDefault();
  paste.oninput=()=>paste.replaceChildren();
  const pickerHelp=elt('details');
  const link=elt('input',{type:'text',readonly:'','aria-label':'Studio address'});
  link.value=new URL('./index.html?studio=halftone&work=1',location.href).href;
  link.onclick=()=>link.select();
  pickerHelp.append(elt('summary',{},'File picker didn’t open?'),elt('small',{},'Copy this address into Chrome. Save your work first. Chrome may have separate local projects.'),link);

  const usedPhotos=new Set();
  for(const layer of [...artLayers].sort((a,b)=>Number(b.side==='top')-Number(a.side==='top'))){
    if(!layer.photo?.startsWith?.('data:image/')||usedPhotos.has(layer.photo))continue;usedPhotos.add(layer.photo);
    const use=btn('Use '+(layer.name||'canvas image'),()=>decodeSource(layer.photo,layer.name||'Canvas image'));
    use.prepend(elt('img',{src:layer.photo,alt:'',width:36,height:36}));
    use.className='itb-hf-layer';upload.append(use);
  }
  upload.append(paste,pickerHelp,btn('Try a tonal test image',()=>{uploadSeq++;src=demo();name='Tonal test';photoSession=null;sourceRecord=imageBlob(src);frame(false)}),status);
  const settings=section('02 · Lines and tone');settings.classList.add('itb-hf-settings');
  const controls={},dials=[];const dflt=(v,n)=>Number.isFinite(+v)?clamp(+v,15,2000):n;
  const env={width:dflt(widthMm,241.3),height:dflt(heightMm,190.5)};
  function numeric(label,key,value,min,max,step,slider=false){
    const wrap=elt('div',{class:'itb-hf-control'}),lab=elt('label',{},label),field=elt('div',{class:slider?'itb-hf-field':''});wrap.append(lab);
    const common={min,max,step,value,'aria-label':label};
    const input=elt('input',{type:'number',inputmode:'decimal',...common});
    controls[key]=input;
    if(slider){
      const r=elt('input',{type:'range',...common,'aria-label':label+' slider'});
      const sync=v=>{input.value=r.value=v;dial?.update();refresh()};
      const dial=key==='angle'?directionDial({get:()=>+input.value,set:sync,period:180,label:'Global line angle'}):null;
      if(dial){dials.push(dial);field.append(dial.box)}
      r.oninput=()=>sync(+r.value);input.oninput=()=>{if(input.value!==''){r.value=input.value;dial?.update();refresh()}};
      field.append(r);
      if(['angle','pitch','contrast','gamma','detail'].includes(key)){
        field.classList.add('hf-steps');
        for(const dir of [-1,1]){
          const arrow=btn(dir<0?'▼':'▲',()=>{
            const current=input.value===''?+r.value:+input.value;
            sync(+clamp(current+dir*step,min,max).toFixed(5));
          },{'aria-label':(dir<0?'Decrease ':'Increase ')+label,class:'hf-step'});
          field.append(arrow);
        }
      }
    }else input.oninput=refresh;
    field.append(input);wrap.append(field);settings.append(wrap);
  }
  const framing=elt('div',{class:'itb-hf-toolbar'})
  let fill=false
  function frame(cover){
    fill=cover
    for(const [key,value] of Object.entries({zoom:100,panX:0,panY:0})){
      const el=controls[key];el.value=value;el.parentNode.querySelector('input[type=range]').value=value
    }
    fitBtn.setAttribute('aria-pressed',String(!fill));fillBtn.setAttribute('aria-pressed',String(fill))
    refresh()
  }
  const fitBtn=btn('Fit',()=>frame(false),{'aria-pressed':'true'}),fillBtn=btn('Fill sheet',()=>frame(true),{'aria-pressed':'false'})
  framing.append(fitBtn,fillBtn);upload.append(framing)
  numeric('Image scale (%)','zoom',100,50,400,1,true)
  numeric('Horizontal position','panX',0,-100,100,1,true)
  numeric('Vertical position','panY',0,-100,100,1,true)
  const framingDetails=elt('details');framingDetails.open=false;framingDetails.append(elt('summary',{},'Image framing'));
  for(const key of ['zoom','panX','panY'])framingDetails.append(controls[key].closest('.itb-hf-control'));
  framingDetails.append(elt('small',{},'Fill crops the edges. Fit restores the full image.'));upload.append(framingDetails)
  numeric('Line angle (°)','angle',90,0,179,1,true);
  numeric('Pitch (mm)','pitch',2.4,.35,25,.05,true);
  numeric('Contrast','contrast',1,.4,3,.05,true);
  numeric('Dark-line response','gamma',1,.35,2.8,.05,true);
  numeric('Zone detail','detail',3,1,5,1,true)
  settings.append(elt('small',{},'Higher detail keeps smaller regions.'))
  const invert=elt('input',{type:'checkbox'}),invlabel=elt('label',{class:'itb-hf-check'});
  invlabel.append(invert,document.createTextNode('Invert source tones'));invert.onchange=refresh;settings.append(invlabel);
  const adv=elt('details'),ad=elt('summary',{},'Sheet size and fabrication');
  const origin=controls;
  adv.append(ad);
  numeric('Output width (in)','width',+(env.width/25.4).toFixed(4),.591,78.74,.001);
  numeric('Output height (in)','height',+(env.height/25.4).toFixed(4),.591,78.74,.001);
  numeric('Minimum line or gap (mm)','min',.18,.03,3,.01);
  numeric('Frame clearance (mm)','guard',.1,0,2,.01);
  for(const key of ['width','height','min','guard'])adv.append(origin[key].closest('.itb-hf-control'));
  const help=elt('p',{class:'itb-hf-note'},'90° draws vertical lines. Pitch is measured across the lines, not along them.');
  settings.append(adv,help);
  function captureSource(lossless=false){
    const c=elt('canvas'),w=src.naturalWidth||src.width,h=src.naturalHeight||src.height,scale=Math.min(1,1800/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));c.getContext('2d').drawImage(src,0,0,c.width,c.height);return lossless?c.toDataURL('image/png'):c.toDataURL('image/webp',.97)
  }
  const exports=section('03 · Export');exports.classList.add('itb-hf-exports');
  const add=btn('Add to canvas',async()=>{
    if(!field||!onAddToCanvas||adding||calculating||localTimer)return;
    adding=true;show();
    try{
      const c=elt('canvas');sizing(c,1800);paint(c,outputMode.value);
      await onAddToCanvas({ink:currentCut(outputMode.value),options:opts,zones:resolvedZones,front:c.toDataURL('image/png'),name,sourceImage:captureSource(),halftoneSettings:{controls:Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,+v.value])),fill,invert:invert.checked,outputMode:outputMode.value,overrides:[...overrides],excludedRegions:[...excludedRegions]}});
      onClose=null;committed=true;dirty=false;await writer.clear().catch(()=>{});d.close();
    }catch(err){status.textContent=err?.message||'Could not add this halftone.';}
    finally{adding=false;if(d.open)show();}
  },{class:'itb-hf-primary'});
  const outputMode=elt('select',{'aria-label':'Export polarity'});
  outputMode.append(elt('option',{value:'normal'},'Normal halftone'),elt('option',{value:'inverse'},'Inverse halftone'));
  function exportName(mode,ext){return (name.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,55)||'halftone')+'-'+mode+'.'+ext}
  const svgOut=btn('Cut halftone SVG',()=>{if(!field)return;try{const mode=outputMode.value;download(new Blob([cutSVG(currentCut(mode),opts.width,opts.height,'in')],{type:'image/svg+xml'}),exportName(mode,'svg'))}catch(err){status.textContent=err.message}},{class:'itb-hf-primary'});
  const pngOut=btn('Download PNG',()=>{if(!field)return;const mode=outputMode.value,s=elt('canvas');sizing(s,3600);paint(s,mode);s.toBlob(b=>{if(b)download(b,exportName(mode,'png'))})});
  const reportOut=btn('Download zone report',()=>{if(!field)return;download(new Blob([JSON.stringify({settings:opts,mapping:'connected contours',units:'mm',groups:zoneGroups(),zones:resolvedZones,limitations:'Frame estimates are local. Wide openings may reveal neighboring frames.'},null,2)],{type:'application/json'}),exportName('zone-report','json'))});
  const files=elt('div',{class:'itb-hf-toolbar'});files.append(pngOut);
  exports.append(outputMode,svgOut,elt('small',{},'One layer across all zones. Keep black vinyl and weed white. Choose Inverse to swap them. Zone boundaries are never cut.'));if(onAddToCanvas)exports.append(elt('small',{},hasArtwork?'Opens a halftone sheet and backs up your current artwork in Project Library.':'Adds the artwork and the eligible scanimation zones to Design.'));
  exports.append(files,reportOut,elt('small',{},'SVG declares its physical size in inches; the engine keeps exact metric geometry. Exported artwork alone does not include the animated rear plate.'));
  panel.append(upload,settings,exports);
  const right=elt('div',{class:'itb-hf-panel'});
  const display=elt('section',{class:'itb-hf-preview','aria-label':'Line halftone preview'});
  const tabs=elt('div',{class:'itb-hf-toolbar',role:'group','aria-label':'Preview mode'});
  const preview=elt('canvas',{role:'img','aria-label':'Directional line halftone preview'}),originalPreview=elt('canvas',{role:'img','aria-label':'Original image preview'});
  const gallery=elt('div',{class:'itb-im-gallery itb-hf-gallery'}),left=elt('figure'),rightFigure=elt('figure'),rightCaption=elt('figcaption',{},'HALFTONE');
  left.append(elt('figcaption',{},'ORIGINAL'),originalPreview);rightFigure.append(rightCaption,preview);gallery.append(left,rightFigure);
  let sourceRecord=null,dirty=false,restoringDraft=false,committed=false;let view='compare',camera={zoom:1,panX:0,panY:0},calculating=false,localTimer=0,worker=null,requests=latestOnly(),toneKey='',cachedPixels=null,pixelsWidth=0,pixelsHeight=0,paintCache=null,paintKey='',paintGeneration=0;
  const empty=elt('div',{class:'itb-im-empty'});empty.append(elt('div',{class:'itb-im-empty-icon'},'◫'),elt('strong',{},'Start with an image'),elt('small',{},'A line halftone turns light and shadow into connected optical zones.'),btn('Select file',()=>pick.click(),{class:'itb-im-primary'}),btn('Try a tonal test image',()=>{uploadSeq++;src=demo();name='Tonal test';photoSession=null;sourceRecord=imageBlob(src);frame(false)}));
  const meta=elt('p',{class:'itb-hf-note','aria-live':'polite'});
  const tabsMap={};let restoreOverrides=null,restoreExclusions=null,excludedRegions=new Set(),zonesOn=false,adding=false,mode='normal',src=null,name='',field=null,opts=null,pending=0,uploadSeq=0,toneCanvas=null,toneBox=null,variant=null,resolvedZones=[],zoneSignature='',overrides=new Map(),tone=null;
  for(const [k,label] of [['source','Original'],['normal','Normal'],['inverse','Inverse'],['map','Zones']]){
    tabsMap[k]=btn(label,()=>{
      if(k==='map'){if(calculating)return;zonesOn=!zonesOn;}
      else {if(k==='source'){view=view==='compare'?'single':'compare';show();return}mode=k;outputMode.value=k;refresh();return}
      show();
    },{'aria-pressed':String(mode===k)});
    if(k==='map')tabsMap[k].setAttribute('aria-label','Frame-count zones');tabs.append(tabsMap[k]);
  }
  outputMode.onchange=()=>{mode=outputMode.value;refresh()};
  const compareBtn=tabsMap.source;compareBtn.textContent='Compare';compareBtn.setAttribute('aria-pressed','true');
  const zoomRow=elt('div',{class:'itb-im-selection itb-hf-zoom'}),zoomOut=btn('−',()=>zoomBy(1/1.3),{'aria-label':'Zoom out'}),zoomIn=btn('+',()=>zoomBy(1.3),{'aria-label':'Zoom in'}),fitView=btn('Fit',()=>{camera={zoom:1,panX:0,panY:0};drawPreview()});
  zoomRow.append(meta,zoomOut,zoomIn,fitView);
  display.append(tabs,empty,gallery,zoomRow);if(onAddToCanvas){add.textContent='Use halftone on canvas';add.className='itb-im-primary'}
  const results=elt('div',{class:'itb-hf-results'}),common=section('Common opening widths'),detail=section('Inspect a region');
  const rows=elt('tbody'),table=elt('table'),header=elt('tr');['Width','Polarity','Frames','Areas'].forEach(v=>header.append(elt('th',{scope:'col'},v)));
  const thead=elt('thead');thead.append(header);table.append(thead,rows);
  const inspector=elt('select',{'aria-label':'Inspect region'}),detailText=elt('div',{'aria-live':'polite'}),zoneCount=elt('strong',{class:'itb-hf-count'});
  const localAngle=elt('input',{type:'range',min:0,max:179,step:1,value:90,'aria-label':'Selected region line angle slider'});
  const localNumber=elt('input',{type:'number',min:0,max:179,step:1,value:90,'aria-label':'Selected region line angle',inputmode:'decimal'});
  const localWrap=elt('div',{class:'itb-hf-control'}),localField=elt('div',{class:'itb-hf-field'});
  const localDial=directionDial({get:()=>+localNumber.value,set:v=>setAngle(v),period:180,label:'Selected region line angle'});dials.push(localDial);
  localField.append(localDial.box,localAngle,localNumber);localWrap.append(elt('label',{},'Region line angle (°)'),localField);
  const reset=btn('Use global angle',()=>{const z=field?.zones[+inspector.value];if(z&&!calculating){clearTimeout(localTimer);localTimer=0;overrides.delete(z.id);updateRegions();paintGeneration++;show()}});
  function setAngle(value){
    const z=field?.zones[+inspector.value];if(!z||calculating||!Number.isFinite(value))return;
    const a=direction(value);localAngle.value=localNumber.value=a;localDial.update();if(a===opts.angle)overrides.delete(z.id);else overrides.set(z.id,a);saveChange();
    clearTimeout(localTimer);add.disabled=svgOut.disabled=pngOut.disabled=reportOut.disabled=true;
    localTimer=setTimeout(()=>{localTimer=0;updateRegions();paintGeneration++;zonesOn=true;show()},170)
  }
  localAngle.oninput=()=>setAngle(+localAngle.value);
  localNumber.onchange=()=>setAngle(+localNumber.value);
  inspector.onchange=()=>{zonesOn=true;setDock('region');show()}
  let restoreIndex=null;let zonePaths=[],measurementCache=new Map(),baseCache=null,baseKey="";
  function hit(e,c){
    if(!field||calculating)return;
    const b=c.getBoundingClientRect(),p=toWorld(camera,{x:(e.clientX-b.left)/b.width*c.width,y:(e.clientY-b.top)/b.height*c.height},c.width,c.height);
    const ctx=preview.getContext('2d'),x=p.x/c.width*opts.width,y=p.y/c.height*opts.height;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);const id=zonePaths.findIndex(path=>ctx.isPointInPath(path,x,y,'evenodd'));ctx.restore();
    if(id>=0){inspector.value=String(id);zonesOn=true;setDock('region');show()}
  }
  function zoomBy(ratio,p){if(!field)return;const pt=p||{x:preview.width/2,y:preview.height/2};camera=anchoredZoom(camera,pt,pt,ratio,preview.width,preview.height);drawPreview()}
  for(const canvas of [preview,originalPreview]){
    const touches=new Map();let moved=false,first=null;
    const pos=e=>{const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}};
    canvas.onwheel=e=>{if(!field)return;e.preventDefault();zoomBy(e.deltaY>0?1/1.16:1.16,pos(e))};
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,pos(e));if(touches.size===1){first=pos(e);moved=false}else moved=true};
    canvas.onpointermove=e=>{if(!touches.has(e.pointerId)||!field)return;const before=[...touches.values()],next=pos(e);touches.set(e.pointerId,next);const after=[...touches.values()];if(after.length===2){camera=anchoredZoom(camera,midpoint(...before),midpoint(...after),distance(...after)/Math.max(1,distance(...before)),canvas.width,canvas.height);moved=true;drawPreview()}else if(camera.zoom>1&&(moved||distance(first,next)>5)){moved=true;camera=anchoredZoom(camera,before[0],next,1,canvas.width,canvas.height);drawPreview()}};
    canvas.onpointerup=e=>{touches.delete(e.pointerId);if(!touches.size&&!moved)hit(e,canvas)};
    canvas.onpointercancel=()=>{touches.clear();moved=true};
  }
  common.append(table,elt('small',{},'Groups use median opening width (rounded to 0.1 mm). Frames use a wider sampled opening and clearance, capped at 12.'));
  const includeZone=btn('Remove animation zone',()=>{const z=field?.zones[+inspector.value];if(!z)return;if(excludedRegions.has(z.id))excludedRegions.delete(z.id);else excludedRegions.add(z.id);paintKey='';updateRegionStatus();show()});
  detail.append(inspector,zoneCount,localWrap,reset,includeZone,elt('small',{},'Reorient only this connected thickness region. The tonal shading stays locked; seams may need a physical test.'),detailText);
  const photo=createPhotoMaskPanel({hasArtwork,apply:async contents=>{if(!onAddToCanvas)throw Error('Open this studio from Create.');await onAddToCanvas(contents);d.close()}});
  const dockTabs=elt('div',{class:'itb-im-segmented itb-hf-dock-tabs'}),globalTab=btn('Line & tone',()=>setDock('global'),{'aria-pressed':'true'}),regionTab=btn('Selected zone',()=>{if(field)setDock('region')},{'aria-pressed':'false'});dockTabs.append(globalTab,regionTab);
  const tools=elt('details',{class:'itb-hf-more'});tools.append(elt('summary',{},'Image framing & exports'),upload,exports,common);
  const inspectorDock=elt('aside',{class:'itb-hf-inspector'}),dockBody=elt('div',{class:'itb-hf-dock-body'});
  function setDock(next){d.dataset.dock=next;globalTab.setAttribute('aria-pressed',String(next==='global'));regionTab.setAttribute('aria-pressed',String(next==='region'));settings.hidden=next==='region';detail.hidden=next!=='region'}
  dockBody.append(settings,detail,tools);inspectorDock.append(dockTabs,dockBody);setDock('global');
  const footer=elt('div',{class:'itb-im-footer itb-hf-footer'}),actions=elt('div',{class:'itb-im-actions'});actions.append(add,close);footer.append(status,actions);
  body.className='itb-hf-workbody';body.append(display,inspectorDock,photo.panel);root.append(heading,body,footer);d.append(root);document.body.append(d);lay();
  const writer=draftWriter('halftone',()=>src&&sourceRecord&&dirty?{source:sourceRecord,name,photoSession,controls:Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,+v.value])),fill,invert:invert.checked,outputMode:outputMode.value,overrides:[...(restoreOverrides||overrides)],excludedRegions:[...(restoreExclusions||excludedRegions)],view,camera,zonesOn,mode,dock:d.dataset.dock,selectedIndex:inspector.selectedIndex}:null,t=>{draftStatus.textContent=t});
  function saveChange(){if(src&&sourceRecord&&!restoringDraft&&d.open){dirty=true;writer.change()}}
  function switchMode(next){
    studioMode=next;d.dataset.mode=next;framingDetails.open=next==='halftone';settings.querySelector('h3').textContent=next==='photo'?'02 · Sheet size':'02 · Lines and tone';
    halfButton.setAttribute('aria-pressed',String(next==='halftone'));photoButton.setAttribute('aria-pressed',String(next==='photo'));
    display.hidden=results.hidden=exports.hidden=next==='photo';photo.panel.hidden=next!=='photo';
    if(src)compute();else show()
  }
  const regionState=z=>regionReadiness(z,opts,excludedRegions);
  function regionOption(z,i){const state=regionState(z);return 'Region '+(i+1)+' · '+(state.ready?(z.polarity==='inverse'?'−':'+')+state.frames+(state.experimental?'*':''):reviewLabel(state)+' · static')+(overrides.has(z.id)?' · '+z.angle+'°':'')}
  function updateRegionStatus(){const ready=resolvedZones.filter(r=>regionState(r).ready).length;status.textContent=ready+' editable · '+(resolvedZones.length-ready)+' static / excluded · tap either preview'}
  function updateRegions(){resolvedZones=field.zones.map(z=>{if(!overrides.has(z.id))return z;const a=overrides.get(z.id),prior=measurementCache.get(z.id);if(prior?.angle===a)return prior;const next=measureRegion(z,opts,variant(a),a);measurementCache.set(z.id,next);return next;});if(inspector.options.length===resolvedZones.length)resolvedZones.forEach((z,i)=>{inspector.options[i].textContent=regionOption(z,i)});if(!calculating)updateRegionStatus()}
  function currentCut(m){return overrides.size?directionalContours(field,opts,m,overrides,variant):contours(field,opts,m)}
  function zoneGroups(){const groups=new Map();for(const z of resolvedZones){if(!z.count)continue;const opening=Math.round(z.opening*10)/10,k=[opening,z.polarity,z.frames].join(':');const g=groups.get(k)||{opening,polarity:z.polarity,frames:z.frames,tiles:0};g.tiles++;groups.set(k,g)}return [...groups.values()].sort((a,b)=>b.tiles-a.tiles||b.frames-a.frames)}
  function updateRows(){rows.replaceChildren(...zoneGroups().slice(0,7).map(g=>{const row=elt('tr');for(const v of [mm(g.opening),g.polarity==='normal'?'+ Normal':'− Inverse',String(g.frames),String(g.tiles)])row.append(elt('td',{},v));return row}))}
  const get=(k,a,b,fb)=>controls[k].value!==''&&Number.isFinite(+controls[k].value)?clamp(+controls[k].value,a,b):fb;
  function sizing(c,limit){const f=limit/Math.max(opts.width,opts.height);c.width=Math.round(opts.width*f);c.height=Math.round(opts.height*f)}
  function fit(c,dst){
    const {x,y,width:rw,height:rh}=imageBox(c.width,c.height,src.naturalWidth||src.width,src.naturalHeight||src.height,opts)
    dst.fillStyle='#fff';dst.fillRect(0,0,c.width,c.height)
    dst.drawImage(src,x,y,rw,rh)
    return {w:rw/c.width*opts.width,h:rh/c.height*opts.height};
  }
  function path(c,points){
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();c.fill();
  }
  function paint(c,v,overlay=false){
    const ctx=c.getContext('2d');
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    if(v==='source')fit(c,ctx);
    ctx.scale(c.width/opts.width,c.height/opts.height);ctx.fillStyle='#000';
    if(v!=='source'){
      const k=v==='inverse'?'gaps':'bars';
      for(const line of field[k])path(ctx,line);
      for(const z of field.zones)if(overrides.has(z.id)){
        ctx.save();ctx.clip(new Path2D(z.d),'evenodd');ctx.fillStyle='#fff';ctx.fillRect(0,0,opts.width,opts.height);
        ctx.fillStyle='#000';for(const line of variant(overrides.get(z.id))[k])path(ctx,line);ctx.restore()
      }
    }
    if(overlay)paintOverlay(c);
  }
  function paintOverlay(c){
    const ctx=c.getContext('2d');ctx.setTransform(c.width/opts.width,0,0,c.height/opts.height,0,0);
    const pick=+inspector.value,unit=Math.max(opts.width,opts.height)/110
    const paths=zonePaths
    resolvedZones.forEach((z,i)=>{
      const state=regionState(z)
      ctx.fillStyle=!state.ready?'#70747b55':z.polarity==='inverse'?'#ba126a66':'#00627866'
      ctx.fill(paths[i],'evenodd')
      ctx.strokeStyle=!state.ready?'#a3aab6dd':z.polarity==='inverse'?'#ff75b8bb':'#46ecffbb'
      ctx.setLineDash(!state.ready?[unit*.42,unit*.3]:[]);ctx.lineWidth=unit*.13;ctx.stroke(paths[i]);ctx.setLineDash([])
    })
    ctx.strokeStyle='#fff';ctx.lineWidth=unit*.37;if(paths[pick])ctx.stroke(paths[pick])
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
    const used=[]
    for(const i of [pick,...resolvedZones.keys()]){
      const z=resolvedZones[i];if(!z)continue;const x=z.cx,y=z.cy
      if((i!==pick&&z.radius<unit*1.2)||used.some(([a,b])=>Math.abs(x-a)<unit*5&&Math.abs(y-b)<unit*3))continue
      used.push([x,y])
      const state=regionState(z),label=state.ready?(z.polarity==='inverse'?'−':'+')+state.frames+(state.experimental?'*':''):reviewLabel(state)
      ctx.font='bold '+unit*(state.ready?2.25:1.5)+'px monospace';ctx.fillStyle=state.ready?'#fff':'#c1c9d1'
      ctx.lineWidth=unit*.65;ctx.strokeStyle='#101014'
      ctx.strokeText(label,x,y);ctx.fillText(label,x,y)
    }
  }
  function drawPreview(){saveChange();
    if(!field||!opts||calculating)return;
    const key=[paintGeneration,mode,zonesOn,zonesOn?inspector.value:''].join(':');
    const bkey=[paintGeneration,mode].join(':');
    if(!baseCache||baseKey!==bkey){const cut=elt('canvas'),orig=elt('canvas');sizing(cut,900);sizing(orig,900);paint(cut,mode,false);paint(orig,'source',false);baseCache={cut,orig};baseKey=bkey}
    if(!paintCache||paintKey!==key){const cut=elt('canvas');cut.width=baseCache.cut.width;cut.height=baseCache.cut.height;const ctx=cut.getContext('2d');ctx.drawImage(baseCache.cut,0,0);if(zonesOn)paintOverlay(cut);paintCache={cut,orig:baseCache.orig};paintKey=key}
    for(const [out,base] of [[preview,paintCache.cut],[originalPreview,paintCache.orig]]){
      if(out.width!==base.width||out.height!==base.height){out.width=base.width;out.height=base.height}
      const ctx=out.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#08090c';ctx.fillRect(0,0,out.width,out.height);ctx.setTransform(camera.zoom,0,0,camera.zoom,out.width*(1-camera.zoom)/2+camera.panX,out.height*(1-camera.zoom)/2+camera.panY);ctx.drawImage(base,0,0);ctx.resetTransform();
    }
  }
  function show(){
    saveChange();
    if(studioMode==='photo'){display.hidden=results.hidden=exports.hidden=true;photo.panel.hidden=false;return}
    photo.panel.hidden=true;display.hidden=exports.hidden=false;
    for(const [k,b] of Object.entries(tabsMap)){b.disabled=!field;b.setAttribute('aria-pressed',String(k==='map'?zonesOn:k===mode))}
    regionTab.disabled=!field;zoomRow.hidden=!field;empty.hidden=!!field;gallery.hidden=!field;preview.hidden=!field;results.hidden=!field;
    svgOut.disabled=pngOut.disabled=reportOut.disabled=!field||calculating||!!localTimer;add.disabled=!field||adding||calculating||!!localTimer;
    if(!field)return;
    gallery.hidden=!field;left.hidden=view==='single';gallery.dataset.single=String(view==='single');rightCaption.textContent=mode==='inverse'?'INVERSE':'HALFTONE';compareBtn.setAttribute('aria-pressed',String(view==='compare'));drawPreview();
    const z=resolvedZones[+inspector.value];if(!z)return;const state=regionState(z);resolvedZones.forEach((r,i)=>{if(inspector.options[i])inspector.options[i].textContent=regionOption(r,i)});zoneCount.textContent=state.experimental?'2 frames · possible overlap':state.ready?z.frames+' optical slots · '+(z.polarity==='inverse'?'inverse / dark':'normal / light'):reviewCaption(state);includeZone.textContent=excludedRegions.has(z.id)?'Restore animation zone':'Remove animation zone';localAngle.value=localNumber.value=z.angle??opts.angle;localDial.update();reset.disabled=!overrides.has(z.id)||calculating;updateRows();
    meta.textContent=zonesOn?'Cyan + light gaps · Pink − dark lines · Gray static / not animation-ready':mm(opts.pitch)+' pitch · '+opts.angle+'° · '+(+(opts.width/25.4).toFixed(3))+' × '+(+(opts.height/25.4).toFixed(3))+' in';
    detailText.replaceChildren(elt('p',{},'Dark bar '+mm(z.bar)+' · Light gap '+mm(z.gap)),elt('p',{class:'itb-hf-polarity'},state.experimental?'One slot measured. Images and GIFs enabled. Frames may overlap.':state.ready?caption(z.polarity)+' · '+(z.signedFrames>0?'+':'')+z.signedFrames+' frames estimated':reviewCaption(state)),elt('small',{},'Normal: '+z.gapFrames+' · Inverse: '+z.barFrames+' · Width spread '+mm(z.spread)+(z.spread>.2?' · mixed widths; split or simplify before cutting.':'.')));if(!state.ready&&state.reason!=='excluded')detailText.append(elt('small',{},'This cut still remains in the artwork. For multiple poses, try another angle or adjust the pitch and opening while checking the measured size.'));
  }
  async function compute(){
    if(!src||!d.open)return;
    const id=requests.begin();calculating=true;clearTimeout(localTimer);localTimer=0;status.textContent='Calculating lines and frame-count zones…';add.disabled=svgOut.disabled=pngOut.disabled=reportOut.disabled=true;
    const width=+(get('width',15/25.4,2000/25.4,env.width/25.4)*25.4).toFixed(4),height=+(get('height',15/25.4,2000/25.4,env.height/25.4)*25.4).toFixed(4);
    const pitch=Math.max(Math.hypot(width,height)/1050,get('pitch',.35,25,2.4));
    opts={fill,zoom:get('zoom',50,400,100),panX:get('panX',-100,100,0),panY:get('panY',-100,100,0),detail:[96,42,18,8,3][Math.round(get('detail',1,5,3))-1],outputMode:outputMode.value,width,height,pitch,angle:get('angle',0,179,90),min:Math.min(pitch*.45,get('min',.03,3,.18)),contrast:get('contrast',.4,3,1),gamma:get('gamma',.35,2.8,1),invert:invert.checked,guard:get('guard',0,2,.1)};
    const nextToneKey=JSON.stringify([uploadSeq,width,height,fill,opts.zoom,opts.panX,opts.panY]);
    if(toneKey!==nextToneKey){toneKey=nextToneKey;toneCanvas=elt('canvas');sizing(toneCanvas,780);const ctx=toneCanvas.getContext('2d',{willReadFrequently:true});toneBox=fit(toneCanvas,ctx);pixelsWidth=toneCanvas.width;pixelsHeight=toneCanvas.height;cachedPixels=ctx.getImageData(0,0,pixelsWidth,pixelsHeight).data}
    tone=rasterTone(cachedPixels,pixelsWidth,pixelsHeight,opts);
    const photoKey=JSON.stringify([uploadSeq,width,height,fill,opts.zoom,opts.panX,opts.panY]);
    if(studioMode==='photo'){
      status.textContent=name+' · '+(+(toneBox.w/25.4).toFixed(3))+' × '+(+(toneBox.h/25.4).toFixed(3))+' in';
      photo.setSource(toneCanvas,opts,name,photoKey,()=>{const c=elt('canvas');sizing(c,2800);fit(c,c.getContext('2d'));return c.toDataURL('image/webp',.97)});show();return
    }
    const signature=JSON.stringify([uploadSeq,width,height,fill,opts.zoom,opts.panX,opts.panY,opts.pitch,opts.min,opts.contrast,opts.gamma,opts.invert,opts.detail,opts.angle]);
    if(signature!==zoneSignature){overrides.clear();excludedRegions.clear();zoneSignature=signature;if(restoreOverrides){overrides=new Map(restoreOverrides);restoreOverrides=null}if(restoreExclusions){excludedRegions=new Set(restoreExclusions);restoreExclusions=null}}
    const prior=field?.zones[+inspector.value];
    try{
      const options=opts,px=cachedPixels,width=pixelsWidth,height=pixelsHeight;
      if(worker)worker.terminate();worker=null;
      let next;
      try{next=await new Promise((resolve,reject)=>{worker=new Worker(new URL('./halftone-worker.mjs?v=108',import.meta.url),{type:'module'});worker.onmessage=({data})=>{worker?.terminate();worker=null;if(data.error)reject(Error(data.error));else resolve(data.field)};worker.onerror=e=>{worker?.terminate();worker=null;reject(Error(e.message||'Geometry worker unavailable'))};worker.postMessage({id,options,pixels:px,width,height})})}
      catch(e){if(!requests.current(id)||!d.open)return;next=makeField(options,tone)}
      if(!requests.current(id)||!d.open)return;
      field=next;variant=variantCache(opts,tone);measurementCache.clear();zonePaths=field.zones.map(z=>new Path2D(z.d));updateRegions();paintGeneration++;calculating=false;dials.forEach(d=>d.update())
    }catch(e){if(requests.current(id)){calculating=false;status.textContent=e.message||'Unable to calculate halftone';}return}
    inspector.replaceChildren(...resolvedZones.map((z,i)=>elt('option',{value:i},regionOption(z,i))))
    if(prior){
      const ctx=toneCanvas.getContext('2d')
      inspector.selectedIndex=Math.max(0,field.zones.findIndex(z=>ctx.isPointInPath(new Path2D(z.d),prior.cx,prior.cy,'evenodd')))
    }
    if(restoreIndex!==null){inspector.selectedIndex=Math.min(Math.max(0,restoreIndex),inspector.options.length-1);restoreIndex=null}
    updateRows();
    sourceTitle.textContent=name+' · '+(+(opts.width/25.4).toFixed(3))+' × '+(+(opts.height/25.4).toFixed(3))+' in';updateRegionStatus();
    show();
  }
  function refresh(){saveChange();clearTimeout(pending);requests.cancel();if(worker){worker.terminate();worker=null}if(!src)return;calculating=true;add.disabled=svgOut.disabled=pngOut.disabled=reportOut.disabled=true;status.textContent='Updating halftone…';pending=setTimeout(compute,180)}
  pick.onchange=()=>{const f=pick.files?.[0];pick.value='';if(f)loadImage(f)};
  d.addEventListener('paste',event=>{
    const image=Array.from(event.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(image){event.preventDefault();event.stopPropagation();loadImage(image)}else if(event.target===paste){event.preventDefault();status.textContent="Copy the image itself, then long-press here and choose Paste."}
  });
  async function loadImage(f){
    status.textContent='Opening image…';
    if(f.size>20*1024*1024){status.textContent='Choose an image under 20 MB.';return;}
    const url=URL.createObjectURL(f);
    try{photoSession=null;await decodeSource(url,f.name.replace(/\.[^.]+$/,'')||'Pasted image')}
    finally{URL.revokeObjectURL(url)}
  }
  async function decodeSource(url,label,restore=null){
    const seq=++uploadSeq,im=new Image();
    pickerHelp.open=false;
    try{im.src=url;await im.decode();if(seq!==uploadSeq||!d.open)return;src=im;sourceRecord=Promise.resolve(await sourceBlob(url,im));if(seq!==uploadSeq||!d.open)return;name=label;camera={zoom:1,panX:0,panY:0};paste.blur();
      if(restore){fill=!!restore.fill;for(const [k,v] of Object.entries(restore.controls||{})){const input=controls[k];if(input&&Number.isFinite(v)){input.value=v;const range=input.parentNode.querySelector('input[type=range]');if(range)range.value=v}}invert.checked=!!restore.invert;outputMode.value=restore.outputMode==='inverse'?'inverse':'normal';mode=outputMode.value;fitBtn.setAttribute('aria-pressed',String(!fill));fillBtn.setAttribute('aria-pressed',String(fill));restoreOverrides=(restore.overrides||[]).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isFinite(x[1]));restoreExclusions=Array.isArray(restore.excludedRegions)?restore.excludedRegions:[];zonesOn=restore.zonesOn??restoreOverrides.length>0;if(restore.view)view=restore.view;if(restore.camera)camera=restore.camera;if(restore.dock)setDock(restore.dock);if(Number.isFinite(restore.selectedIndex))restoreIndex=restore.selectedIndex;refresh()}else frame(false)}
    catch{if(seq===uploadSeq)status.textContent='Could not open that image. Try PNG, JPEG or WebP.';}
  };
  d.addEventListener('close',()=>{if(dirty&&!committed)d._finished=writer.finish();else writer.stop();clearTimeout(pending);clearTimeout(localTimer);requests.cancel();worker?.terminate();uploadSeq++;ro.disconnect();window.removeEventListener('resize',lay);document.removeEventListener('click',nav,true);document.removeEventListener('keydown',keydown);dials.forEach(d=>d.destroy());d.remove();if(active===d)active=null;if(previous?.isConnected)previous.focus();onClose?.()},{once:true});
  d.dataset.mode=studioMode;settings.querySelector('h3').textContent=studioMode==='photo'?'02 · Sheet size':'02 · Lines and tone';photo.panel.hidden=studioMode!=='photo';photo.render();show();async function start(){
    const draft=recoveryDraft||await readCreateDraft('halftone');if(!d.open)return;
    if(draft?.source&&(recoveryDraft||!switchingSource||photoSession&&draft.photoSession===photoSession)&&(recoveryDraft||!initialSource||photoSession&&draft.photoSession===photoSession||window.confirm('Resume your saved halftone draft for '+draft.name+'? Choose Cancel to open the current artwork instead.'))){
      const url=URL.createObjectURL(draft.source);photoSession=draft.photoSession;try{await decodeSource(url,draft.name,draft);draftStatus.textContent='Draft restored'}finally{URL.revokeObjectURL(url)}return
    }
    if(initialSource)void decodeSource(initialSource,initialName||'Current artwork',initialSettings);
  }void start();
}
