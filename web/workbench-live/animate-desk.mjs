import {doubleTap} from "./quick-optics.mjs?v=111"
import {profile,shapes,value,clamp} from './curves.mjs?v=84'
const style=document.createElement('link')
style.rel='stylesheet';style.href=new URL('animate-desk.css?v=editor1',import.meta.url);document.head.append(style)
const angleOf=z=>z?.revealDirection?.angle||0
const inches=v=>+(v/25.4).toFixed(4)
const box=b=>[b.x,b.y,b.width,b.height].join(' ')
const physicalSlots=z=>z?.zoneId?.startsWith('halftone-')?Math.max(1,z.frameCount||1):z?.isStatic?1:z?.frameCount||1
const orderOf=(z,src)=>{
 const n=physicalSlots(z),chosen=z.selectedFrameIndices
 return Array.from({length:n},(_,i)=>chosen?.length?clamp(chosen[i%chosen.length],0,Math.max(0,src.length-1)):Math.floor(i*(src.length||1)/n))
}
export function AnimateDesk(p){
 const {R,api,id,zoneSettings:settings,frameSources:sources,svgContent:svg,printSpec:spec,zones,commonAnchor,hiddenZoneIds}=p
 const h=R.createElement,state=R.useState,ref=R.useRef
 const [zoom,Z]=state(false),[mode,M]=state('Frame'),[panel,P]=state(''),[index,I]=state(p.initialFrame||0),[playing,Play]=state(false),[image,show]=state(null),[error,fail]=state(''),[draft,D]=state(null)
 const hold=ref(),drag=ref(),prev=ref(),strip=ref(),press=ref(),last=ref()
 const z=settings[id],n=physicalSlots(z),frame=Math.min(index,n-1),src=sources[z?.sourceId]?.frames||[],order=z?orderOf(z,src).slice(0,n):[],pitch=z?api.Xs(z):1
 const curve=draft||profile(z||{}),angle=angleOf(z),rad=angle*Math.PI/180
 const [layout,geo]=R.useMemo(()=>{const l=api.Ar(svg,spec);return [l,api.Il(svg,l)]},[svg,spec])
 const all=layout.artRectMm,active=geo[id],b=active?.bboxMm,focused=zoom&&!!b
 const view=focused?{x:b.x-b.width*.06,y:b.y-b.height*.06,width:b.width*1.12,height:b.height*1.12}:all
 const viewport=ref(),visibleBox=ref(view),picker=ref()
 // Keep a single SVG mounted. Interpolate center and scale from the current
 // visible rectangle, including when the artist interrupts a transition.
 R.useLayoutEffect(()=>{
  const node=viewport.current,start=visibleBox.current,end=view
  let raf
  const draw=r=>{
   visibleBox.current=r
   node.setAttribute('viewBox',box(r))
  }
  if(box(start)===box(end)||matchMedia('(prefers-reduced-motion: reduce)').matches){draw(end);return}
  const t0=performance.now()
  function step(t){
   const k=Math.min(1,Math.max(0,(t-t0)/340)),u=k*k*(3-2*k)
   const rect={}
   for(const axis of ['x','y','width','height'])rect[axis]=start[axis]+(end[axis]-start[axis])*u
   draw(k===1?end:rect)
   if(k<1)raf=requestAnimationFrame(step)
  }
  raf=requestAnimationFrame(step)
  return ()=>cancelAnimationFrame(raf)
 },[view.x,view.y,view.width,view.height])
 const rows=api.vo(zones,settings,{hiddenZoneIds}).filter(o=>geo[o.id])
 const choose=k=>{Play(false);P('');D(null);I(0);p.select(k);if(!k)Z(false)}
 R.useEffect(()=>{I(p.initialFrame||0);P(p.startAdding?'Add':'');D(null);Play(false);if(p.startAdding)p.onAddStart?.()},[id])
 R.useEffect(()=>{if(playing){const t=setInterval(()=>I(i=>(i+1)%n),300);return()=>clearInterval(t)}},[playing,n])
 R.useEffect(()=>{strip.current?.children[frame]?.scrollIntoView({block:'nearest',inline:'nearest'})},[frame,id])
 R.useEffect(()=>()=>{if(image){URL.revokeObjectURL(image.url);if(image.mask)URL.revokeObjectURL(image.mask)}},[image])
 const sampled=mode==='Frame'?frame:0
 R.useEffect(()=>{
  let live=true
  const timer=setTimeout(async()=>{
   try{
    const px=Math.min(20,(mode==="Frame"?(focused?1680:1100):focused?2300:1700)/Math.max(layout.totalWidthMm,layout.totalHeightMm))
    const opts={svgContent:svg,printSpec:spec,zones,zoneSettings:settings,frameSources:sources,commonAnchor,hiddenZoneIds,pxPerMm:px,includeRegistrationMarks:false}
    if(mode==='Frame'){
     opts.printSpec={...spec,registerRearArtwork:false,calibrationDistanceMm:null}
     opts.zoneSettings=Object.fromEntries(Object.entries(settings).map(([k,v])=>{
      const list=sources[v.sourceId]?.frames||[]
      return [k,list.length?{...v,isStatic:true,showPose83:true,selectedFrameIndices:[orderOf(v,list)[k===id?sampled:0]??0]}:v]
     }))
    }
    const [rear,mask]=await Promise.all([api.S3(opts),mode==='Preview'?api.r0(opts):null])
    if(!live)return
    const encode=canvas=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Image encoding failed'))))
    const [back,front]=await Promise.all([encode(rear.canvas),mask?encode(mask.canvas):null])
    if(live){show({url:URL.createObjectURL(back),mask:front?URL.createObjectURL(front):null,mode});fail('')}
   }catch(e){if(live){fail('Preview unavailable · '+e.message);show(null)}}
  },35)
  return()=>{live=false;clearTimeout(timer)}
 },[svg,spec,zones,settings,sources,commonAnchor,hiddenZoneIds,mode,sampled,id,focused])
 const btn=(label,click,on=false,props={})=>h('button',{type:'button',onClick:click,'data-on':on,...props,className:'work-control '+(props.className||'')},label)
 const toggle=name=>{Play(false);D(null);P(panel===name?'':name)}
 const update=patch=>p.change({...z,...patch})
 const saveCurve=c=>{D(null);update({slitCurve:c});M('Preview')}
 const setOrder=(a,i)=>{if(!a.length||a.length>32)return
  update({frameCount:a.length,isStatic:a.length===1,slitPitchMm:pitch,windowWidth:Math.min(z.windowWidth,pitch/a.length),selectedFrameIndices:src.length?a:undefined})
  I(clamp(i,0,a.length-1));P('');Play(false)
 }
 const jump=i=>{I(i);Play(false);M('Frame');P('')}
 const map=mini=>{
  const scale=image?.mask?api.bm(spec):1
  const shift=mini?0:frame*pitch/n,tx=shift*Math.cos(rad),ty=shift*Math.sin(rad)
  const plate={x:0,y:0,width:layout.totalWidthMm,height:layout.totalHeightMm,preserveAspectRatio:'none',pointerEvents:'none'}
  return h('svg',{className:mini?'mini83':'art83',ref:mini?undefined:viewport,viewBox:mini?box(all):undefined,onClick:()=>mini?Z(false):choose(null),role:'group','aria-label':mini?'Artwork map':'Artwork'},
   h('rect',{...all,fill:spec.paperColor||'#111'}),
   image&&h('image',{...plate,href:image.url,transform:image.mask?'translate('+(tx+(all.x+all.width/2)*(1-1/scale))+' '+(ty+(all.y+all.height/2)*(1-1/scale))+') scale('+1/scale+')':undefined}),
   image?.mask&&h('image',{...plate,href:image.mask}),
   ...rows.map(({id:k})=>{const g=geo[k],selected=id===k
    return h('path',{key:k,'data-zone':k,d:api.contourD(g.negativeRings||[g.polygonMm]),fillRule:'evenodd',fill:selected?mini?'#00eaff77':'transparent':z?'#02061138':'transparent',stroke:selected?'#30efff':'#a0c7d955',strokeWidth:selected?1.7:.7,vectorEffect:'non-scaling-stroke',style:{cursor:'pointer',touchAction:'manipulation'},onClick:e=>{
     e.stopPropagation()
     if(mini){last.current=null;if(selected)Z(false);else choose(k);return}
     const tap=doubleTap(last.current,k,e.clientX,e.clientY);last.current=tap.next;if(tap.hit){p.quickEdit?.(k);return}
     if(!selected)choose(k)
    }},h('title',null,settings[k].zoneName))}))
 }
 function pencil(e){
  const r=e.currentTarget.getBoundingClientRect(),i=clamp(Math.round((e.clientX-r.left)*32/r.width),0,32),v=clamp((.5-(e.clientY-r.top)/r.height)*2,-1,1)
  const a=(drag.current||curve).points.slice(),start=prev.current??i,from=a[start]
  for(let j=Math.min(start,i);j<=Math.max(start,i);j++)a[j]=start===i?v:from+(v-from)*(j-start)/(i-start)
  if(i===32)a[0]=v;else a[32]=a[0]
  prev.current=i;drag.current={...curve,points:a};D(drag.current)
 }
 function dial(e){
  const r=e.currentTarget.getBoundingClientRect(),a=Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)
  const d=(Math.round(a*180/Math.PI)+360)%360,t=d*Math.PI/180
  update({revealDirection:{angle:d,dx:Math.cos(t),dy:Math.sin(t)}})
 }
 const dialFace=size=>h('svg',{width:size,height:size,viewBox:'-52 -52 104 104',style:{touchAction:'none'},...(size>60?{onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId);dial(e)},onPointerMove:e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))dial(e)}}:{})},
 h('circle',{r:48,fill:'#102128',stroke:'#4fbcc9',strokeWidth:2}),h('path',{d:'M-47 0H47 M0 -47V47 M-34 -34L34 34 M-34 34L34 -34',stroke:'#38636c'}),h('path',{d:'M-6 0H40L26 -12M40 0L26 12',transform:'rotate('+angle+')',stroke:'#50f4ff',strokeWidth:6,fill:'none'}))
 async function replaceFile(event){
  const input=event.currentTarget,file=input.files?.[0]
  input.value=''
  if(!file)return
  try{
   const url=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)
   })
   const img=new Image();img.src=url;await img.decode()
   if(!input.isConnected)return
   // Fork shared sources. Preserve existing crop, dimensions and frame timing.
   const old=sources[z.sourceId],nextId=crypto.randomUUID(),indices=order.slice()
   indices[frame]=src.length
   const next={...old,id:nextId,name:z.zoneName+' · edited',frames:[...src,url]}
   if(old.frameDelaysMs)next.frameDelaysMs=[...old.frameDelaysMs,old.frameDelaysMs[order[frame]]||100]
   p.saveSource(next);update({sourceId:nextId,selectedFrameIndices:indices})
   jump(frame);fail('')
  }catch{if(input.isConnected)fail('Could not open that image. Try a PNG, JPEG or WebP.')}
 }
 function options(){
  if(panel==='Shape'&&z.isStatic)return h('small',null,'Choose two or more frames to enable slits.')
  if(panel==='Shape')return h(R.Fragment,null,h('div',{className:'choices83'},...shapes.map(kind=>btn(kind,()=>saveCurve({...curve,kind}),kind===curve.kind,{key:kind}))),
   curve.kind!=='Straight'&&h(R.Fragment,null,
   h('svg',{className:'wave83',viewBox:'0 0 320 80',preserveAspectRatio:'none',...(curve.kind==='Custom'?{onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId);prev.current=null;drag.current=null;pencil(e)},onPointerMove:e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pencil(e)},onPointerUp:e=>{if(drag.current){const a=drag.current.points;if(Math.max(...a)-Math.min(...a)>.01)saveCurve(drag.current);else D(null)}drag.current=null},onPointerCancel:()=>D(null)}:{})},
   ...[-1,0,1].map(k=>h('polyline',{key:k,points:Array.from({length:129},(_,i)=>[i*2.5,40+55*k-value(curve,i/128)*38].join(',')).join(' '),fill:'none',stroke:k?'#235861':'#55f6ff',strokeWidth:2}))),
   curve.kind==='Custom'&&h('small',null,'Draw one repeat across the line. The ends join automatically.'),
   ...['amplitude','frequency'].map((key,i)=>h('label',{key},i?'Frequency':'Amplitude',h('input',{type:'range',min:i?.25:.05,max:i?4:2,step:.05,value:curve[key],onChange:e=>saveCurve({...curve,[key]:+e.target.value})}),curve[key]+'×'))))
  if(panel==='Direction')return h('div',{className:'choices83'},dialFace(124),Math.round(angle)+'°')
  if(panel==='Add')return [btn('Add GIF',p.upload,false,{'data-tone':'cyan'}),btn('Draw',p.draw),btn('Generate',p.generate)]
  if(panel==='Frame')return [...[-1,1].map(d=>btn(d<0?'←':'→',()=>{const a=order.slice();a.splice(frame+d,0,a.splice(frame,1)[0]);setOrder(a,frame+d)},false,{key:d,disabled:frame+d<0||frame+d>=n,'aria-label':d<0?'Move earlier':'Move later'})),btn('Duplicate',()=>{const a=order.slice();a.splice(frame,0,a[frame]);setOrder(a,frame+1)},false,{disabled:n>=32}),btn('Replace',()=>{P('Replace')}),btn('Delete',()=>setOrder(order.filter((_,i)=>i!==frame),frame),false,{disabled:n===1})]
  if(panel==='Replace')return h('div',{className:'strip83'},
    btn('Upload',()=>picker.current.click()),
    h('input',{type:'file',hidden:true,key:id,ref:picker,accept:'image/png,image/jpeg,image/webp',onChange:replaceFile}),
    ...src.map((url,i)=>btn(h('img',{src:url,alt:'Source '+(i+1)}),()=>{const a=order.slice();a[frame]=i;setOrder(a,frame)},false,{key:i})))
  if(panel==='More')return [btn('Slits · '+curve.kind,()=>P('Shape')),btn('Edit frame',()=>P('Frame'),false,{disabled:!src.length}),btn('Advanced',p.more),btn('Add GIF',p.upload,false,{'data-tone':'cyan'}),btn('Delete region',()=>{P('');p.deleteZone?.(id)},false,{'className':'delete-region108'})]
  const count=panel==='Frames',spacing=panel==='Spacing'
  return h('form',{onSubmit:e=>{e.preventDefault();const v=Number(e.target.elements.v.value)
   if(count)setOrder(Array.from({length:v},(_,i)=>v<order.length?order[Math.floor(i*order.length/v)]:order[i]??Math.floor(i*(src.length||1)/v)),0)
   else{const pitchMm=spacing?v*25.4:pitch;update({slitPitchMm:pitchMm,windowWidth:Math.min(spacing?z.windowWidth:v*25.4,pitchMm/n)});P('');M('Preview')}
  }},panel,h('input',{name:'v',type:'number',inputMode:count?'numeric':'decimal',required:true,min:count?1:spacing?Math.max(.2,n*.1)/25.4:.1/25.4,max:count?32:spacing?200/25.4:Math.min(50,pitch/n)/25.4,step:count?1:'any',defaultValue:count?n:Math.min(inches(spacing?pitch:z.windowWidth),spacing?200/25.4:pitch/n/25.4),autoFocus:true}),count?'':'in',h('button',{type:'submit'},'Apply'))
 }
 return h('section',{className:'desk83'},
  h('div',{className:'views83'},...['Frame','Sliced','Preview'].map(m=>btn(m,()=>{M(m);P('')},mode===m,{key:m})),btn(focused?'Artwork':'Zone',()=>Z(!focused),focused,{disabled:!b})),
  h('div',{className:'stage83 work-canvas'},map(false),focused&&h('div',{className:'overview84'},map(true),btn('Overview',()=>Z(false))),error&&h('small',null,error)),
  !z?h('div',{className:'empty83'},rows.length?'Pick a zone on the artwork to add or edit its frames.':'No animation zones yet. Create a zone first.',!rows.length&&btn('Go to Create',p.create,false,{'data-tone':'pink'})):h('div',{className:'dock83'},
  panel&&h('div',{key:panel,className:'pop83',role:'group','aria-label':panel},btn('✓',()=>P(''),false,{className:'done83','aria-label':'Done'}),options()),
  h('div',{className:'name83'},btn(playing?'Ⅱ':'▶',()=>{if(mode==='Sliced')M('Frame');Play(!playing)},playing,{disabled:n===1,'aria-label':playing?'Pause':'Play'}),h('select',{'aria-label':'Choose region',title:z.zoneName,value:id,onChange:e=>choose(e.target.value),style:{flex:'1 1 0',minWidth:0,height:38,color:'#91f5ff',background:'#10161c',border:'1px solid #28505c',borderRadius:7,fontSize:12,fontWeight:600}},rows.map(({id:k})=>h('option',{key:k,value:k},settings[k].zoneName||k))),h('span',null,frame+1+' / '+n),btn('Edit This Frame',()=>p.editFrame(id,frame),false,{'data-tone':'pink'}),btn('•••',()=>toggle('More'),false,{'aria-label':'Zone options'})),
  h('div',{className:'fields83'},...Object.entries({Frames:n,Spacing:inches(pitch)+'″',Opening:inches(z.windowWidth)+'″',Direction:dialFace(27)}).map(([k,v])=>btn(h(R.Fragment,null,h('small',null,k),h('b',null,v)),()=>toggle(k),panel===k,{key:k}))),
  !src.length&&!panel&&h('div',{className:'next83'},h('span',null,'No artwork in this zone yet.'),btn('Add frames',()=>toggle('Add'),false,{'data-tone':'pink'})),
  h('div',{className:'film83'},h('div',{className:'strip83 work-strip',ref:strip},...order.map((a,i)=>btn(h(R.Fragment,null,src[a]&&h('img',{src:src[a],draggable:false,alt:''}),h('span',null,i+1)),()=>{if(!press.current){jump(i);if(frame===i&&src.length)P('Frame')}press.current=false},i===frame,{key:i,'aria-label':'Frame '+(i+1),onContextMenu:e=>e.preventDefault(),onPointerDown:e=>{
   press.current=false;const start=e.clientX
   hold.current=setTimeout(()=>{press.current=true;jump(i);P('Frame')},500)
   e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.start=start
  },onPointerMove:e=>{if(Math.abs(e.clientX-e.currentTarget.dataset.start)>9)clearTimeout(hold.current)},onPointerCancel:()=>{press.current=false;clearTimeout(hold.current)},onPointerUp:e=>{
   clearTimeout(hold.current);const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('button'),to=Array.from(strip.current.children).indexOf(dest)
   if(to>=0&&to!==i){press.current=true;const list=order.slice();list.splice(to,0,list.splice(i,1)[0]);setOrder(list,to)}
  }}))),btn('+',()=>toggle('Add'),panel==='Add',{'aria-label':'Add artwork'}))))
}
