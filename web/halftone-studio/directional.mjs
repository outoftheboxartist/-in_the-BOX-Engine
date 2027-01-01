import * as pc from '../motion-lab/polygon-clipping.js'
import {makeLineBands,fitFrames} from './math.mjs?v=95'
const clipping=()=>globalThis.polygonClipping||pc.default
const num=n=>String(+n.toFixed(5))
export const direction=(n)=>((Number(n)%180)+180)%180
export function ringsFromPath(d){
  return [...d.matchAll(/M([^Z]+)Z/g)].map(m=>[...m[1].matchAll(/([-\d.]+)\s+([-\d.]+)/g)].map(v=>[+v[1],+v[2]])).filter(r=>r.length>=3)
}
export function polygonsFromPath(d){
  const rings=ringsFromPath(d)
  return rings.length?clipping().xor(...rings.map(r=>[r])):[]
}
const pathOf=polys=>polys.flatMap(poly=>poly.map(r=>'M'+r.slice(0,-1).map(([x,y])=>num(x)+' '+num(y)).join('L')+'Z')).join('')
const extent=r=>{let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;for(const p of r){x=Math.min(x,p[0]);X=Math.max(X,p[0]);y=Math.min(y,p[1]);Y=Math.max(Y,p[1])}return{x,y,X,Y}}
const intersects=(a,b)=>a.x<b.X&&a.X>b.x&&a.y<b.Y&&a.Y>b.y
const q=(values,t)=>values.length?values.sort((a,b)=>a-b)[Math.ceil((values.length-1)*t)]:0
function inside(rings,x,y){let hit=false;for(const ring of rings){for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[c,d]=ring[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}}return hit}
export function measureRegion(z,o,bands,angle){
 const r=ringsFromPath(z.d),box=extent(r.flat()),bars=[],gaps=[];
 const step=Math.max(o.pitch*.35,Math.max(box.X-box.x,box.Y-box.y)/48,.15)
 for(let y=box.y+step*.5;y<box.Y;y+=step)for(let x=box.x+step*.5;x<box.X;x+=step)if(inside(r,x,y)){
   const [b,g]=bands.sampleAt(x,y);bars.push(b);gaps.push(g)
 }
 if(!bars.length){const [b,g]=bands.sampleAt(z.cx,z.cy);bars.push(b);gaps.push(g)}
 if(o.outputMode==='inverse'){const a=bars.splice(0);bars.push(...gaps);gaps.splice(0,gaps.length,...a)}
 const bar=q(bars,.5),gap=q(gaps,.5),bar80=q(bars,.8),gap80=q(gaps,.8),normal=o.outputMode==='inverse'?gap<bar:gap<=bar;
 const barFrames=fitFrames(o.pitch,bar80,o.guard),gapFrames=fitFrames(o.pitch,gap80,o.guard),frames=normal?gapFrames:barFrames
 return {...z,angle,bar,gap,bar80,gap80,barFrames,gapFrames,frames,polarity:normal?'normal':'inverse',signedFrames:normal?frames:-frames,opening:normal?gap:bar,count:bars.length,spread:normal?gap80-q(gaps,.2):bar80-q(bars,.2)}
}
export function variantCache(o,tone){const cache=new Map();return a=>{a=direction(a);if(!cache.has(a)){if(cache.size>=8)cache.delete(cache.keys().next().value);cache.set(a,makeLineBands({...o,angle:a},tone))}return cache.get(a)}}
export function adjustedZones(field,o,overrides,variant){
 return field.zones.map(z=>overrides.has(z.id)?measureRegion(z,o,variant(overrides.get(z.id)),overrides.get(z.id)):z)
}
// Clip the original and each reoriented line at the same shared contour. 
// No overlapping cut geometry; the inverse is the same partition with gaps selected.
export function directionalContours(field,o,mode,overrides,variant){
 const cp=clipping(),box=[[[0,0],[o.width,0],[o.width,o.height],[0,o.height],[0,0]]]
 const patches=field.zones.filter(z=>overrides.has(z.id)).map(z=>({z,shape:polygonsFromPath(z.d),bounds:extent(ringsFromPath(z.d).flat()),bands:variant(overrides.get(z.id))})).filter(p=>p.shape.length)
 const key=mode==='inverse'?'gaps':'bars',out=[]
 for(const ring of field[key]){
  const bounds=extent(ring);if(bounds.x>=o.width||bounds.y>=o.height||bounds.X<=0||bounds.Y<=0)continue
  let poly=cp.intersection([ring],box)
  for(const p of patches)if(poly.length&&intersects(bounds,p.bounds))poly=cp.difference(poly,p.shape)
  if(poly.length)out.push(pathOf(poly))
 }
 for(const p of patches)for(const ring of p.bands[key])if(intersects(extent(ring),p.bounds)){
  const poly=cp.intersection([ring],p.shape,box);if(poly.length)out.push(pathOf(poly))
 }
 return out.join('')
}
export function zoneOverlap(a,b){const polys=clipping().intersection(polygonsFromPath(a),polygonsFromPath(b));return polys.some(p=>p[0]?.length>=4)}
