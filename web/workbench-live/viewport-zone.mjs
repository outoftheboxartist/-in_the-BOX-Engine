// A viewport drawing uses the existing front-plane ray mapping. The selected
// region, not the nearest empty region or the drawing's rectangular footprint,
// owns the poses. Its cut geometry and optical parameters are immutable.
export const slotCapacity=row=>Math.max(1,Math.min(32,Math.round(Number(row?.frameCount)||1)))
export const ringsOf=geo=>geo?.negativeRings||[geo?.polygonMm||[]]
export function ringContains(r,x,y){
 let inside=false
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[i],b=r[j]
  if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside
 }
 return inside
}
export function containsZone(geo,x,y){return ringsOf(geo).reduce((inside,r)=>inside!==ringContains(r,x,y),false)}
export function pickZone(zones,geometry,x,y){
 return zones.filter(z=>geometry[z.id]&&containsZone(geometry[z.id],x,y)).sort((a,b)=>{
  const A=geometry[a.id].bboxMm,B=geometry[b.id].bboxMm
  return A.width*A.height-B.width*B.height
 })[0]?.id||null
}
export function projectedZone(geo,row,view,W,H){
 if(!geo||!row)return null
 const rings=ringsOf(geo).map(r=>r.map(p=>view.uv(p.x-W/2,H/2-p.y,view.z,[])))
 if(rings.some(r=>r.some(p=>!p||!p.every(Number.isFinite))))return null
 const points=rings.flat()
 if(!points.length)return null
 let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity
 for(const [u,v] of points){x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v)}
 x=Math.max(0,x);y=Math.max(0,y);right=Math.min(1,right);bottom=Math.min(1,bottom)
 if(right<=x||bottom<=y)return null
 const path=rings.map(r=>'M'+r.map(([a,b])=>[a,b].map(v=>+v.toFixed(6)).join(' ')).join(' L')+' Z').join(' ')
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><path fill="white" fill-rule="evenodd" d="'+path+'"/></svg>'
 return {id:row.zoneId,zoneName:row.zoneName,slots:slotCapacity(row),bounds:{x,y,width:right-x,height:bottom-y},path,mask:'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'}
}
export function fitZonePose(zone,w,h,iw,ih){
 if(!zone||!iw||!ih)return {x:0,y:0,scale:1}
 const b=zone.bounds,cover=Math.max(b.width*w/iw,b.height*h/ih),fit=Math.min(w/iw,h/ih)
 return {x:b.x+b.width/2-.5,y:b.y+b.height/2-.5,scale:cover/fit}
}
export function assignZonePoses(row,src,bbox){
 const count=slotCapacity(row)
 const scale=bbox.width/Math.max(bbox.width,bbox.height*src.width/src.height)
 return {...row,sourceId:src.id,frameCount:count,isStatic:count===1,muted:false,showPose83:count===1,
  allowSpill:false,freePlacement:false,lockToCommonAnchor:false,mediaRatio:src.width/src.height,
  frameTransform:{...row.frameTransform,offsetXMm:0,offsetYMm:0,rotationDeg:0,scale,opacity:1},
  selectedFrameIndices:Array.from({length:count},(_,i)=>Math.floor(i*src.frames.length/count))}
}
// Read and project only the selected bounding box; holes and nearby zones
// cannot acquire pixels. The entire pose uses a shared physical registration.
export async function fromZoneDraw(frames,view,W,H,geo,row,load,canvas,encode,editableFill){
 const first=await load(frames[0]),w=first.width,h=first.height,b=geo.bboxMm
 const left=Math.max(0,Math.floor(b.x*w/W)),top=Math.max(0,Math.floor(b.y*h/H))
 const right=Math.min(w,Math.ceil((b.x+b.width)*w/W)),bottom=Math.min(h,Math.ceil((b.y+b.height)*h/H))
 const cw=right-left,ch=bottom-top
 if(cw<1||ch<1)throw Error('The selected zone is outside the panel.')
 const crop=canvas(cw,ch),ctx=crop.getContext('2d',{willReadFrequently:true})
 const temp=canvas(w,h),input=temp.getContext('2d',{willReadFrequently:true})
 ctx.beginPath()
 for(const ring of ringsOf(geo)){
  ring.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x*w/W-left,p.y*h/H-top));ctx.closePath()
 }
 ctx.fillStyle='white';ctx.fill('evenodd')
 const mask=ctx.getImageData(0,0,cw,ch).data,map=new Int32Array(cw*ch).fill(-1),uv=[]
 for(let i=0;i<map.length;i++){
  if(!mask[4*i+3])continue
  const x=(left+i%cw+.5)*W/w-W/2,y=H/2-(top+Math.floor(i/cw)+.5)*H/h
  const p=view.uv(x,y,view.z,uv)
  if(p&&p[0]>=0&&p[0]<1&&p[1]>=0&&p[1]<1)map[i]=4*(Math.floor(p[0]*w)+Math.floor(p[1]*h)*w)
 }
 let any=false
 async function project(frame){
  input.clearRect(0,0,w,h)
  if(frame)input.drawImage(await load(frame),0,0,w,h)
  const data=input.getImageData(0,0,w,h).data,out=ctx.createImageData(cw,ch)
  for(let i=0;i<map.length;i++){
   const j=map[i],k=4*i
   if(j<0||!data[j+3])continue
   out.data[k]=data[j];out.data[k+1]=data[j+1];out.data[k+2]=data[j+2]
   out.data[k+3]=Math.round(data[j+3]*mask[k+3]/255)
   any=any||!!out.data[k+3]
  }
  ctx.putImageData(out,0,0);return encode(crop)
 }
 const output=[],edit=[]
 for(const frame of frames)output.push(await project(frame))
 // A fully erased sequence explicitly clears the selected artwork; never
 // silently choose a different zone to receive a drawing.
 if(!any&&!row.sourceId)throw Error('Draw or place artwork inside the highlighted zone first.')
 if(editableFill)for(const fill of editableFill)edit.push(fill?.color?{color:fill.color,ink:fill.ink?await project(fill.ink):''}:null)
 const src={id:'zone-ink-'+crypto.randomUUID(),kind:'images',name:'Rear art · '+row.zoneName,frames:output,width:cw,height:ch,createdAt:new Date().toISOString(),...(edit.some(Boolean)?{editableFill:edit}:{})}
 return {src,row:assignZonePoses(row,src,b)}
}

// Reopen artwork into the same camera-oriented workspace instead of starting
// blank. Sample the stored zone texture into the new view; preserve its poses.
export async function intoZoneView(frames,view,W,H,zone,placement,load,canvas,encode){
 if(!frames.length)return []
 const scale=1536/Math.max(W,H),w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale))
 const out=canvas(w,h),ctx=out.getContext('2d',{willReadFrequently:true})
 const b=zone.bounds,l=Math.max(0,Math.floor(b.x*w)),t=Math.max(0,Math.floor(b.y*h)),r=Math.min(w,Math.ceil((b.x+b.width)*w)),d=Math.min(h,Math.ceil((b.y+b.height)*h))
 const cw=r-l,ch=d-t,pairs=new Float32Array(cw*ch*2).fill(-1)
 const angle=-placement.rotationDeg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 for(let i=0;i<cw*ch;i++){
  const pt=view.destination((l+i%cw+.5)/w,(t+Math.floor(i/cw)+.5)/h,view.z)
  if(!pt)continue
  const x=pt[0]+W/2-placement.centerXMm,y=H/2-pt[1]-placement.centerYMm
  pairs[i*2]=.5+(x*c-y*s)/placement.widthMm;pairs[i*2+1]=.5+(x*s+y*c)/placement.heightMm
 }
 const result=[]
 for(const frame of frames){
  if(!frame){result.push("");continue}
  const src=await load(frame),temp=canvas(src.width,src.height),input=temp.getContext('2d',{willReadFrequently:true})
  input.drawImage(src,0,0);const data=input.getImageData(0,0,src.width,src.height).data,pixels=ctx.createImageData(cw,ch)
  for(let i=0;i<cw*ch;i++){
   const u=pairs[i*2],v=pairs[i*2+1];if(u<0||v<0||u>=1||v>=1)continue
   const j=4*(Math.floor(u*src.width)+Math.floor(v*src.height)*src.width)
   for(let c=0;c<4;c++)pixels.data[i*4+c]=data[j+c]
  }
  ctx.clearRect(0,0,w,h);ctx.putImageData(pixels,l,t);result.push(encode(out))
 }
 return result
}
