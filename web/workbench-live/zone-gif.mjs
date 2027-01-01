// A source clip is artwork; importing it cannot resize already-designed slits.
export function zonePoseCount(zone,halftoneSlots=0){
 return Math.max(1,Math.min(32,Math.round(Number(halftoneSlots||(!zone?.isStatic&&zone?.frameCount)||1))))
}
export function trimForZone(delays,start,end,count){
 const n=delays.length
 if(!n)return {indices:[],delaysMs:[],durationMs:0,poseIndices:[]}
 start=Math.max(0,Math.min(n-1,start));end=Math.max(start,Math.min(n-1,end))
 const times=[0]
 for(let i=start;i<=end;i++)times.push(times.at(-1)+Math.max(1,Number(delays[i])||100))
 const durationMs=times.at(-1),indices=[],poseIndices=[]
 for(let i=0;i<count;i++){
  const time=count===1?0:(i/(count-1))*(durationMs-1)
  let j=0;while(j<times.length-2&&times[j+1]<=time)j++
  const k=start+j
  if(indices.at(-1)!==k)indices.push(k)
  poseIndices.push(indices.length-1)
 }
 const delaysMs=indices.map((k,i)=>times[(indices[i+1]??end+1)-start]-times[k-start])
 return {indices,delaysMs,durationMs,poseIndices}
}
export function applyZoneGif(zone,src,count){
 const n=zonePoseCount(zone,count)
 const indices=src.zonePoseIndices?.length===n?src.zonePoseIndices:Array.from({length:n},(_,i)=>Math.min(src.frames.length-1,Math.floor(i*src.frames.length/n)))
 return {...zone,sourceId:src.id,selectedFrameIndices:indices,frameCount:n,isStatic:n===1}
}
