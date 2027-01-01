const hex=/^#[0-9a-f]{6}$/i
const png=/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/
export const colorValue=value=>typeof value==='string'&&hex.test(value)?value.toLowerCase():null
const inkValue=value=>typeof value==='string'&&value.length<=15_000_000&&png.test(value)?value:''
export function frontSurface(value){
 const color=colorValue(value?.color),ink=inkValue(value?.ink)
 return color||ink?{color,ink}:undefined
}
export function frameFill(value,count){
 if(!Array.isArray(value))return undefined
 const a=Array.from({length:count},(_,index)=>{
  const color=colorValue(value[index]?.color)
  return color?{color,ink:inkValue(value[index]?.ink)}:null
 })
 return a.some(Boolean)?a:undefined
}
export function slotDrawings(frames,source){
 const fill=frames.map((url,index)=>{
  const hit=source?.frames?.indexOf(url)??-1
  return source?.editableFill?.[source?.frames?.[index]===url?index:hit]??null
 })
 return {frames:frames.map((url,index)=>fill[index]?fill[index].ink:url),colors:fill.map(f=>f?.color??null)}
}
export async function mergeFills(frames,colors,width,height,load,canvasFactory){
 const canvas=canvasFactory(width,height),ctx=canvas.getContext('2d')
 if(!ctx)throw new Error('Drawing canvas unavailable')
 const out=[],edit=[]
 for(let i=0;i<frames.length;i++){
  const ink=frames[i]||'',color=colorValue(colors[i])
  if(!color){out.push(ink||canvasFactory(width,height).toDataURL('image/png'));edit.push(null);continue}
  ctx.clearRect(0,0,width,height)
  ctx.fillStyle=color;ctx.fillRect(0,0,width,height)
  if(ink)ctx.drawImage(await load(ink),0,0,width,height)
  out.push(canvas.toDataURL('image/png'));edit.push({color,ink})
 }
 return {frames:out,editableFill:edit.some(Boolean)?edit:undefined}
}
// Change RGB only inside the already-rendered opaque mask; no slit alpha is added.
export async function paintFront(canvas,surface,load,rect){
 if(!surface)return
 const image=surface.ink?await load(surface.ink):null
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 ctx.save()
 try{
  if(rect){
   ctx.beginPath();ctx.rect(rect.x,rect.y,rect.width,rect.height);ctx.clip()
  }
  ctx.globalCompositeOperation='source-atop'
  if(surface.color){ctx.fillStyle=surface.color;ctx.fillRect(0,0,canvas.width,canvas.height)}
  if(image)ctx.drawImage(image,0,0,canvas.width,canvas.height)
 }finally{ctx.restore()}
}
export function artPixels(rect,scale){
 return {x:rect.x*scale,y:rect.y*scale,width:rect.width*scale,height:rect.height*scale}
}
