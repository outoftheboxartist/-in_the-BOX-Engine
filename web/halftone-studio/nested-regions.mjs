// Optical zones are exclusive, even when their source contours are nested.
// Boolean results preserve holes and disconnected islands as compound SVG paths.
import * as pc from '../motion-lab/polygon-clipping.js'
import {polygonsFromPath,ringsFromPath} from './directional.mjs?v=95'
const clipping=()=>globalThis.polygonClipping||pc.default
const fmt=v=>String(+v.toFixed(5))
const ringArea=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0))/2
const polyArea=p=>p.reduce((s,poly)=>s+ringArea(poly[0])-poly.slice(1).reduce((a,r)=>a+ringArea(r),0),0)
const pathOf=p=>p.flatMap(poly=>poly.map(r=>r.slice(0,-1).map(([x,y],i)=>(i?'L ':'M ')+fmt(x)+' '+fmt(y)).join(' ')+' Z')).join(' ')
const areaCache=new Map()
export function regionArea(d){
 if(areaCache.has(d))return areaCache.get(d)
 const a=polyArea(polygonsFromPath(d))
 if(areaCache.size>=128)areaCache.delete(areaCache.keys().next().value)
 areaCache.set(d,a);return a
}
export function regionContains(d,p){
 let hit=false
 for(const r of ringsFromPath(d))for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [x,y]=r[i],[X,Y]=r[j];if((y>p[1])!==(Y>p[1])&&p[0]<(X-x)*(p[1]-y)/(Y-y)+x)hit=!hit
 }
 return hit
}
// A local hit can create a smaller child inside a large saved color wash.
// A comparable or larger hit is an edit of the existing region.
export function preferSourceHit(source,saved){
 return !!source&&(!saved||regionArea(source.d)<regionArea(saved.d)*.90)
}
export function resolveNested(existing,selected){
 const next=new Map(existing),ordered=[...selected].sort((a,b)=>regionArea(b.d)-regionArea(a.d))
 for(const input of ordered){
  const updating=next.has(input.id),z={...input},seed=z.traceSeed||z.anchor;
  let shape=polygonsFromPath(z.d),a=polyArea(shape),changed=false
  if(a<1e-7)throw Error('This boundary has no usable area.')
  for(const [id,other] of next){
   if(id===z.id)continue
   if(z.partition!=null&&other.partition===z.partition)continue
   const otherShape=polygonsFromPath(other.d),intersection=clipping().intersection(shape,otherShape),overlap=polyArea(intersection)
   if(overlap<1e-7)continue
   const otherA=polyArea(otherShape)
   // A deliberate smaller child can carve its space from a larger region.
   // Expansion of an existing zone never touches its siblings.
   const carve=!updating&&a<otherA*.98&&(overlap>=a*.97||seed&&regionContains(other.d,seed))
   if(carve){
    const rest=clipping().difference(otherShape,shape),d=pathOf(rest)
    if(d&&polyArea(rest)>1e-7)next.set(id,{...other,d,partition:null})
    else next.delete(id)
   }else{
    shape=clipping().difference(shape,otherShape);a=polyArea(shape);z.partition=null;changed=true
    if(a<1e-7)throw Error('This color area is already covered. Pick a smaller region, or choose Edit added.')
   }
  }
  if(changed)z.d=pathOf(shape);next.set(z.id,z)
 }
 return next
}
