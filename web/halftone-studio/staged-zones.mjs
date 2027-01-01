import {fitFrames} from './math.mjs?v=95'
import {resolveNested} from './nested-regions.mjs?v=101'
import {zoneOverlap} from './directional.mjs?v=95'
export function stageZones(existing,selected,{nested=false}={}){
 const valid=z=>Number.isInteger(z.frames)&&z.frames>=2&&z.frames<=12&&z.pitch>0&&z.opening>0&&fitFrames(z.pitch,z.opening,.05)>=z.frames
 for(const z of selected){if(!valid(z))throw Error('Opening is too wide for the selected frame count.')}
 const next=nested?resolveNested(existing,selected):new Map([...existing,...selected.map(z=>[z.id,{...z}])])
 if(next.size>64)throw Error('This sheet supports up to 64 regions. Remove a zone first.')
 if(nested)return next
 const pending=selected.map(z=>next.get(z.id))
 for(const z of pending)for(const other of next.values()){
  if(z.id===other.id)continue
  // Components of one quantized partition share exact boundaries.
  if(z.partition!=null&&other.partition===z.partition)continue
  if(zoneOverlap(z.d,other.d))throw Error('This region overlaps an added zone. Choose a smaller area or remove the older zone.')
 }
 return next
}
export function asPhotoRegions(staged){return [...staged.values()].map(({id,d,angle,pitch,frames,opening,traceConfig,traceSeed,anchor,color})=>({key:id,d,angle,pitch,frames,opening,traceConfig,traceSeed,anchor,color}))}
