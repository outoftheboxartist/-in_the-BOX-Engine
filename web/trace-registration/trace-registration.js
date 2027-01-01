// The outline lives in pixel-edge coordinates, never in screen pixels.
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
function ringArea(points){
  return points.reduce((sum,[x,y],i)=>{const [u,v]=points[(i+1)%points.length];return sum+x*v-y*u},0)/2;
}
function lineDistance([x,y],[a,b],[c,d]){
  const dx=c-a,dy=d-b, len=dx*dx+dy*dy;
  const u=len?Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/len)):0;
  return (x-a-u*dx)**2+(y-b-u*dy)**2;
}
function shorten(points,eps){
  if(points.length<4)return points;
  const keep=new Set([0,points.length-1]), stack=[[0,points.length-1]];
  while(stack.length){
    const [lo,hi]=stack.pop();let at=0,best=eps*eps;
    for(let i=lo+1;i<hi;i++){const d=lineDistance(points[i],points[lo],points[hi]);if(d>best){best=d;at=i}}
    if(at){keep.add(at);stack.push([lo,at],[at,hi]);}
  }
  return points.filter((p,i)=>keep.has(i));
}
function simplifyRing(ring,epsilon){
  const points=ring.filter(([x,y],i)=>{
    const [a,b]=ring[(i+ring.length-1)%ring.length],[c,d]=ring[(i+1)%ring.length];
    return (x-a)*(d-y)!==(y-b)*(c-x);
  });
  if(points.length<5||epsilon<.5)return points;
  const a=points[0];
  let far=0,idx=1;
  for(let i=1;i<points.length;i++){const q=(points[i][0]-a[0])**2+(points[i][1]-a[1])**2;if(q>far){far=q;idx=i}}
  const originalArea=ringArea(points);
  // Keep narrow gaps and tiny interior islands. The slider can smooth detail,
  // but can't collapse a component or reverse its winding.
  const eps=Math.min(1.7,Math.max(0,epsilon),Math.sqrt(Math.abs(originalArea))*.045);
  const simple=shorten(points.slice(0,idx+1),eps).slice(0,-1).concat(shorten([...points.slice(idx),a],eps).slice(0,-1));
  const loss=Math.abs(ringArea(simple)-originalArea);
  return simple.length>=3&&loss<Math.abs(originalArea)*.045?simple:points;
}
function outlines(w,h,items,inside,epsilon){
  const stride=w+1, graph=new Map();
  function edge(x,y,k){const key=y*stride+x;graph.set(key,(graph.get(key)||0)|(1<<k));}
  for(const i of items){
    const x=i%w,y=(i-x)/w;
    if(y===0||!inside(i-w))edge(x,y,0);
    if(x===w-1||!inside(i+1))edge(x+1,y,1);
    if(y===h-1||!inside(i+w))edge(x+1,y+1,2);
    if(x===0||!inside(i-1))edge(x,y+1,3);
  }
  const rings=[];
  while(graph.size){
    const [start,mask]=graph.entries().next().value;
    let point=start, direction=[0,1,2,3].find(k=>mask&(1<<k));
    const points=[];
    for(;;){
      const here=graph.get(point)||0;
      if(!(here&(1<<direction)))throw Error("Couldn't close a trace edge.");
      const rest=here&~(1<<direction); if(rest)graph.set(point,rest); else graph.delete(point);
      const x=point%stride;points.push([x,(point-x)/stride]);
      const [dx,dy]=directions[direction];point+=dx+dy*stride;
      if(point===start)break;
      const next=graph.get(point)||0;
      // Right first preserves the filled side at an ambiguous diagonal corner.
      const from=direction;direction=[(from+1)%4,from,(from+3)%4,(from+2)%4].find(k=>next&(1<<k));
      if(direction===undefined)throw Error("Couldn't follow a trace edge.");
    }
    if(points.length>=4){const r=simplifyRing(points,epsilon); if(r.length>=3)rings.push(r);}
  }
  return rings;
}
function island(flags,w,h,start,id){
  const pixels=[start];flags[start]=id;
  for(let n=0;n<pixels.length;n++){
    const i=pixels[n],x=i%w,y=(i-x)/w;
    if(x>0&&flags[i-1]===-1){flags[i-1]=id;pixels.push(i-1)}
    if(x<w-1&&flags[i+1]===-1){flags[i+1]=id;pixels.push(i+1)}
    if(y>0&&flags[i-w]===-1){flags[i-w]=id;pixels.push(i-w)}
    if(y<h-1&&flags[i+w]===-1){flags[i+w]=id;pixels.push(i+w)}
  }
  return pixels;
}
function pathData(rings,sx=1,sy=1){
  const f=n=>String(Number(n.toFixed(5)));
  return rings.map(r=>r.map(([x,y],i)=>`${i?"L":"M"} ${f(x*sx)} ${f(y*sy)}`).join(" ")+" Z").join(" ");
}
export function rasterFitSize(width,height,max=768){
  const scale=Math.min(1,max/Math.max(width,height));
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export function colorOutline(data,w,h,x,y,color,tolerance,claimed,epsilon=1){
  const seed=y*w+x;
  if(x<0||y<0||x>=w||y>=h||claimed?.[seed]||data[seed*4+3]<20)return null;
  const flags=new Int32Array(w*h),limit=tolerance*tolerance;
  for(let i=0;i<flags.length;i++){
    const q=i*4;
    if(data[q+3]>=20&&!claimed?.[i]&&((data[q]-color.r)**2+(data[q+1]-color.g)**2+(data[q+2]-color.b)**2)<=limit)flags[i]=-1;
  }
  if(flags[seed]!==-1)return null;
  const selected=island(flags,w,h,seed,1);
  const rings=outlines(w,h,selected,i=>flags[i]===1,epsilon);
  return rings.length?{rings,pathD:pathData(rings),islandPixelIndices:selected}:null;
}
export function colorTrace(canvas,x,y,color,tolerance,claimed,epsilon,nameColor){
  const {width:w,height:h}=canvas, ctx=canvas.getContext("2d");
  if(!ctx)return null;
  const result=colorOutline(ctx.getImageData(0,0,w,h).data,w,h,x,y,color,tolerance,claimed,epsilon);
  if(!result)return null;
  const {r,g,b}=color;
  return {...result,colorHex:"#"+[r,g,b].map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase(),colorName:nameColor(r,g,b)};
}
export function placementPath(result,canvas,image){
  return pathData(result.rings,(image.naturalWidth||canvas.width)/canvas.width,(image.naturalHeight||canvas.height)/canvas.height);
}
export function blackWhiteOutlines(data,w,h,threshold,invert=false,smoothing=1,skipBackground=true){
  const flags=new Int32Array(w*h),paths=[];
  for(let i=0;i<flags.length;i++){
    const q=i*4,brightness=.2126*data[q]+.7152*data[q+1]+.0722*data[q+2];
    if(data[q+3]>=50&&(invert?brightness>=threshold:brightness<threshold))flags[i]=-1;
  }
  let id=0;
  for(let i=0;i<flags.length;i++){
    if(flags[i]!==-1)continue;
    const selected=island(flags,w,h,i,++id);
    if(selected.length<3)continue;
    let perimeter=0;
    if(skipBackground&&selected.length>=w*h*.3){
      for(const p of selected){const x=p%w,y=(p-x)/w;perimeter+=+(x===0)+ +(x===w-1)+ +(y===0)+ +(y===h-1);}
      if(perimeter>=.6*(2*w+2*h))continue;
    }
    paths.push(outlines(w,h,selected,p=>flags[p]===id,smoothing));
    if(paths.length>256)throw Error("More than 256 shapes. Raise the contrast or adjust the threshold.");
  }
  return paths;
}
export function blackWhiteTrace(canvas,threshold,invert,smoothing,skipBackground,naturalWidth,naturalHeight){
  const {width:w,height:h}=canvas,ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Could not read the source image.");
  const paths=blackWhiteOutlines(ctx.getImageData(0,0,w,h).data,w,h,threshold,invert,smoothing,skipBackground);
  const a=naturalWidth||w,b=naturalHeight||h;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a} ${b}" width="100%" height="100%" preserveAspectRatio="none"><g fill="#10b981" fill-opacity="0.28" stroke="#6bffe7" stroke-width="${Math.max(a,b)/650}" stroke-linejoin="round">${paths.map(r=>`<path d="${pathData(r,a/w,b/h)}" fill-rule="evenodd" clip-rule="evenodd" data-trace-outline="true" />`).join("")}</g></svg>`;
}
export function tracePoint(clientX,clientY,image,canvas){
  const box=image.getBoundingClientRect();
  if(!(box.width&&box.height&&canvas.width&&canvas.height))return null;
  const x=clientX-box.left,y=clientY-box.top;
  if(x<0||y<0||x>=box.width||y>=box.height)return null;
  return {x:Math.min(canvas.width-1,Math.floor(x/box.width*canvas.width)),y:Math.min(canvas.height-1,Math.floor(y/box.height*canvas.height)),ox:x,oy:y};
}

// Color-cluster candidates are computed once per source/settings change.
// Connected components retain closed rings and holes in shared pixel coordinates.
export function autoColorRegions(data,w,h,{colors=15,detail=72,minArea=14,maxShapes=64,ignoreBackground=true,monochrome=false}={}){
 const n=w*h,K=Math.max(2,Math.min(24,Math.round(colors))), bins=new Map()
 for(let i=0;i<n;i++){
  const j=i*4;if(data[j+3]<20)continue
  const r=data[j],g=data[j+1],b=data[j+2],v=monochrome?(.2126*r+.7152*g+.0722*b>=128?31:0):((r>>3)<<10)|((g>>3)<<5)|(b>>3)
  let a=bins.get(v);if(!a)bins.set(v,a=[0,0,0,0]);a[0]++;a[1]+=monochrome?(v?255:0):r;a[2]+=monochrome?(v?255:0):g;a[3]+=monochrome?(v?255:0):b
 }
 const hist=[...bins].map(([key,[weight,r,g,b]])=>({key,weight,r:r/weight,g:g/weight,b:b/weight})).sort((a,b)=>b.weight-a.weight)
 if(!hist.length)return []
 const centers=[hist[0]],dist=(a,b)=>(a.r-b.r)**2+(a.g-b.g)**2+(a.b-b.b)**2
 while(centers.length<Math.min(monochrome?2:K,hist.length)){
  let best=-1,point
  for(const a of hist){const score=Math.min(...centers.map(c=>dist(a,c)))*Math.sqrt(a.weight);if(score>best){best=score;point=a}}
  if(best<=0)break;centers.push(point)
 }
 const nearest=a=>{let out=0,score=Infinity;centers.forEach((c,i)=>{const s=dist(a,c);if(s<score){score=s;out=i}});return out}
 for(let step=0;step<5;step++){
  const sums=centers.map(()=>[0,0,0,0])
  for(const a of hist){const s=sums[nearest(a)];s[0]+=a.weight;s[1]+=a.r*a.weight;s[2]+=a.g*a.weight;s[3]+=a.b*a.weight}
  sums.forEach(([weight,r,g,b],i)=>{if(weight)centers[i]={r:r/weight,g:g/weight,b:b/weight}})
 }
 const palette=new Map(hist.map(a=>[a.key,nearest(a)])), labels=new Int16Array(n).fill(-1),ids=new Int32Array(n).fill(-1)
 for(let i=0;i<n;i++){const j=i*4;if(data[j+3]<20)continue;const r=data[j],g=data[j+1],b=data[j+2],key=monochrome?(.2126*r+.7152*g+.0722*b>=128?31:0):((r>>3)<<10)|((g>>3)<<5)|(b>>3);labels[i]=palette.get(key)}
 let id=0;const components=[]
 for(let i=0;i<n;i++){
  if(ids[i]!==-1||labels[i]<0)continue
  const color=labels[i], current=id++, items=[i];ids[i]=current
  let border=0
  for(let q=0;q<items.length;q++){
    const p=items[q],x=p%w,y=(p-x)/w
    if(x===0||x===w-1||y===0||y===h-1)border++
    for(const v of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){
      if(v>=0&&labels[v]===color&&ids[v]===-1){ids[v]=current;items.push(v)}
    }
  }
  if(items.length<Math.max(minArea,n*(100-detail)*.000002)||ignoreBackground&&(items.length>n*.22&&border>(w+h)*.55||items.length>n*.08&&centers[color].r+centers[color].g+centers[color].b<105))continue
  components.push({id:current,items,color})
 }
 components.sort((a,b)=>b.items.length-a.items.length)
 return components.slice(0,maxShapes).map(c=>{
  const rings=outlines(w,h,c.items,i=>ids[i]===c.id,0),p=centers[c.color]
  const sample=c.items[Math.floor(c.items.length/3)],anchor=[sample%w+.5,Math.floor(sample/w)+.5];return {rings,anchor,area:c.items.length,colorHex:'#'+[p.r,p.g,p.b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}
 }).filter(r=>r.rings.length)
}
