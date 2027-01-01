import {decodeReview} from './zone-review.mjs?v=114'
import {polygonsFromPath} from './directional.mjs?v=95'
import * as pc from '../motion-lab/polygon-clipping.js'
import {currentSource} from './current-source.mjs?v=102'
import {makeField} from './math.mjs?v=95'
import {imageBox} from './regions.mjs'
import {rasterTone} from './halftone-preview.mjs'
const path=poly=>poly.map(r=>'M'+r.slice(0,-1).map(p=>p.map(x=>+x.toFixed(5)).join(' ')).join('L')+'Z').join('')
const clip=()=>globalThis.polygonClipping||pc.default
export function isolate(d,others,inside){
 const pieces=clip().difference(polygonsFromPath(d),...others.filter(Boolean).map(polygonsFromPath))
 return pieces.map(path).find(inside)
}
async function original(src,W,H,pitch,inside){
 const s=src.halftoneSettings,c=s.controls
 const o={zoom:100,panX:0,panY:0,min:.18,contrast:1,gamma:1,guard:.1,angle:90,...c,width:W,height:H,pitch,detail:[96,42,18,8,3][(c.detail||3)-1],fill:s.fill,invert:s.invert,outputMode:s.outputMode}
 o.min=Math.min(pitch*.45,o.min)
 const im=new Image();im.src=src.photo;await im.decode()
 const canvas=document.createElement('canvas'),scale=780/Math.max(W,H)
 const w=canvas.width=Math.round(W*scale),h=canvas.height=Math.round(H*scale)
 const ctx=canvas.getContext('2d'),b=imageBox(w,h,im.naturalWidth,im.naturalHeight,o)
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(im,b.x,b.y,b.width,b.height)
 return makeField(o,rasterTone(ctx.getImageData(0,0,w,h).data,w,h,o)).zones.find(z=>inside(z.d))
}
// Rebuild only the touched missing contour. Never resample the cut or replace existing rows.
export async function recover(svg,x,y,content,rows){
 const {width:W,height:H}=svg.viewBox.baseVal
 if(!(x>=0&&x<W&&y>=0&&y<H))return
 const ctx=document.createElement('canvas').getContext('2d')
 const inside=d=>d&&ctx.isPointInPath(new Path2D(d),x,y,'evenodd')
 const review=decodeReview(svg.getAttribute('data-hf-review'))
 const src=currentSource({svgContent:content}),s=src?.halftoneSettings||{}
 const pitch=Number(Object.values(rows).find(r=>r.slitPitchMm)?.slitPitchMm||s.controls?.pitch||2.5)
 let z=review?.regions.find(r=>inside(r.d))
 if(z?.reason==='excluded')return
 const shapes=Array.from(svg.querySelectorAll('[data-halftone-zone]'))
 if(shapes.some(el=>el.tagName.toLowerCase()!=='path'||inside(el.getAttribute('d'))))return
 if(!z&&src?.hasRawHalftone&&s.controls){
   try{z=await original(src,W,H,pitch,inside)}catch{}
 }
 if(!z&&s.excludedRegions?.length&&!review)return
 if(s.excludedRegions?.includes(z?.id))return
 const other=shapes.map(el=>el.getAttribute('d')).concat((review?.regions||[]).filter(r=>r.reason==='excluded').map(r=>r.d))
 let d=isolate(z?.d||('M0 0L'+W+' 0L'+W+' '+H+'L0 '+H+'Z'),other,inside)
 if(!d)return
 const id='halftone-recovered-'+crypto.randomUUID(),raw=z&&/^[\w-]+$/.test(z?.id)?z.id:id
 let line=new Map(s.overrides||[]).get(raw)??z?.angle??s.controls?.angle??90
 if(!z){try{const split=await splitDirections(svg,d,x,y,W,H,pitch);if(split){d=split.d;line=split.line}}catch{}}
 const angle=(line+270)%360,a=angle*Math.PI/180
 const inverse=z?.polarity==='inverse',title='Recovered region · '+(inverse?'−':'+')+'2'
 const tag='<path id="'+id+'" data-zone-id="'+id+'" data-halftone-zone="true" data-hf-region-id="'+raw+'" data-halftone-polarity="'+(inverse?'inverse':'normal')+'" data-halftone-count="2" fill="#101419" fill-opacity="0" data-label-x="'+x+'" data-label-y="'+y+'" fill-rule="evenodd" clip-rule="evenodd" pointer-events="all" d="'+d+'"/>'
 return {id,tag,zone:{id,originalId:id,tagName:'path',defaultName:title},row:{zoneId:id,originalId:id,tagName:'path',zoneName:title,frameCount:2,windowWidth:pitch*.45,slitPitchMm:pitch,revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)},phase:inverse!==(s.outputMode==='inverse')?0:.5,zOrder:shapes.length+1,isStatic:true,sourceId:null,lockToCommonAnchor:false,notes:'Two-frame trial. Frames may overlap.'}}
}

// On legacy sheets without a contour table, detect changes in the printed line
// direction from the local image gradient. Keep the original vector perimeter.
async function splitDirections(svg,d,x,y,W,H,pitch){
 const uri=svg.querySelector('image[data-inthebox-mask-art]')?.getAttribute('href')
 if(!/^data:image\/png;base64,/.test(uri))return
 const im=new Image();im.src=uri;await im.decode()
 const c=document.createElement('canvas'),s=Math.min(1600/Math.max(W,H),12/pitch)
 const w=c.width=Math.round(W*s),h=c.height=Math.round(H*s),ctx=c.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0,w,h)
 const data=ctx.getImageData(0,0,w,h).data,step=Math.max(3,Math.round(pitch*s*.5)),cols=Math.ceil(w/step),rows=Math.ceil(h/step)
 const contour=new Path2D(d)
 function axis(i,j){
   let a=0,b=0,total=0
   for(let v=Math.max(1,j-step);v<Math.min(h-1,j+step);v++)for(let u=Math.max(1,i-step);u<Math.min(w-1,i+step);u++){
     const p=4*(v*w+u),dx=data[p+4]-data[p-4],dy=data[p+w*4]-data[p-w*4]
     a+=dx*dx-dy*dy;b+=2*dx*dy;total+=dx*dx+dy*dy
   }
   return total&&Math.hypot(a,b)>total*.32?Math.atan2(b,a)/2:null
 }
 const ref=axis(Math.round(x*s),Math.round(y*s))
 if(ref==null)return
 const rects=[],line=(Math.round(ref*180/Math.PI)+270)%180
 let removed=0
 for(let j=0;j<rows;j++){
   let start=-1
   for(let i=0;i<=cols;i++){
     const u=Math.round((i+.5)*step),v=Math.round((j+.5)*step)
     let cut=false
     if(i<cols&&ctx.isPointInPath(contour,u/s,v/s,'evenodd')){
       const a=axis(u,v)
       cut=a!=null&&Math.abs(Math.cos(a-ref))<.92
     }
     if(cut){removed++;if(start<0)start=i}
     else if(start>=0){
       const X=start*step/s,Y=j*step/s,U=i*step/s,V=(j+1)*step/s
       rects.push([[[X,Y],[U,Y],[U,V],[X,V],[X,Y]]]);start=-1
     }
   }
 }
 if(removed<5||rects.length>1200)return {line,d}
 const pieces=clip().difference(polygonsFromPath(d),...rects)
 return {line,d:pieces.map(path).find(p=>ctx.isPointInPath(new Path2D(p),x,y,'evenodd'))||d}
}
