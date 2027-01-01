// Canvas defaults to 96 DPI. Set physical pixel density (pHYs) without resampling.
function crc32(input:Uint8Array) {
  let c=0xffffffff;
  for(const byte of input){c^=byte;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}
  return (c^0xffffffff)>>>0;
}
export function withPngDensity(input:Uint8Array,pxPerMm:number) {
  if(input.length<33||!Number.isFinite(pxPerMm)||pxPerMm<=0||[137,80,78,71,13,10,26,10].some((n,i)=>input[i]!==n))throw Error("PNG density needs a valid PNG.");
  const chunk=new Uint8Array(21), dst=new DataView(chunk.buffer);
  dst.setUint32(0,9);chunk.set([112,72,89,115],4);
  dst.setUint32(8,Math.round(pxPerMm*1000));dst.setUint32(12,Math.round(pxPerMm*1000));chunk[16]=1;
  dst.setUint32(17,crc32(chunk.subarray(4,17)));
  const view=new DataView(input.buffer,input.byteOffset,input.byteLength);
  const pieces:Uint8Array[]=[input.subarray(0,8)];
  let pos=8,inserted=false;
  while(pos+12<=input.length){
    const n=view.getUint32(pos),end=pos+12+n;
    if(end>input.length) throw Error("PNG data is incomplete.");
    const tag=String.fromCharCode(...input.subarray(pos+4,pos+8));
    if(pos===8&&tag!=="IHDR")throw Error("PNG has no image header.");
    if(tag!=="pHYs")pieces.push(input.subarray(pos,end));
    if(tag==="IHDR"){pieces.push(chunk);inserted=true;}
    pos=end;
    if(tag==="IEND")break;
  }
  if(!inserted)throw Error("Could not write physical size into the PNG.");
  const out=new Uint8Array(pieces.reduce((n,p)=>n+p.length,0));
  let i=0;for(const p of pieces){out.set(p,i);i+=p.length;}return out;
}
