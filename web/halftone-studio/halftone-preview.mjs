export function rasterTone(pixels,w,h,{width,height}){
 return (x,y)=>{const col=Math.max(0,Math.min(w-1,Math.floor(x/width*w))),row=Math.max(0,Math.min(h-1,Math.floor(y/height*h))),i=(col+row*w)*4;return (.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255}
}
export function latestOnly(){
 let revision=0
 return {begin:()=>++revision,current:id=>id===revision,cancel:()=>++revision}
}
