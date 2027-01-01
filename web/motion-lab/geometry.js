const NS = "http://www.w3.org/2000/svg";
export const BACKGROUND_ID="negative-space-background";
const area=r=>r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1]},0)/2;
function contains(r,[x,y]){
  let yes=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const [a,b]=r[i],[c,d]=r[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
}
function contours(d,scale){
  const svg=window.itbSvgPath(d||"").abs().unshort().unarc();
  if(svg.err)throw new Error("A foreground outline is not a valid SVG path.");
  const rings=[]; let r=[], x=0,y=0,sx=0,sy=0;
  const finish=()=>{if(r.length>=3&&Math.abs(area(r))>1e-8)rings.push(r);r=[];};
  function point(u,v){r.push([u,v]);x=u;y=v;}
  function curve(cp){
    const pos=[[x,y],...cp];
    const len=pos.slice(1).reduce((a,q,i)=>a+Math.hypot(q[0]-pos[i][0],q[1]-pos[i][1]),0);
    const n=Math.ceil(Math.max(8,Math.min(220,len*scale/.15)));
    const [X,Y]=cp.at(-1);
    for(let i=1;i<=n;i++){
      const t=i/n,u=1-t,weights=cp.length===2?[u*u,2*u*t,t*t]:[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
      r.push([0,1].map(j=>pos.reduce((a,q,k)=>a+q[j]*weights[k],0)));
    }
    x=X;y=Y;
  }
  for(const [c,...a] of svg.segments){
    if(c==="M"){finish();point(...a);sx=x;sy=y;}
    else if(c==="L")point(...a);
    else if(c==="H")point(a[0],y);
    else if(c==="V")point(x,a[0]);
    else if(c==="C"||c==="Q")curve(a.flatMap((v,i)=>i%2?[]:[[v,a[i+1]]]));
    else if(c==="Z"){finish();x=sx;y=sy;}
  }
  finish();return rings;
}
function rawRings(el,scale){
  const n=(key,def=0)=>{const raw=el.getAttribute(key);return raw===null?def:Number.parseFloat(raw);};
  if(el.localName==="path")return contours(el.getAttribute("d"),scale);
  if(["polygon","polyline"].includes(el.localName)){
    const v=(el.getAttribute("points")||"").match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)?.map(Number)||[];
    return [v.flatMap((x,i)=>i%2?[]:[[x,v[i+1]]])];
  }
  if(el.localName==="rect"){
    const x=n("x"),y=n("y"),w=n("width"),h=n("height");
    if(!(w>0&&h>0))return [];
    const rx=Math.max(0,Math.min(w/2,n("rx",n("ry")))),ry=Math.max(0,Math.min(h/2,n("ry",n("rx"))));
    if(!rx||!ry)return [[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];
    return contours(`M${x+rx},${y}H${x+w-rx} A${rx},${ry} 0 0 1 ${x+w},${y+ry} V${y+h-ry} A${rx},${ry} 0 0 1 ${x+w-rx},${y+h} H${x+rx} A${rx},${ry} 0 0 1 ${x},${y+h-ry} V${y+ry} A${rx},${ry} 0 0 1 ${x+rx},${y} Z`,scale);
  }
  if(["ellipse","circle"].includes(el.localName)){
    const cx=n("cx"),cy=n("cy"),rx=n("rx",n("r")),ry=n("ry",n("r"));
    if(!(rx>0&&ry>0))return [];
    const N=Math.ceil(Math.max(64,Math.min(600,Math.max(rx,ry)*scale*1.8)));
    return [Array.from({length:N},(_,i)=>{const a=2*Math.PI*i/N;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)];})];
  }
  return [];
}
function filled(rings,evenodd,pc){
  const input=rings.filter(r=>r.length>=3&&r.every(p=>p.every(Number.isFinite))&&Math.abs(area(r))>1e-8)
    .map(r=>({r,a:area(r),w:0})).sort((a,b)=>Math.abs(b.a)-Math.abs(a.a));
  let result=[];
  for(const [i,item] of input.entries()){
    const parent=input.slice(0,i).reverse().find(p=>contains(p.r,item.r[0]));
    const previous=parent?.w||0;
    item.w=evenodd?1-previous:previous+Math.sign(item.a);
    if(!previous&&item.w)result=pc.union(result,[item.r]);
    if(previous&&!item.w)result=pc.difference(result,[item.r]);
  }
  return result;
}
export async function makeBackground(svg, physicalW, physicalH, transform, optionalBezier=.04){
  const pc=window.polygonClipping;
  if(!pc||!window.itbSvgPath)throw new Error("Geometry library did not load. Refresh and retry.");
  const doc=new DOMParser().parseFromString(svg,"image/svg+xml"),root=doc.documentElement;
  if(root.localName!=="svg")throw new Error("Open a document first.");
  const [x,y,w,h]=(root.getAttribute("viewBox")||`0 0 ${physicalW} ${physicalH}`).trim().split(/[\s,]+/).map(Number);
  if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw new Error("Set a valid document size first.");
  const scale=Math.min(physicalW/w,physicalH/h);
  const sheet=[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];
  root.querySelector(`[data-zone-id="${BACKGROUND_ID}"]`)?.remove();
  const cutouts=[];
  for(const el of root.querySelectorAll("[data-zone-id]")){
    if(el.closest("defs,clipPath,mask,pattern,symbol"))continue;
    const [a,b,c,d,e,f]=transform(el);
    const rings=rawRings(el,Math.max(.01,scale*Math.max(Math.hypot(a,b),Math.hypot(c,d))*.04/optionalBezier)).map(r=>r.map(([u,v])=>[a*u+c*v+e,b*u+d*v+f]));
    const rule=el.closest("[fill-rule]")?.getAttribute("fill-rule");
    const portion=filled(rings,rule==="evenodd",pc);
    if(portion.length)cutouts.push(portion);
  }
  // Chunk the sweep to keep very dense square layouts responsive.
  let remaining=[sheet];
  for(let i=0;i<cutouts.length&&remaining.length;i+=32){
    if(i)await new Promise(r=>setTimeout(r,0));
    remaining=pc.difference(remaining,...cutouts.slice(i,i+32));
  }
  if(!remaining.length)throw new Error("The foreground already fills the document. There is no negative space to animate.");
  const fmt=v=>String(Number(v.toFixed(5)));
  const d=remaining.flat().map(r=>r.slice(0,-1).map(([a,b],i)=>`${i?"L":"M"} ${fmt(a)} ${fmt(b)}`).join(" ")+" Z").join(" ");
  const path=doc.createElementNS(NS,"path");
  for(const [key,value] of Object.entries({d,id:BACKGROUND_ID,"data-zone-id":BACKGROUND_ID,"data-editor-label":"Negative Space","data-negative-space":"true","fill-rule":"evenodd","clip-rule":"evenodd",fill:"#08282b",stroke:"#00b2ba","stroke-width":String(Math.min(w,h)/650),role:"button"}))path.setAttribute(key,value);
  const first=root.querySelector("[data-zone-id]");
  let before=first;
  while(before&&before.parentElement!==root)before=before.parentElement;
  root.insertBefore(path,before||null);
  return new XMLSerializer().serializeToString(doc);
}
// Our generated paths are exclusively M/L/Z and normalized into separate rings.
export function generatedRings(d,map){
  // Generated contours may use M 10 20 or M10 20. Both are valid SVG.
  // Keep compound rings separate so holes survive drawing, slicing and export.
  const number="[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?";
  const pair=new RegExp("[ML]\\s*("+number+")[,\\s]+("+number+")","g");
  return (d.match(/M[^Z]+Z/g)||[]).map(s=>[...s.matchAll(pair)].map(m=>[Number(m[1]),Number(m[2])])).filter(r=>r.length>=3&&r.every(p=>p.every(Number.isFinite))).map(r=>r.map(([x,y])=>map(x,y)));
}
export function cutBackground(line,rings){
  const {x1,y1,x2,y2}=line, dx=x2-x1,dy=y2-y1, ts=[0,1];
  if(Math.hypot(dx,dy)<1e-10)return [];
  for(const r of rings)for(let i=0;i<r.length;i++){
    const p=r[i],q=r[(i+1)%r.length], ux=q.x-p.x,uy=q.y-p.y, vx=p.x-x1,vy=p.y-y1;
    const det=dx*uy-dy*ux;if(Math.abs(det)<1e-10)continue;
    const t=(vx*uy-vy*ux)/det,u=(vx*dy-vy*dx)/det;
    if(t>0&&t<1&&u>=0&&u<=1)ts.push(t);
  }
  ts.sort((a,b)=>a-b);
  const xy=rings.map(r=>r.map(p=>[p.x,p.y])),out=[];
  for(let i=1;i<ts.length;i++){
    const a=ts[i-1],b=ts[i],t=(a+b)/2;
    if(b-a>1e-8&&xy.reduce((inside,r)=>inside!==contains(r,[x1+t*dx,y1+t*dy]),false))
      out.push({x1:x1+a*dx,y1:y1+a*dy,x2:x1+b*dx,y2:y1+b*dy});
  }
  return out;
}
export function contourD(rings){
  return rings.map(r=>r.map((p,i)=>`${i?"L":"M"} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(" ")+" Z").join(" ");
}

export function beginZone(ctx,geo,scale=1,xy=null){
  const project=xy||((p)=>[p.x*scale,p.y*scale]);
  ctx.beginPath();
  for(const ring of geo.negativeRings||[geo.polygonMm]){
    for(const [index,p] of ring.entries()){const [x,y]=project(p);if(index)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
    ctx.closePath();
  }
}
export function zoneContains(p,geo,fallback){
  if(!geo?.negativeRings)return fallback(p,geo?.polygonMm||[]);
  return geo.negativeRings.reduce((inside,r)=>inside!==contains(r.map(q=>[q.x,q.y]),[p.x,p.y]),false);
}
export function maskPolygons(geo,strips){
  const pc=window.polygonClipping;
  const shape=filled(geo.negativeRings.map(r=>r.map(p=>[p.x,p.y])),true,pc);
  const result=strips?strips.flatMap(s=>pc.intersection(shape,[s.corners.map(p=>[p.x,p.y])])):shape;
  return result.map(poly=>contourD(poly.map(r=>r.slice(0,-1).map(([x,y])=>({x,y})))));
}

// Pixel bins at the preview's coarse diagnostic resolution overlap on shared
// edges. Use actual area for this compound zone, not both antialias fringes.
export function compoundOverlap(a,b){
  if(!a?.negativeRings&&!b?.negativeRings)return null;
  try{
    const pc=window.polygonClipping;
    const shape=g=>filled((g.negativeRings||[g.polygonMm]).map(r=>r.map(p=>[p.x,p.y])),true,pc);
    const size=p=>p.reduce((a,poly)=>a+Math.abs(area(poly[0]))-poly.slice(1).reduce((n,r)=>n+Math.abs(area(r)),0),0);
    const A=shape(a), B=shape(b), min=Math.min(size(A),size(B));
    return min>0?size(pc.intersection(A,B))/min:0;
  }catch{return null;}
}
