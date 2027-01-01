export const AUTO_APERTURE_RATIO=.88;
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export const boundedCount=(value:number)=>clamp(Math.round(value),1,32);
export const normalizedPitch=(value:number)=>clamp(value,.2,200);
const mm=(n:number)=>Math.round(n*1000)/1000;

export function fitLiveZone(pitchIn:number,countIn:number,widthIn:number,mode:"auto"|"manual",manualKeep:"width"|"count"="width"){
  let pitch=normalizedPitch(pitchIn);
  let count=boundedCount(countIn);
  let width=clamp(widthIn,.08,pitch*.92);
  if(mode==="auto"){
    count=Math.min(count,Math.max(1,Math.floor(pitch*AUTO_APERTURE_RATIO/.08+1e-9)));
    width=Math.max(.08,mm(pitch/count*AUTO_APERTURE_RATIO));
  }else if(manualKeep==="width"){
    count=Math.min(count,Math.floor(pitch/width+1e-9));
  }else{
    pitch=normalizedPitch(Math.max(pitch,Math.ceil(width*count*1000-1e-9)/1000));
    if(width*count>pitch+1e-9)width=pitch/count;
  }
  return {slitPitchMm:pitch,frameCount:count,windowWidth:width};
}

export function trimSourceRange(start:number,end:number,length:number):[number,number] {
  if(length<=0)return [0,0];
  const lo=clamp(Math.round(start),0,length-1);
  return [lo,clamp(Math.round(end),lo,length-1)];
}

export function sourceFrameRange(start:number,end:number,count:number,length:number) {
  if(length<1)return [];
  const [lo,hi]=trimSourceRange(start,end,length);
  return evenlySample(Array.from({length:hi-lo+1},(_,i)=>lo+i),count);
}

export function evenlySample(order:number[],count:number) {
  if(!order.length||count<1)return [];
  return Array.from({length:count},(_,i)=>order[count===1?0:Math.round(i*(order.length-1)/(count-1))]);
}

// Returns inclusive start and exclusive end time for each frame, in milliseconds.
export function sourceBoundaries(delays:number[]|undefined,length:number):number[]|undefined {
  if(!delays||length<1||delays.length<length||delays.slice(0,length).some(d=>!Number.isFinite(d)||d<=0))return;
  const times=[0];
  for(let i=0;i<length;i++)times.push(times[i]+delays[i]);
  return times;
}

export function nearestSourceBoundary(times:number[],targetMs:number){
  return times.reduce((best,v,i)=>Math.abs(v-targetMs)<Math.abs(times[best]-targetMs)?i:best,0);
}
