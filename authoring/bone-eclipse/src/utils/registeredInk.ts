type Rect={x:number;y:number;width:number;height:number};
type Eye={x:number;y:number};
export function rearInkProjection(rect:Rect,gap:number,depth:number,eye:Eye={x:0,y:0}):Rect{
  const g=Math.max(0,Math.min(depth-1,gap)),s=depth>0?depth/(depth-g):1;
  const ox=rect.x+rect.width/2+eye.x,oy=rect.y+rect.height/2+eye.y;
  return {x:ox+(rect.x-ox)*s,y:oy+(rect.y-oy)*s,width:rect.width*s,height:rect.height*s};
}
export function registeredInkSource(svg:string|null,attr="data-inthebox-rear-ink"):string|null{
  if(!svg?.includes(attr))return null;
  const d=new DOMParser().parseFromString(svg,"image/svg+xml");
  const u=d.querySelector(`image[${attr}="true"]`)?.getAttribute("href");
  return u&&/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(u)?u:null;
}

// Only pigment behind the actual open parts of the front mask is sent to the rear.
// The mask is supplied without its painted face so paint can never alter the openings.
export async function bakeRegisteredInk(ink:string,mask:HTMLCanvasElement,rect:Rect,pxPerMm:number,gap:number,depth:number,eyes:Eye[]=[{x:0,y:0}]){
  const front=document.createElement("canvas"),rear=document.createElement("canvas");
  front.width=rear.width=mask.width;front.height=rear.height=mask.height;
  const f=front.getContext("2d")!,r=rear.getContext("2d")!,im=new Image();
  im.src=ink;await im.decode();
  f.drawImage(im,rect.x*pxPerMm,rect.y*pxPerMm,rect.width*pxPerMm,rect.height*pxPerMm);
  f.globalCompositeOperation="destination-out";f.drawImage(mask,0,0);
  for(const eye of eyes){
    const b=rearInkProjection(rect,gap,depth,eye);
    r.drawImage(front,rect.x*pxPerMm,rect.y*pxPerMm,rect.width*pxPerMm,rect.height*pxPerMm,
       b.x*pxPerMm,b.y*pxPerMm,b.width*pxPerMm,b.height*pxPerMm);
  }
  return rear;
}
