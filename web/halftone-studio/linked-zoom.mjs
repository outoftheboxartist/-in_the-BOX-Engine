// Shared world-space camera, independent of each canvas's CSS display size.
export const ZOOM_MIN=1,ZOOM_MAX=16
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function constrain(view,w,h){
 const zoom=clamp(view.zoom,ZOOM_MIN,ZOOM_MAX)
 if(zoom===1)return {zoom,panX:0,panY:0};return {zoom,panX:clamp(view.panX,-w*(zoom-1)/2,w*(zoom-1)/2),panY:clamp(view.panY,-h*(zoom-1)/2,h*(zoom-1)/2)}
}
export function toWorld(view,p,w,h){
 return {x:(p.x-w/2-view.panX)/view.zoom+w/2,y:(p.y-h/2-view.panY)/view.zoom+h/2}
}
export function anchoredZoom(view,from,to,ratio,w,h){
 const world=toWorld(view,from,w,h),zoom=clamp(view.zoom*ratio,ZOOM_MIN,ZOOM_MAX)
 return constrain({zoom,panX:to.x-w/2-(world.x-w/2)*zoom,panY:to.y-h/2-(world.y-h/2)*zoom},w,h)
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
