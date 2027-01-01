// Sample the actual bar and adjacent gap fields. Bound analysis independently
// of output DPI, then trace connected components with shared smoothed edges.
export function regions(o,sample,fit){
  const {width:W,height:H,pitch:p,guard}=o
  const scale=Math.min(1/(p*.34),196/Math.max(W,H))
  const w=Math.max(4,Math.ceil(W*scale)),h=Math.max(4,Math.ceil(H*scale)),N=w*h
  const bars=new Float32Array(N),gaps=new Float32Array(N),key=new Int16Array(N)
  const near=(i,fn)=>{
    if(i%w)fn(i-1)
    if(i%w<w-1)fn(i+1)
    if(i>=w)fn(i-w)
    if(i<N-w)fn(i+w)
  }
  for(let i=0;i<N;i++){
    const [b,g]=sample(((i%w+.5)/w-.5)*W,((Math.floor(i/w)+.5)/h-.5)*H)
    bars[i]=b;gaps[i]=g
    // Keep zero-slot light and dark areas distinct.
    key[i]=(g<=b?1:-1)*(1+fit(p,Math.min(b,g),guard))
  }
  const seen=new Uint8Array(N),parts=[]
  for(let i=0;i<N;i++){
    if(seen[i])continue
    const cells=[i];seen[i]=1
    for(const j of cells)near(j,k=>{if(!seen[k]&&key[k]===key[i]){seen[k]=1;cells.push(k)}})
    parts.push(cells)
  }
  // Grow the substantial patches into isolated speckles, never bridge
  // separated islands just because they have the same frame count.
  parts.sort((a,b)=>b.length-a.length)
  const keep=parts.filter((q,i)=>!i||q.length>=(o.detail??18)).slice(0,128)
  const owner=new Int16Array(N).fill(-1),queue=[]
  keep.forEach((q,id)=>{for(const j of q){owner[j]=id;queue.push(j)}})
  for(const j of queue)near(j,k=>{if(owner[k]<0){owner[k]=owner[j];queue.push(k)}})
  const zones=keep.map(()=>({bars:[],gaps:[],edges:new Map(),depth:0}))
  const stride=w+1,adj=new Map(),depth=new Int16Array(N),rim=[]
  for(let i=0;i<N;i++){
    const z=zones[owner[i]],x=i%w,y=Math.floor(i/w),a=x+y*stride
    z.bars.push(bars[i]);z.gaps.push(gaps[i])
    function edge(u,v){
      if(!z.edges.has(u))z.edges.set(u,[])
      z.edges.get(u).push(v)
      for(const k of [u,v])if(!adj.has(k))adj.set(k,new Set())
      adj.get(u).add(v);adj.get(v).add(u)
      if(!depth[i]){rim.push(i);depth[i]=1}
    }
    if(!y||owner[i-w]!==owner[i])edge(a,a+1)
    if(x===w-1||owner[i+1]!==owner[i])edge(a+1,a+stride+1)
    if(y===h-1||owner[i+w]!==owner[i])edge(a+stride+1,a+stride)
    if(!x||owner[i-1]!==owner[i])edge(a+stride,a)
  }
  for(const i of rim){
    const z=zones[owner[i]]
    if(depth[i]>z.depth){z.depth=depth[i];z.cx=(i%w+.5)*W/w;z.cy=(Math.floor(i/w)+.5)*H/h}
    near(i,j=>{if(!depth[j]){depth[j]=depth[i]+1;rim.push(j)}})
  }
  let points=new Map([...adj.keys()].map(k=>[k,[k%stride,Math.floor(k/stride)]]))
  for(let pass=0;pass<3;pass++){
    const next=new Map(points)
    for(const [k,set] of adj){
      const [x,y]=points.get(k)
      if(set.size!==2||!x||!y||x===w||y===h)continue
      const [a,b]=[...set].map(v=>points.get(v))
      next.set(k,[(2*x+a[0]+b[0])/4,(2*y+a[1]+b[1])/4])
    }
    points=next
  }
  for(const [id,z] of zones.entries()){
    const E=z.edges
    z.id='halftone-region-'+(id+1);z.d='';z.radius=(z.depth-.5)*Math.min(W/w,H/h)
    while(E.size){
      const start=E.keys().next().value
      let k=start,last
      do{
        const [x,y]=points.get(k)
        z.d+=(k===start?'M ':'L ')+ +(x*W/w).toFixed(5)+' '+ +(y*H/h).toFixed(5)+' '
        const options=E.get(k)
        const turn=last==null?0:({1:stride,[-1]:-stride,[stride]:-1,[-stride]:1})[k-last]
        const [to]=options.splice(Math.max(0,options.indexOf(k+turn)),1)
        if(!options.length)E.delete(k)
        last=k;k=to
      }while(k!==start)
      z.d+='Z'
    }
    delete z.edges;delete z.depth
  }
  return zones
}
export function imageBox(w,h,iw,ih,o){
  const factor=(o.fill?Math.max:Math.min)(w/iw,h/ih)*o.zoom/100
  const width=iw*factor,height=ih*factor
  return {width,height,x:(w-width)/2+Math.abs(w-width)*o.panX/200,y:(h-height)/2+Math.abs(h-height)*o.panY/200}
}
