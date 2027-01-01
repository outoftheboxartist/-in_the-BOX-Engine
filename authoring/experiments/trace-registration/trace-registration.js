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
