import * as pc from '../motion-lab/polygon-clipping.js'
const fmt=x=>String(+x.toFixed(5))
export const isTone=s=>!!s?.includes('data-inthebox-halftone-zones="true"')
export function contours(field,o,mode){
  const W=o.width,H=o.height,box=[[[0,0],[W,0],[W,H],[0,H],[0,0]]]
  const out=[]
  for(const ring of mode==='inverse'?field.gaps:field.bars){
    let x=W,y=H,X=0,Y=0
    for(const [u,v] of ring){x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v)}
    if(x>=W||y>=H||X<=0||Y<=0)continue
    // Clipping can split a single undulating band into several islands.
    for(const poly of (globalThis.polygonClipping||pc.default).intersection([ring],box)){
      for(const r of poly){
        const pts=r.slice(0,-1).map(([u,v])=>fmt(u)+' '+fmt(v))
        if(pts.length>=3)out.push('M'+pts.join('L')+'Z')
      }
    }
  }
  return out.join('')
}
export function cutSVG(d,W,H,unit='in',layout=null){
  if(!d||!/^[MLZ0-9. -]+$/.test(d))throw Error('No cuttable halftone shapes on this sheet.')
  const size=x=>unit==='in'?String(+(x/25.4).toFixed(7))+'in':fmt(x)+'mm'
  const a=layout?.artRectMm
  if(a){
    const x=a.width/W,y=a.height/H
    d=d.replace(/([ML])([-\d.]+) ([-\d.]+)/g,(_,m,u,v)=>m+fmt(a.x+u*x)+' '+fmt(a.y+v*y))
    W=layout.totalWidthMm;H=layout.totalHeightMm
    if(layout.printSpec.includeRegistrationMarks&&a.x>=4){
      for(const {x,y} of layout.registrationMarksMm){
        const X=Math.max(2,Math.min(W-2,x)),Y=Math.max(2,Math.min(H-2,y))
        d+='M'+fmt(X-1)+' '+fmt(Y-1)+'L'+fmt(X+1)+' '+fmt(Y-1)+'L'+fmt(X+1)+' '+fmt(Y+1)+'L'+fmt(X-1)+' '+fmt(Y+1)+'Z'
      }
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size(W)+'" height="'+size(H)+'" viewBox="0 0 '+fmt(W)+' '+fmt(H)+'"><path fill="#000" fill-rule="evenodd" d="'+d+'"/></svg>'
}
// Legacy sheets only stored the painted PNG. Follow black pixel boundaries
// once, keeping diagonal neighbors separate and removing collinear vertices.
export function traceInk(data,w,h,W,H){
  const edges=new Map(),stride=w+1
  function add(a,b){if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)}
  function black(i){const j=i*4;return data[j+3]>127&&data[j]+data[j+1]+data[j+2]<384}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w,k=x+y*stride
    if(!black(i))continue
    if(!y||!black(i-w))add(k,k+1)
    if(x===w-1||!black(i+1))add(k+1,k+1+stride)
    if(y===h-1||!black(i+w))add(k+1+stride,k+stride)
    if(!x||!black(i-1))add(k+stride,k)
  }
  const paths=[],turn={1:stride,[stride]:-1,[-1]:-stride,[-stride]:1}
  while(edges.size){
    const start=edges.keys().next().value
    let k=start,last=null,d=''
    do{
      const list=edges.get(k),[next]=list.splice(Math.max(0,list.indexOf(turn[k-last])),1)
      if(!list.length)edges.delete(k)
      if(last===null||next-k!==k-last)d+=(last===null?'M':'L')+fmt(k%stride*W/w)+' '+fmt(Math.floor(k/stride)*H/h)
      last=k;k=next
    }while(k!==start)
    paths.push(d+'Z')
  }
  return paths.join('')
}
let cache
export function plate(source){
  const key=source.match(/data-hf-ink="([^"]+)"/)?.[1]
  if(key){const [W,H,d]=key.split('|');return {W:+W,H:+H,d}}
  const root=new DOMParser().parseFromString(source,'image/svg+xml').documentElement
  const url=root.querySelector('image[data-inthebox-mask-art]')?.getAttribute('href')
  if(!url?.startsWith('data:image/png;base64,'))throw Error('Reopen the source in Line Halftone to export the cut.')
  const [,,W,H]=root.getAttribute('viewBox').split(/[ ,]+/).map(Number)
  if(cache?.url===url&&cache.W===W&&cache.H===H)return cache.job
  const job=(async()=>{
    const img=new Image();img.src=url;await img.decode()
    const c=document.createElement('canvas'),w=c.width=img.naturalWidth,h=c.height=img.naturalHeight
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0)
    return {W,H,d:traceInk(ctx.getImageData(0,0,w,h).data,w,h,W,H)}
  })()
  cache={url,W,H,job};return job
}
export async function exportPlate(source,layout){
  const {W,H,d}=await plate(source)
  const svg=cutSVG(d,W,H,'in',layout)
  return {svg,pathCount:svg.split('M').length-1}
}
export async function paintPlate(ctx,source,layout,scale){
  const {W,H,d}=await plate(source),a=layout.artRectMm
  ctx.save();ctx.translate(a.x*scale,a.y*scale);ctx.scale(a.width*scale/W,a.height*scale/H)
  ctx.fillStyle='#000';ctx.fill(new Path2D(d),'evenodd');ctx.restore()
}
