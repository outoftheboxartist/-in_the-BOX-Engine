export function bounds(w,h,iw,ih,{x,y,scale}) {
  const fit=Math.min(w/iw,h/ih)*scale
  return [(0.5+x)*w-iw*fit/2,(0.5+y)*h-ih*fit/2,iw*fit,ih*fit]
}
export async function renderSequence(src,pose,w,h,load,canvas,encode){
  const output=canvas(w,h),ctx=output.getContext('2d'),result=[]
  for(const frame of src){
    if(!frame){result.push('');continue}
    const img=await load(frame)
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(img,...bounds(w,h,img.width,img.height,pose))
    result.push(encode(output))
  }
  return result
}
export function GifPlacement({React,src,initial,index,w,h,guide,zone,apply,close,button}){
  const el=React.createElement,ref=React.useRef(null),drag=React.useRef(null)
  const [pose,set]=React.useState(initial),[frame,seek]=React.useState(index)
  const [fitView,setFitView]=React.useState(!!zone)
  const viewZoom=fitView&&zone?Math.max(1,Math.min(16,.82/Math.max(zone.bounds.width,zone.bounds.height))):1
  const cx=zone?zone.bounds.x+zone.bounds.width/2:.5,cy=zone?zone.bounds.y+zone.bounds.height/2:.5
  const [busy,lock]=React.useState(false),[error,warn]=React.useState('')
  React.useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
  const clamp=v=>Math.max(-.5,Math.min(.5,v))
  const btn=(label,onClick,active=false)=>el('button',{type:'button',className:button,onClick,'aria-pressed':active},label)
  const stage=el('div',{style:{position:'relative',margin:'0 auto',width:'min(100%, '+(44*w/h)+'dvh)',aspectRatio:w+'/'+h,overflow:'hidden',background:'#050505',outline:'1px solid #00f0ff80',touchAction:'none',cursor:'move',userSelect:'none'},
    onPointerDown:e=>{
      if(busy||drag.current||e.button!==0)return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,pose}
    },
    onPointerMove:e=>{
      const d=drag.current
      if(!d||d.id!==e.pointerId||busy)return
      const r=e.currentTarget.getBoundingClientRect()
      set({...d.pose,x:clamp(d.pose.x+(e.clientX-d.x)/(r.width*viewZoom)),y:clamp(d.pose.y+(e.clientY-d.y)/(r.height*viewZoom))})
    },
    onLostPointerCapture:e=>{if(drag.current?.id===e.pointerId)drag.current=null}
  },el('div',{style:{position:'absolute',inset:0,transform:viewZoom>1?'translate('+(.5-cx)*100*viewZoom+'%,'+(.5-cy)*100*viewZoom+'%) scale('+viewZoom+')':undefined,transformOrigin:'center',pointerEvents:'none'}},guide&&el('img',{src:guide,alt:'',style:{position:'absolute',width:'100%',height:'100%',opacity:.5,pointerEvents:'none'}}),
  el('div',{style:{position:'absolute',inset:0,...zone?{maskImage:zone.mask,maskSize:'100% 100%'}:{}}},src[frame]&&el('img',{src:src[frame],alt:'GIF frame',draggable:false,style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',pointerEvents:'none',transform:'translate('+pose.x*100+'%,'+pose.y*100+'%) scale('+pose.scale+')'}})),zone&&el('svg',{viewBox:'0 0 1 1',preserveAspectRatio:'none',style:{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}},el('path',{d:zone.path,fill:'none',stroke:'#00f0ff',strokeWidth:1.5,vectorEffect:'non-scaling-stroke'}))))
  const slider=(label,value,max,onChange,min=1)=>el('label',{style:{display:'flex',gap:12,alignItems:'center',margin:'12px 0'}},label,el('input',{type:'range',min,max,value,onChange:e=>onChange(+e.target.value),style:{flex:1,minWidth:0,accentColor:'#00f0ff',height:32}}))
  return el('dialog',{ref,onCancel:e=>{e.preventDefault();if(!busy)close()},onKeyDown:e=>e.stopPropagation(),'aria-label':'Move and scale GIF',style:{margin:'auto',width:'min(94vw,560px)',maxHeight:'94dvh',overflow:'auto',background:'#0c0c0c',color:'#eee',border:'1px solid #444',borderRadius:12,padding:16,font:'14px monospace',boxShadow:'0 0 0 100vmax #000b'}},
    el('fieldset',{disabled:busy,style:{minWidth:0}},
      el('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}},el('h2',{style:{color:'#00f0ff',fontSize:18}},'Move & scale GIF'),zone&&btn(fitView?'Whole artwork':'Fit region',()=>setFitView(!fitView),fitView)),
      el('p',{style:{margin:'8px 0 14px'}},zone?'Fitted to '+zone.zoneName+'. Drag to reposition; edges outside the region stay clipped.':'Drag to move all poses together. Edges outside the canvas will be cropped.'),
      stage,
      slider('Scale '+Math.round(pose.scale/initial.scale*100)+'%',Math.round(pose.scale/initial.scale*100),400,v=>set({...pose,scale:initial.scale*v/100}),5),
      src.length>1&&slider('Frame '+(frame+1)+' / '+src.length,frame+1,src.length,v=>seek(v-1)),
      error&&el('p',{role:'alert'},error),
      el('div',{style:{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}},
        btn('Reset',()=>set(initial)),btn('Cancel',close),
        btn(busy?'Placing…':'Apply',async()=>{lock(true);try{await apply(pose)}catch{warn('Could not place GIF. Try fewer frames.');lock(false)}},true))))
}
