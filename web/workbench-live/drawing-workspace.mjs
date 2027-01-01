import {defaults,paintMask,pose} from './motion81.mjs'
export const normalizedSlots=(frames,count)=>Array.from({length:count},(_,i)=>frames.length?frames[i%frames.length]:'')
export const sampleSlots=(frames,count)=>Array.from({length:count},(_,i)=>frames[Math.min(frames.length-1,Math.floor(i*frames.length/count))])
export function plateQuad(placement,width,height){
 const a=(placement.rotationDeg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>{
  const u=x*placement.widthMm,v=y*placement.heightMm
  return [(placement.centerXMm+u*c-v*s)/width,(placement.centerYMm+u*s+v*c)/height]
 })
}
const full=[[0,0],[1,0],[1,1],[0,1]]
// Texture a preview quad in two triangles. The main fabrication projection uses
// the engine's existing measured ray mapping; this miniature is a live guide.
export function drawOverview(canvas,ink,guide,quad=full,clip){
 const ctx=canvas?.getContext('2d');if(!ctx)return
 const W=canvas.width,H=canvas.height
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#10161a';ctx.fillRect(0,0,W,H)
 if(guide)ctx.drawImage(guide,0,0,W,H)
 ctx.strokeStyle='#53656a';ctx.strokeRect(.5,.5,W-1,H-1)
 if(!ink?.width||!ink?.height||!quad||quad.some(p=>!p||!p.every(Number.isFinite)))return
 const q=quad.map(([x,y])=>[x*W,y*H])
 function triangle(p0,p1,p2,srcOrigin,sx,sy){
  ctx.save();ctx.beginPath();for(const [i,p] of [p0,p1,p2].entries())i?ctx.lineTo(...p):ctx.moveTo(...p);ctx.closePath();ctx.clip()
  const a=(p1[0]-p0[0])*sx/ink.width,b=(p1[1]-p0[1])*sx/ink.width,c=(p2[0]-p0[0])*sy/ink.height,d=(p2[1]-p0[1])*sy/ink.height
  ctx.setTransform(a,b,c,d,p0[0]-a*srcOrigin[0]-c*srcOrigin[1],p0[1]-b*srcOrigin[0]-d*srcOrigin[1])
  ctx.drawImage(ink,0,0);ctx.restore()
 }
 ctx.save()
 if(clip){ctx.scale(W,H);ctx.clip(new Path2D(clip),'evenodd');ctx.resetTransform()}
 triangle(q[0],q[1],q[3],[0,0],1,1);triangle(q[2],q[3],q[1],[ink.width,ink.height],-1,-1);ctx.restore()
 ctx.beginPath();for(const [i,p] of q.entries())i?ctx.lineTo(...p):ctx.moveTo(...p)
 ctx.closePath();ctx.lineWidth=1.5;ctx.strokeStyle='#00f0ff';ctx.stroke()
}
export async function generateFromInk(canvas,effect,count){
 const maxSide=600,s=Math.min(1,maxSide/Math.max(canvas.width,canvas.height)),w=Math.max(1,Math.round(canvas.width*s)),h=Math.max(1,Math.round(canvas.height*s))
 const a=document.createElement('canvas');a.width=w;a.height=h
 const c=a.getContext('2d',{willReadFrequently:true});c.drawImage(canvas,0,0,w,h)
 const pixels=c.getImageData(0,0,w,h),out=c.createImageData(w,h),{field}=paintMask(w,h,[])
 const frames=[]
 for(let i=0;i<count;i++){
  if(i%2===0)await new Promise(r=>setTimeout(r,0))
  pose(pixels.data,out.data,w,h,field,{...defaults,effect},i/count);c.putImageData(out,0,0);frames.push(a.toDataURL('image/png'))
 }
 return frames
}
