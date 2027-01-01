export function measured(row){
  return Number(row.notes?.match(/(\d+) optical slots/)?.[1])||row.measuredSlots||row.frameCount
}
export function match(row,src,count,grid=measured(row)){
  grid=grid||measured(row)
  const n=count||grid
  const pitch=row.slitPitchMm||row.frameCount*row.windowWidth
  const aperture=row.originalAperture||row.windowWidth
  const [a,b]=row.trimRange||[0,src.frames.length-1]
  const poses=Math.min(n,row.trimPoses||n,b-a+1)
  return {...row,measuredSlots:measured(row),originalAperture:aperture,manualSlots:count||0,matchedSlots:grid,
    frameCount:n,windowWidth:Math.min(aperture,pitch*.9/n),slitPitchMm:pitch,
    isStatic:false,muted:false,sourceId:src.id,lockToCommonAnchor:false,mediaRatio:src.width/src.height,
    selectedFrameIndices:Array.from({length:n},(_,i)=>a+Math.floor(Math.floor(i*poses/n)*(b-a+1)/poses))}
}
export function nearest(boxes,x,y){
  return boxes.find(b=>b.contains?.(x,y))||boxes.reduce((best,b)=>Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y)<Math.hypot(best.x+best.width/2-x,best.y+best.height/2-y)?b:best)
}
export function freeRow(row,src,boxes,rows,x,y,width){
  const home=boxes.find(b=>b.id===row.zoneId),target=rows[nearest(boxes,x,y).id]
  const frameTransform={...row.frameTransform,offsetXMm:x-home.x-home.width/2,offsetYMm:y-home.y-home.height/2,scale:width/Math.max(home.width,home.height*src.width/src.height)}
  return match({...row,frameTransform,allowSpill:true,freePlacement:true},src,row.manualSlots,measured(target))
}
export function footprint(ctx,b,row,px,placement){
  const {x,y,w,h,angle}=placement(b,{width:row.mediaRatio,height:1},row)
  ctx.beginPath()
  ctx.save()
  ctx.translate(x*px,y*px)
  ctx.rotate(angle*Math.PI/180)
  ctx.rect(-w*px/2,-h*px/2,w*px,h*px)
  ctx.restore()
  ctx.clip()
  const r=Math.hypot(w,h)/2
  return {x:x-r,y:y-r,width:2*r,height:2*r}
}
export async function fromDraw(frames,view,W,H,boxes,rows,load,canvas,encode,editableFill){
  const first=await load(frames[0]),w=first.width,h=first.height
  const temp=canvas(w,h),ctx=temp.getContext('2d',{willReadFrequently:true})
  const map=new Int32Array(w*h).fill(-1),uv=[]
  for(let i=0;i<w*h;i++){
    const p=view.uv(((i%w+.5)/w-.5)*W,(.5-(Math.floor(i/w)+.5)/h)*H,view.z,uv)
    if(p&&p[0]>=0&&p[0]<1&&p[1]>=0&&p[1]<1)map[i]=4*(Math.floor(p[0]*w)+Math.floor(p[1]*h)*w)
  }
  let left=w,right=-1,top=h,bottom=-1
  async function project(frame){
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(await load(frame),0,0,w,h)
    const data=ctx.getImageData(0,0,w,h).data,out=ctx.createImageData(w,h)
    for(let i=0;i<map.length;i++){
      const j=map[i]
      if(j<0||!data[j+3])continue
      const x=i%w,y=Math.floor(i/w)
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
      for(let c=0;c<4;c++)out.data[4*i+c]=data[j+c]
    }
    ctx.putImageData(out,0,0)
  }
  for(const frame of frames)await project(frame)
  if(right<0)throw Error('Place your drawing inside the panel.')
  const width=right-left+1,height=bottom-top+1,x=(left+width/2)*W/w,y=(top+height/2)*H/h
  const available=boxes.filter(b=>!rows[b.id].sourceId)
  if(!available.length)throw Error('All zones are occupied. Remove a layer in Motion first.')
  const home=nearest(available,x,y)
  const crop=canvas(width,height),c=crop.getContext('2d'),output=[]
  for(const frame of frames){
    await project(frame)
    c.clearRect(0,0,width,height);c.drawImage(temp,-left,-top);output.push(encode(crop))
  }
  const editable=[]
  if(editableFill){
    for(const fill of editableFill){
      if(!fill?.color){editable.push(null);continue}
      if(!fill.ink){editable.push({color:fill.color,ink:''});continue}
      await project(fill.ink)
      c.clearRect(0,0,width,height);c.drawImage(temp,-left,-top)
      editable.push({color:fill.color,ink:encode(crop)})
    }
  }
  const src={...(editable.some(Boolean)?{editableFill:editable}:{}),id:'zone-ink-'+crypto.randomUUID(),kind:'images',name:'Rear art · '+rows[home.id].zoneName,frames:output,width,height,createdAt:new Date().toISOString()}
  return {src,row:freeRow({...rows[home.id],frameTransform:{rotationDeg:0,opacity:1}},src,boxes,rows,x,y,width*W/w)}
}
export function hold(node,svg,photo,group,border,gizmo,v,commit,armed=false,setArmed=()=>{}){
  node.style.cssText='pointer-events:all;touch-action:none;cursor:grab;user-select:none;-webkit-touch-callout:none'
  const ring=node.previousElementSibling
  function signal(on){
    armed=on
    ring.setAttribute('fill',on?'#a2ff65':'#00f0ff')
    ring.setAttribute('stroke',on?'white':'#101018')
  }
  signal(armed)
  node.oncontextmenu=e=>e.preventDefault()
  node.onpointerdown=e=>{
    if(e.button!==0)return
    e.preventDefault();e.stopPropagation()
    if(svg.__moving)return
    svg.__moving=true
    const capture=p=>{try{node.setPointerCapture?.(p.pointerId)}catch{}}
    capture(e)
    const inv=svg.getScreenCTM().inverse(),point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inv)
    const fingers=new Map([[e.pointerId,point(e)]])
    const stop=new AbortController(),opts={capture:true,signal:stop.signal}
    const listen=(name,fn)=>window.addEventListener(name,fn,opts)
    let ready=false,base,current={...v}
    const measure=()=>{
      const [a,b=a]=fingers.values()
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
    }
    const reset=()=>base={...measure(),v:current}
    const clip=group.getAttribute('clip-path')
    const paint=p=>{
      for(const el of [photo,border])for(const [key,val] of Object.entries({x:-p.w/2,y:-p.h/2,width:p.w,height:p.h}))el.setAttribute(key,val)
      for(const el of [photo,gizmo])el.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+v.angle+')')
    }
    const activate=()=>{
      ready=true;reset();group.removeAttribute('clip-path');signal(true)
    }
    if(armed)activate()
    const timer=ready?null:setTimeout(()=>{
      if(!node.isConnected)return finish(false)
      activate();navigator.vibrate?.(20)
    },1500)
    const finish=save=>{
      clearTimeout(timer);stop.abort();delete svg.__moving
      const changed=Math.max(Math.abs(current.x-v.x),Math.abs(current.y-v.y),Math.abs(current.w-v.w))>.0001
      const keep=ready&&node.isConnected
      signal(keep)
      if(clip)group.setAttribute('clip-path',clip)
      if(node.isConnected)setArmed(keep)
      if(save&&ready&&changed&&node.isConnected){v=current;commit(current)}
      else paint(v)
    }
    listen('blur',()=>finish(false))
    listen('pointerdown',p=>{
      if(!ready)return finish(false)
      p.preventDefault();p.stopPropagation()
      if(fingers.size<2){capture(p);fingers.set(p.pointerId,point(p));reset()}
    })
    listen('pointermove',p=>{
      if(!fingers.has(p.pointerId))return
      p.preventDefault();p.stopPropagation()
      if(!ready&&Math.hypot(p.clientX-e.clientX,p.clientY-e.clientY)>12)return finish(false)
      fingers.set(p.pointerId,point(p))
      if(!ready)return
      const m=measure(),b=base.v,k=base.d?Math.max(.02*v.w/b.w,Math.min(20*v.w/b.w,m.d/base.d)):1
      current={x:m.x+(b.x-base.x)*k,y:m.y+(b.y-base.y)*k,w:b.w*k,h:b.h*k}
      paint(current)
    })
    listen('pointercancel',p=>{if(!fingers.delete(p.pointerId))return;if(fingers.size)reset();else finish(false)})
    listen('pointerup',p=>{
      if(!fingers.delete(p.pointerId))return
      p.stopPropagation();p.preventDefault()
      if(fingers.size)reset();else finish(true)
    })
  }
}
