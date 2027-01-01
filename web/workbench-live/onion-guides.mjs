// View preferences only: these layers never enter the artwork canvas.
export const onionDefault=Object.freeze({enabled:true,layers:1,opacity:30})
export const onionKey='inthebox_onion_guides_v1'
const limit=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,Math.round(v))):fallback
export function onionSettings(value){
 return {
  enabled:value?.enabled!==false,
  layers:limit(value?.layers,1,4,1),
  opacity:limit(value?.opacity,0,100,30)
 }
}
export function onionLayers(frames,active,settings){
 const prefs=onionSettings(settings)
 if(!prefs.enabled||!prefs.opacity)return []
 return frames.map((url,index)=>({url,index,distance:Math.abs(index-active)}))
  .filter(({url,index})=>url&&index!==active)
  .sort((a,b)=>a.distance-b.distance||a.index-b.index)
  .slice(0,prefs.layers)
  .map((layer,rank)=>({...layer,opacity:prefs.opacity/100/(1+rank*.58)}))
  .reverse()
}
