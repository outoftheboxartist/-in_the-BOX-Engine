// Create layer list and see-through preview. Plain source: edit this file directly.
// Everything in `view` (see-through amount, eye toggles, art opacity) is screen-only.
// It never changes the artwork, the cut file or the print file.
import {opticalValues} from './quick-optics.mjs?v=111'
import {placement} from '../halftone-studio/placement.mjs?v=120'
export const freshView=()=>({front:100,art:{}})
const NS='http://www.w3.org/2000/svg'
const SIDE={top:'data-inthebox-mask-art',bottom:'data-editor-rear-art'}
const arrows=['→','↘','↓','↙','←','↖','↑','↗']
export const arrowFor=a=>arrows[Math.round((((a%360)+360)%360)/45)%8]
const normal=a=>Math.round((((a%360)+360)%360)*10)/10

/** Apply one setting while keeping the slit small enough for every frame to fit. */
export function tuneZone(row,change){
 const v=opticalValues(row,change),rad=v.angle*Math.PI/180
 const opening=Math.max(.05,Math.min(v.opening,+(v.pitch/v.frames-.06).toFixed(3)))
 return {...row,frameCount:v.frames,slitPitchMm:v.pitch,windowWidth:v.frames>1?opening:v.opening,isStatic:v.frames===1,revealDirection:{angle:v.angle,dx:Math.cos(rad),dy:Math.sin(rad)}}
}

/** Small outline + color per zone so a layer can be found by its shape. */
export function zoneThumbs(svg){
 const out={};if(!svg)return out
 const doc=new DOMParser().parseFromString(svg.replace(/href="data:[^"]*"/g,''),'image/svg+xml')
 for(const n of doc.querySelectorAll('[data-zone-id]')){
  const color=n.getAttribute('data-trace-color'),num=k=>Number(n.getAttribute(k))||0
  let d=n.getAttribute('d')||'',pts=[]
  if(n.localName==='rect'){const x=num('x'),y=num('y'),w=num('width'),h=num('height');d='M'+x+' '+y+'h'+w+'v'+h+'h'+-w+'z';pts=[[x,y],[x+w,y+h]]}
  else if(n.localName==='polygon'){pts=[...(n.getAttribute('points')||'').matchAll(/(-?[\d.]+)[\s,]+(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);d='M'+pts.map(p=>p.join(' ')).join('L')+'z'}
  else if(d&&/^[MLZ\d\s.,-]+$/.test(d)){
   const rings=d.split(/(?=M)/).map(r=>[...r.matchAll(/(-?[\d.]+)[\s,]+(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]])).filter(r=>r.length>2)
   pts=rings.flat();const step=Math.max(1,Math.ceil(pts.length/160))
   d=rings.sort((a,b)=>b.length-a.length).slice(0,10).map(r=>'M'+r.filter((_,i)=>!(i%step)).map(p=>p.join(' ')).join('L')+'z').join('')
  }else d=''
  if(!pts.length||!d){out[n.getAttribute('data-zone-id')]={color};continue}
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  for(const [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  out[n.getAttribute('data-zone-id')]={d,color,box:[x0,y0,Math.max(.1,x1-x0),Math.max(.1,y1-y0)].join(' ')}
 }
 return out
}

// A placed image is drawn to its own sheet-sized picture once, then reused.
const placed=new Map()
function placedUrl(layer,w,h){
 if(layer.baked&&!layer.x&&!layer.y&&!layer.rotation&&layer.scale===1)return layer.photo
 const key=[layer.id,layer.x,layer.y,layer.scale,layer.rotation,layer.baked,w/h,layer.photo.length].join('|')
 if(placed.has(key))return placed.get(key)
 const job=(async()=>{
  const im=new Image();im.src=layer.photo;await im.decode()
  const c=document.createElement('canvas'),s=1000/Math.max(w,h);c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s))
  const g=c.getContext('2d');g.translate(c.width*(.5+layer.x/100),c.height*(.5+layer.y/100));g.rotate(layer.rotation*Math.PI/180)
  const fit=layer.baked?null:Math.min(c.width/im.width,c.height/im.height)*layer.scale,iw=fit?im.width*fit:c.width*layer.scale,ih=fit?im.height*fit:c.height*layer.scale
  g.drawImage(im,-iw/2,-ih/2,iw,ih);const url=c.toDataURL('image/webp',.9);placed.set(key,url);return url
 })()
 if(placed.size>24)placed.delete(placed.keys().next().value)
 placed.set(key,job);return job
}
export const isPeeking=(view,hidden={})=>view.front<100||Object.values(view.art).some(v=>v.off||v.opacity<100)||Object.values(hidden).some(Boolean)

/** Re-draw the sheet as stacked layers inside the live canvas only. */
export function previewLayers(svg,{art,view,hidden={},rows={},sources={}}){
 svg.querySelectorAll('[data-layer-preview]').forEach(n=>n.remove())
 for(const n of svg.querySelectorAll('[data-preview-was]')){const was=n.getAttribute('data-preview-was');was?n.setAttribute('display',was):n.removeAttribute('display');n.removeAttribute('data-preview-was')}
 const zones=[...svg.querySelectorAll('[data-zone-id]')],front=view.front/100
 zones.forEach(z=>z.setAttribute('stroke-opacity',String(Math.max(.25,front))))
 if(!isPeeking(view,hidden))return false
 const make=(name,attrs,parent)=>{const n=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n}
 const vb=svg.viewBox.baseVal,box={x:vb.x,y:vb.y,width:vb.width,height:vb.height},root=make('g',{'data-layer-preview':'true','pointer-events':'none'})
 const originals=[...svg.querySelectorAll('image['+SIDE.top+'],image['+SIDE.bottom+']')]
 for(const n of originals){n.setAttribute('data-preview-was',n.getAttribute('display')||'');n.setAttribute('display','none')}
 const draw=(layer,parent)=>{
  const v=view.art[layer.id]||{};if(layer.hidden||v.off)return
  const n=make('image',{...box,preserveAspectRatio:'none',opacity:(v.opacity??100)/100},parent),url=placedUrl(layer,vb.width,vb.height)
  if(typeof url==='string')n.setAttribute('href',url);else url.then(u=>n.setAttribute('href',u)).catch(()=>n.remove())
 }
 const back=make('g',{},root);art.filter(l=>l.side==='bottom').forEach(l=>draw(l,back))
 const clipId='layer-peek-'
 for(const z of zones){
  const id=z.getAttribute('data-zone-id'),row=rows[id],src=sources[row?.sourceId]
  if(!src?.frames?.length||hidden[id]||row.muted||!z.getBBox)continue
  const p=placement(z.getBBox(),src,row),clip=make('clipPath',{id:clipId+id},root),shape=z.cloneNode(false);for(const a of [...shape.attributes])if(!['d','x','y','width','height','points','cx','cy','r','rx','ry','transform','clip-rule'].includes(a.name))shape.removeAttribute(a.name);clip.append(shape)
  const g=make('g',{'clip-path':'url(#'+clipId+id+')'},back);make('image',{href:src.frames[row.selectedFrameIndices?.[0]??0]||src.frames[0],x:-p.w/2,y:-p.h/2,width:p.w,height:p.h,preserveAspectRatio:'none',transform:'translate('+p.x+' '+p.y+') rotate('+p.angle+')'},g)
 }
 const top=make('g',{opacity:front},root),gone=zones.filter(z=>hidden[z.getAttribute('data-zone-id')])
 if(gone.length){
  // A hidden zone is lifted out of the front art, so the layer beneath shows.
  const mask=make('mask',{id:'layer-peek-mask',maskUnits:'userSpaceOnUse',...box},root);make('rect',{...box,fill:'#fff'},mask)
  for(const z of gone){const c=z.cloneNode(false);for(const a of ['id','class','style','role','opacity','data-zone-id','fill-opacity','stroke-opacity','filter'])c.removeAttribute(a);c.setAttribute('fill','#000');c.setAttribute('stroke','#000');c.setAttribute('stroke-width','.3');mask.append(c)}
  top.setAttribute('mask','url(#layer-peek-mask)')
 }
 art.filter(l=>l.side==='top').forEach(l=>draw(l,top))
 const anchor=originals[0]
 if(anchor?.parentNode===svg)svg.insertBefore(root,anchor);else{const guide=svg.querySelector('[data-fixed-sheet-guide]');guide?guide.after(root):svg.prepend(root)}
 return true
}

const eye=on=>'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'+(on?'':'M3 3l18 18')
export function LayerList({R,svg,zones,rows,art=[],artBusy,view,setView,selectedId,onSelect,onChange,onRename,onAdvanced,hidden={},onToggleHidden,onShowAll,soloId,onSolo,onMute,onDuplicate,onDeleteZone,onMove,onEditArt,onPrintArt,onAddArt,conflicts=[],skip}){
 const h=R.createElement,[query,setQuery]=R.useState(''),[open,setOpen]=R.useState(null),list=R.useRef(null),fromList=R.useRef(false),lastSvg=R.useRef(null)
 const thumbs=R.useMemo(()=>{try{return zoneThumbs(svg)}catch{return {}}},[svg])
 const icon=(d,size=16)=>h('svg',{viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d}))
 const all=zones.filter(z=>!skip?.(z,rows[z.id])).sort((a,b)=>(rows[b.id]?.zOrder??0)-(rows[a.id]?.zOrder??0))
 const q=query.trim().toLowerCase(),nameOf=z=>rows[z.id]?.zoneName||z.defaultName
 const shown=all.filter(z=>!q||nameOf(z).toLowerCase().includes(q)||(rows[z.id]?.frameCount+'f')===q)
 const pictures=[...art.filter(l=>l.side==='top').reverse(),...art.filter(l=>l.side==='bottom').reverse()].filter(l=>!q||l.name.toLowerCase().includes(q)||(l.side==='top'?'front':'back').includes(q))
 const peeking=isPeeking(view,hidden)||!!soloId
 const toggle=(id,part)=>setOpen(o=>o?.id===id&&o.part===part?null:{id,part})
 const pick=id=>{fromList.current=true;onSelect(id)}
 R.useEffect(()=>{const fresh=lastSvg.current!==svg;lastSvg.current=svg;if(fresh){list.current?.scrollTo(0,0);fromList.current=false;return}if(fromList.current){fromList.current=false;return}if(selectedId)list.current?.querySelector('[data-layer="'+CSS.escape(selectedId)+'"]')?.scrollIntoView({block:'nearest'})},[selectedId])
 const setArt=(id,change)=>setView(v=>({...v,art:{...v.art,[id]:{...v.art[id],...change}}}))
 const field=(label,value,min,max,step,change,unit='')=>{
  const put=v=>{if(Number.isFinite(v))change(Math.max(min,Math.min(max,v)))}
  return h('div',{className:'ly-field'},h('span',null,label),h('button',{type:'button','aria-label':'Lower '+label,onClick:()=>put(+(value-step).toFixed(3))},'−'),h('input',{type:'range',min,max,step,value,'aria-label':label,onChange:e=>put(+e.target.value)}),h('button',{type:'button','aria-label':'Raise '+label,onClick:()=>put(+(value+step).toFixed(3))},'+'),h('output',null,(+value.toFixed(2))+unit))
 }
 const head=(id,{on,toggleEye,thumb,name,note,selected,main,chips,more,dim})=>h('div',{className:'ly-head','data-dim':!!dim},
  h('button',{type:'button',className:'ly-eye','aria-pressed':on,'aria-label':(on?'Hide ':'Show ')+name,title:'Show or hide on screen only. Print is not affected.',onClick:toggleEye},icon(eye(on))),
  h('button',{type:'button',className:'ly-name','aria-current':selected?'true':undefined,onClick:main},thumb,h('span',null,name,note&&h('small',null,note))),
  chips,h('button',{type:'button',className:'ly-more','aria-expanded':open?.id===id&&open.part==='more','aria-label':'More for '+name,onClick:()=>toggle(id,'more')},'⋯'))
 const artRow=l=>{
  const v=view.art[l.id]||{},on=!v.off,amount=v.opacity??100,part=open?.id===l.id&&open.part,side=l.side==='top'?'Front':'Back',name=l.name==='Existing front artwork'?'Front image':l.name==='Existing rear artwork'?'Back image':l.name
  return h('li',{key:l.id,'data-layer':l.id,className:'ly-row','data-side':l.side},
   head(l.id,{on,toggleEye:()=>setArt(l.id,{off:on}),thumb:h('img',{src:l.photo,alt:''}),name,note:l.hidden?side+' · not printed':side,dim:!on||l.hidden,main:()=>toggle(l.id,'opacity'),
    chips:h('button',{type:'button',className:'ly-chip','aria-expanded':part==='opacity','aria-label':name+' opacity '+amount+'%',onClick:()=>toggle(l.id,'opacity')},amount+'%')}),
   part==='opacity'&&h('div',{className:'ly-edit'},field('Opacity',amount,0,100,5,x=>setArt(l.id,{opacity:x}),'%')),
   part==='more'&&h('div',{className:'ly-edit ly-actions'},h('button',{type:'button',disabled:artBusy,onClick:()=>onEditArt(l)},'Move or resize'),h('button',{type:'button',disabled:artBusy,onClick:()=>onPrintArt(l)},l.hidden?'Include in print':'Leave out of print')))
 }
 const zoneRow=(z,i)=>{
  const r=rows[z.id];if(!r)return null
  const id=z.id,name=nameOf(z),angle=normal(r.revealDirection?.angle||0),part=open?.id===id&&open.part,t=thumbs[id],half=id.startsWith('halftone-'),clash=conflicts.some(c=>c.zoneAId===id||c.zoneBId===id)
  const change=v=>onChange(tuneZone(r,v)),openPart=p=>{pick(id);if(half)onAdvanced(id);else toggle(id,p)}
  const thumb=t?.d?h('svg',{className:'ly-thumb',viewBox:t.box,'aria-hidden':true},h('path',{d:t.d,fill:t.color||'#00c8d7',fillRule:'evenodd'})):h('i',{className:'ly-thumb',style:{background:t?.color||'#124a52'}})
  return h('li',{key:id,'data-layer':id,className:'ly-row','data-selected':selectedId===id},
   head(id,{on:!hidden[id],toggleEye:()=>onToggleHidden(id),thumb,name,note:[soloId===id&&'solo',r.muted&&'muted',r.sourceId&&'has motion',clash&&'overlaps another layer'].filter(Boolean).join(' · '),selected:selectedId===id,dim:hidden[id]||r.muted||soloId&&soloId!==id,main:()=>pick(id),
    chips:h(R.Fragment,null,
     h('button',{type:'button',className:'ly-chip','aria-expanded':part==='direction','aria-label':name+' direction '+angle+' degrees',onClick:()=>openPart('direction')},arrowFor(angle)+' '+Math.round(angle)+'°'),
     h('button',{type:'button',className:'ly-chip','data-tone':'pink','aria-expanded':part==='frames','aria-label':name+' '+r.frameCount+' frames',onClick:()=>openPart('frames')},r.frameCount+'F'))}),
   part==='direction'&&h('div',{className:'ly-edit'},h('div',{className:'ly-dirs',role:'group','aria-label':'Direction'},arrows.map((a,n)=>h('button',{key:a,type:'button','aria-label':n*45+' degrees','aria-pressed':angle===n*45,onClick:()=>change({angle:n*45})},a))),field('Angle',angle,0,359,1,x=>change({angle:x}),'°')),
   part==='frames'&&h('div',{className:'ly-edit'},field('Frames',r.frameCount,1,Math.max(12,r.frameCount),1,x=>change({frames:x})),field('Slit spacing',r.slitPitchMm||1,.6,Math.max(25,r.slitPitchMm||1),.1,x=>change({pitch:x}),' mm'),field('Slit opening',r.windowWidth,.05,Math.max(.06,+((r.slitPitchMm||1)/r.frameCount-.05).toFixed(2)),.05,x=>change({opening:x}),' mm')),
   part==='more'&&h('div',{className:'ly-edit'},h('label',{className:'ly-rename'},h('span',null,'Name'),h('input',{type:'text',key:id+name,defaultValue:name,maxLength:80,onBlur:e=>{const v=e.target.value.trim();if(v&&v!==name)onRename(id,v)},onKeyDown:e=>{e.stopPropagation();if(e.key==='Enter')e.target.blur()}})),
    h('div',{className:'ly-actions'},h('button',{type:'button','aria-pressed':soloId===id,onClick:()=>{pick(id);onSolo(id)}},'Solo'),h('button',{type:'button','aria-pressed':!!r.muted,title:'Muted layers are left out of print',onClick:()=>onMute(id)},'Mute'),h('button',{type:'button',disabled:!i,onClick:()=>onMove(id,'up')},'Up'),h('button',{type:'button',disabled:i===all.length-1,onClick:()=>onMove(id,'down')},'Down'),onDuplicate&&h('button',{type:'button',onClick:()=>onDuplicate(id)},'Copy'),h('button',{type:'button','data-tone':'pink',onClick:()=>onDeleteZone(id)},'Delete'))))
 }
 return h('section',{className:'ly-panel','aria-label':'Layers'},
  h('div',{className:'ly-bar'},
   h('div',{className:'ly-see'},h('button',{type:'button','aria-pressed':view.front===0,onClick:()=>setView(v=>({...v,front:0}))},'Back'),h('input',{type:'range',min:0,max:100,step:1,value:view.front,'aria-label':'Front layer opacity',onChange:e=>{const front=+e.target.value;setView(v=>({...v,front}))}}),h('button',{type:'button','aria-pressed':view.front===100,onClick:()=>setView(v=>({...v,front:100}))},'Front'),h('output',null,view.front+'%')),
   h('div',{className:'ly-find'},h('input',{type:'search',value:query,placeholder:'Find a layer','aria-label':'Find a layer',onChange:e=>setQuery(e.target.value)}),peeking&&h('button',{type:'button',onClick:()=>{setView(freshView());onShowAll()}},'Show all'),h('button',{type:'button',onClick:onAddArt},'+ Image'))),
  h('ul',{className:'ly-list',ref:list},pictures.map(artRow),shown.map(z=>zoneRow(z,all.indexOf(z))),!pictures.length&&!shown.length&&h('li',{className:'ly-empty'},q?'No layer matches “'+query+'”.':'No layers yet. Add an image or SVG to start.')))
}
