// Local, seed-connected perceptual trace. No global palette or resampling.
// Geometry is made in source-pixel space and only then mapped to document mm.
const LIN = Float64Array.from({length:256},(_,i)=>{
  const s=i/255; return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
});
const clamp=(n,lo,hi,def)=>Number.isFinite(+n)?Math.min(hi,Math.max(lo,+n)):def;
function lab(r,g,b,out){
  const R=LIN[r],G=LIN[g],B=LIN[b];
  const l=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B);
  const m=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B);
  const s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B);
  out[0]=.2104542553*l+.793617785*m-.0040720468*s;
  out[1]=1.9779984951*l-2.428592205*m+.4505937099*s;
  out[2]=.0259040371*l+.7827717662*m-.808675766*s;
}
function signedArea(p){
  let area=0;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]; area+=a[0]*b[1]-b[0]*a[1];
  }
  return area/2;
}
function removeStraight(p){
  if(p.length<4)return p;
  return p.filter((b,i)=>{
    const a=p[(i+p.length-1)%p.length],c=p[(i+1)%p.length];
    return Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-10;
  });
}
function refine(raw,detail,smoothing){
  const p=removeStraight(raw);
  // A four-sided pixel island or hole must survive even strong smoothing.
  if(p.length<=4)return p;
  // Move only corners belonging to actual pixel stair steps, not corners
  // connecting long straight segments. Every move is < half a source pixel.
  // In a pixel-corner graph, these disjoint local neighborhoods cannot cross
  // a nonincident edge; exact shared/touching vertices are protected below.
  const seen=new Map;
  for(const q of p){const k=q[0]+','+q[1];seen.set(k,(seen.get(k)||0)+1)}
  const strength=.46*(.65*smoothing/100+.35*(1-detail/100));
  if(strength<=1e-6)return p;
  const out=p.map((b,i)=>{
    const a=p[(i+p.length-1)%p.length], c=p[(i+1)%p.length];
    const al=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
    const cl=Math.abs(c[0]-b[0])+Math.abs(c[1]-b[1]);
    // Require an adjacent staircase, and protect real, dominant corners.
    if(seen.get(b[0]+','+b[1])>1 || al>2 || cl>2 || al+cl>3)return b;
    const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    const ap=p[(i+p.length-2)%p.length],cn=p[(i+2)%p.length];
    const prevCross=(a[0]-ap[0])*(b[1]-a[1])-(a[1]-ap[1])*(b[0]-a[0]);
    const nextCross=(c[0]-b[0])*(cn[1]-c[1])-(c[1]-b[1])*(cn[0]-c[0]);
    if(cross*prevCross>=0 && cross*nextCross>=0)return b;
    return [b[0]+strength*((a[0]-b[0])/al+(c[0]-b[0])/cl)*.5,
      b[1]+strength*((a[1]-b[1])/al+(c[1]-b[1])/cl)*.5];
  });
  const result=removeStraight(out);
  return result.length>=3&&signedArea(result)*signedArea(p)>0?result:p;
}
/** Return an exact connected color island with optional bounded staircase refinement.
 *  data: RGBA byte array (or ImageData). x,y: source pixel seed.
 *  tolerance/detail/smoothing: 0–100; noise: enclosed hole area in source px².
 *  Returns rings (source-pixel vertices), d/anchor (document mm),
 *  area (# selected pixels before optional cleanup), areaMm2, colorHex.
 */
export function precisionTrace(data,w,h,seedX,seedY,opts={}){
  data=data?.data??data;
  w=Math.floor(+w);h=Math.floor(+h);
  const n=w*h;
  if(!data||!Number.isSafeInteger(n)||w<1||h<1||n>0x7fffffff||data.length<n*4)return null;
  const x=Math.floor(+seedX),y=Math.floor(+seedY);
  if(!Number.isFinite(x+y)||x<0||x>=w||y<0||y>=h)return null;
  const seed=y*w+x, off=seed*4;
  if(data[off+3]<8)return null;
  const tolerance=clamp(opts.tolerance,0,100,12);
  const detail=clamp(opts.detail,0,100,85);
  const smoothing=clamp(opts.smoothing,0,100,20);
  const noise=clamp(opts.noise,0,100,0);
  const widthMm=clamp(opts.widthMm,.000001,1e6,w),heightMm=clamp(opts.heightMm,.000001,1e6,h);
  const sx=widthMm/w,sy=heightMm/h;
  const target=new Float64Array(3),temp=new Float64Array(3);
  lab(data[off],data[off+1],data[off+2],target);
  const limit=(tolerance/100)**2+1e-20;
  // Fixed typed buffers: at most five bytes per pixel for flood filling.
  const mask=new Uint8Array(n),queue=new Int32Array(n);
  let tail=1,head=0, minX=x,maxX=x,minY=y,maxY=y;
  queue[0]=seed;mask[seed]=2;
  const seedAlpha=data[off+3];
  const seedR=data[off],seedG=data[off+1],seedB=data[off+2];
  // Small color cache accelerates illustrations with flat fills without the
  // unbounded memory of caching every color in a noisy photograph.
  const keys=new Int32Array(4096);keys.fill(-1);
  const accepted=new Uint8Array(4096);
  function visit(i){
    if(mask[i])return;
    mask[i]=1;
    const j=i*4,alpha=data[j+3];
    if(alpha<8)return;
    const rgb=(data[j]<<16)|(data[j+1]<<8)|data[j+2];
    const key=rgb*256+alpha;
    const idx=((key^(key>>>12)^(key>>>24))>>>0)&4095;
    let ok;
    if(accepted[idx]&&keys[idx]===(key|0))ok=accepted[idx]===2;
    else{
      if(data[j]===seedR&&data[j+1]===seedG&&data[j+2]===seedB&&alpha===seedAlpha)ok=true;
      else{
        lab(data[j],data[j+1],data[j+2],temp);
        const a=temp[0]-target[0],b=temp[1]-target[1],c=temp[2]-target[2],d=(alpha-seedAlpha)/255;
        ok=a*a+b*b+c*c+d*d<=limit;
      }
      keys[idx]=key|0; accepted[idx]=ok?2:1;
    }
    if(ok){mask[i]=2;queue[tail++]=i}
  }
  while(head<tail){
    const p=queue[head++],px=p%w,py=(p/w)|0;
    if(px<minX)minX=px;if(px>maxX)maxX=px;if(py<minY)minY=py;if(py>maxY)maxY=py;
    if(px>0)visit(p-1);if(px+1<w)visit(p+1);
    if(py>0)visit(p-w);if(py+1<h)visit(p+w);
  }
  // A compact directed edge graph within the selected bounding box. Every
  // edge has the selected pixel on its right. Right-turn routing separates
  // diagonal touching contours while retaining the original 4-connectivity.
  const bw=maxX-minX+2,bh=maxY-minY+2,edges=new Uint8Array(bw*bh);
  const touches=new Set;
  for(let q=0;q<tail;q++){
    const p=queue[q],px=p%w,py=(p/w)|0;
    const v=(py-minY)*bw+px-minX;
    if(py===0||mask[p-w]!==2)edges[v]|=1;
    if(px===w-1||mask[p+1]!==2)edges[v+1]|=2;
    if(py===h-1||mask[p+w]!==2)edges[v+bw+1]|=4;
    if(px===0||mask[p-1]!==2)edges[v+bw]|=8;
  }
  for(let v=0;v<edges.length;v++)if(edges[v]&&(edges[v]&(edges[v]-1)))touches.add(v);
  const moves=[1,bw,-1,-bw],raws=[];
  for(let v=0;v<edges.length;v++)while(edges[v]){
    let at=v,dir=31-Math.clz32(edges[v]&-edges[v]),guard=0;
    const points=[];
    do{
      if(!(edges[at]&(1<<dir)))break;
      points.push([at%bw+minX,((at/bw)|0)+minY]);
      edges[at]&=~(1<<dir);at+=moves[dir];
      if(at===v)break;
      const avail=edges[at];
      let next=-1;
      for(const d of [(dir+1)&3,dir,(dir+3)&3,(dir+2)&3])if(avail&(1<<d)){next=d;break}
      if(next<0)break;dir=next;
    }while(++guard<=edges.length*4);
    if(at===v&&points.length>=4)raws.push(points);
  }
  // The graph's signed ring area is exact before optional contour refinement.
  // Keep any corner-touching contours pixel-exact so they cannot cross.
  const rings=[];
  for(const p of raws){
    const a=signedArea(p);
    if(!a||(a<0&&-a<=noise))continue;
    let touching=false;
    if(touches.size)for(const q of p){if(touches.has((q[1]-minY)*bw+q[0]-minX)){touching=true;break}}
    rings.push(touching?removeStraight(p):refine(p,detail,smoothing));
  }
  if(!rings.length)return null;
  const fmt=v=>String(+v.toFixed(6));
  const d=rings.map(p=>p.map((a,i)=>(i?'L':'M')+fmt(a[0]*sx)+' '+fmt(a[1]*sy)).join(' ')+' Z').join(' ');
  return {d,rings,colorHex:'#'+[seedR,seedG,seedB].map(v=>v.toString(16).padStart(2,'0')).join(''),
    anchor:{x:(x+.5)*sx,y:(y+.5)*sy},area:tail,areaMm2:tail*sx*sy,
    bounds:{x:minX*sx,y:minY*sy,width:(maxX-minX+1)*sx,height:(maxY-minY+1)*sy},
    tolerance,detail,smoothing,noise};
}
