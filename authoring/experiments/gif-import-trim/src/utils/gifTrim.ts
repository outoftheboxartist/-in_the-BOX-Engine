export const DEFAULT_GIF_FRAME_COUNT=12;
export const MAX_GIF_FRAME_COUNT=24;

/** Inclusive source bounds. Keep both trim endpoints when there are at least two output poses. */
export function sampleGifClip(delays:readonly number[], start:number, end:number, count:number) {
  if(!delays.length)return {indices:[],delaysMs:[],durationMs:0};
  const first=Math.max(0,Math.min(delays.length-1,Math.round(start)));
  const last=Math.max(first,Math.min(delays.length-1,Math.round(end)));
  const n=Math.max(1,Math.min(MAX_GIF_FRAME_COUNT,last-first+1,Math.round(count)));
  const timeline=[0];
  for(let j=first;j<=last;j++)timeline.push(timeline.at(-1)!+(delays[j]>0?delays[j]:100));
  const indices=[first];
  for(let i=1;i<n-1;i++){
    const lo=indices[i-1]-first+1,hi=last-first-(n-1-i);
    const goal=timeline[last-first]*i/(n-1);
    let best=lo;
    for(let j=lo+1;j<=hi;j++)if(Math.abs(timeline[j]-goal)<Math.abs(timeline[best]-goal))best=j;
    indices.push(first+best);
  }
  if(n>1)indices.push(last);
  const durationMs=timeline.at(-1)!;
  return {indices,durationMs,delaysMs:indices.map((idx,i)=>(i+1<n?timeline[indices[i+1]-first]:durationMs)-timeline[idx-first])};
}
