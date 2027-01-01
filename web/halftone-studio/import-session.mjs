// Stable mapping across Create ⇄ Experience. No project data is shared externally.
export const safeRegionKey=id=>String(id).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,88)
export const sessionZoneId=id=>'photo-zone-'+safeRegionKey(id)
export const sessionFromSvg=svg=>svg?.match(/data-import-session="([A-Za-z0-9_-]+)"/)?.[1]||null
export function mergePhotoSession(fresh,previous,{allowLegacy=false}={}){
 const session=sessionFromSvg(fresh.svgContent)
 if(!session||!allowLegacy&&session!==sessionFromSvg(previous?.svgContent))return fresh
 const sources={...(previous.frameSources||{}),...(fresh.frameSources||{})},settings={}
 for(const [id,z] of Object.entries(fresh.settings)){
  const old=previous.settings?.[id],source=old?.sourceId?sources[old.sourceId]:null
  if(!old){settings[id]=z;continue}
  let indices=old.selectedFrameIndices
  if(source?.frames?.length){
   const valid=(indices||[]).filter(x=>Number.isInteger(x)&&x>=0&&x<source.frames.length),available=valid.length?valid:source.frames.map((_,i)=>i)
   indices=Array.from({length:z.frameCount},(_,i)=>available[Math.round(i*(available.length-1)/Math.max(1,z.frameCount-1))])
  }
  settings[id]={...old,...z,zoneName:old.zoneName||z.zoneName,sourceId:source?old.sourceId:null,selectedFrameIndices:source?indices:undefined,frameTransform:old.frameTransform,phase:old.phase??z.phase,lockToCommonAnchor:old.lockToCommonAnchor??z.lockToCommonAnchor}
 }
 const byId=new Map((fresh.viewerPaths||[]).map(p=>[p.id,p]))
 for(const p of previous.viewerPaths||[])if(!byId.has(p.id)&&!p.id.startsWith('photo-walk-'))byId.set(p.id,p)
 return {...fresh,projectName:previous.projectName||fresh.projectName,settings,frameSources:sources,viewerPaths:[...byId.values()],gridPose3D:previous.gridPose3D??fresh.gridPose3D,savedGridPoses:previous.savedGridPoses??fresh.savedGridPoses,walkaroundStudio:previous.walkaroundStudio??fresh.walkaroundStudio,printSpec:{...fresh.printSpec,frontSurface:previous.printSpec?.frontSurface??fresh.printSpec.frontSurface}}
}
