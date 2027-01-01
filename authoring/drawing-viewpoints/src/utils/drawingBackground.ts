// Removes only the tapped, connected color region. Enclosed details of the
// same color are kept, and all pixels outside the region are unchanged.
export function clearConnectedColor(data: Uint8ClampedArray, w:number, h:number, x:number, y:number, tolerance:number) {
  if (x<0||y<0||x>=w||y>=h) return 0;
  const first=Math.floor(y)*w+Math.floor(x), i=first*4;
  if (!data[i+3]) return 0;
  const [r,g,b]=data.subarray(i,i+3);
  const limit=255*Math.max(0,Math.min(100,tolerance))/100;
  const stack=new Int32Array(w*h);
  let top=0, removed=0;
  const push=(pixel:number)=>{
    const j=pixel*4;
    if (!data[j+3]||Math.max(Math.abs(data[j]-r),Math.abs(data[j+1]-g),Math.abs(data[j+2]-b))>limit) return;
    data.fill(0,j,j+4);
    stack[top++]=pixel;
    removed++;
  };
  push(first);
  while(top){
    const p=stack[--top], col=p%w;
    if(col)push(p-1);
    if(col+1<w)push(p+1);
    if(p>=w)push(p-w);
    if(p+w<w*h)push(p+w);
  }
  return removed;
}
