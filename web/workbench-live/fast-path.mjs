// Geometry is immutable and depends on SVG and its affine print placement only.
export function retainGeometry(build, maxEntries=2) {
 const slots=[]
 return (svg,layout)=>{
  if(!svg)return build(svg,layout)
  const {scaleSvgToMm:scale,offsetXMm:x,offsetYMm:y}=layout
  const i=slots.findIndex(e=>e.svg===svg&&e.scale===scale&&e.x===x&&e.y===y)
  if(i>=0){
   const [hit]=slots.splice(i,1);slots.push(hit)
   return hit.value
  }
  const value=build(svg,layout)
  slots.push({svg,scale,x,y,value})
  if(slots.length>maxEntries)slots.shift()
  return value
 }
}
// Touch events can arrive faster than the display paints. Keep only the latest pose.
export function paintOncePerFrame(paint,request=globalThis.requestAnimationFrame,cancel=globalThis.cancelAnimationFrame) {
 let ticket=null
 const queue=()=>{if(ticket===null)ticket=request(()=>{ticket=null;paint()})}
 queue.clear=()=>{if(ticket!==null){cancel(ticket);ticket=null}}
 return queue
}
