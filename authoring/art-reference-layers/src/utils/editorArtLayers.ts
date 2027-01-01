import { loadReference, placeReference, type ReferencePart } from "../components/ReferenceStudio";

const ns = "http://www.w3.org/2000/svg";
const targets = {top:"data-inthebox-mask-art",bottom:"data-editor-rear-art"} as const;
export type ArtSide = keyof typeof targets;
export type EditorArtLayer = {id:string; name:string; side:ArtSide; photo:string; x:number; y:number; scale:number; rotation:number; hidden:boolean; baked?:boolean};
const validPhoto = (photo:string) => /^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(photo);

export function readEditorArt(svg:string):EditorArtLayer[]{
  if(!svg || !/data-editor-art-layer|data-inthebox-mask-art|data-editor-rear-art/.test(svg))return [];
  const root=new DOMParser().parseFromString(svg,"image/svg+xml").documentElement;
  const result:EditorArtLayer[]=[];
  for(const el of root.querySelectorAll("image[data-editor-art-layer]")){
    const id=el.getAttribute("data-editor-art-layer"), side=el.getAttribute("data-side"), photo=el.getAttribute("href")||"";
    if(!id||(side!=="top"&&side!=="bottom")||!validPhoto(photo))continue;
    const num=(k:string,f:number)=>{const v=el.getAttribute(k); return v!==null&&Number.isFinite(Number(v))?Number(v):f;};
    result.push({id,side,photo,name:el.getAttribute("data-name")||"Placed image",x:num("data-x",0),y:num("data-y",0),
      scale:num("data-scale",1),rotation:num("data-rotation",0),hidden:el.hasAttribute("data-hidden"),baked:el.hasAttribute("data-baked")});
  }
  for(const side of ["top","bottom"] as const){
    const el=root.querySelector(`image[${targets[side]}="true"]:not([data-editor-art-composite])`);
    const photo=el?.getAttribute("href")||"";
    if(validPhoto(photo))result.unshift({id:"legacy-"+side,side,photo,name:side==="top"?"Existing front artwork":"Existing rear artwork",x:0,y:0,scale:1,rotation:0,hidden:false,baked:true});
  }
  return result;
}

export function artLayerPart(layer:EditorArtLayer):ReferencePart{
  return {name:layer.name,points:[],angle:0,photo:layer.photo,side:layer.side,wholeRear:layer.side==="bottom",
    scale:layer.scale,x:layer.x,y:layer.y,rotation:layer.rotation,frames:6,pitch:6,width:.85};
}

export async function writeEditorArt(root:Element, layers:EditorArtLayer[], sides:ArtSide[]){
  const [x,y,w,h]=(root.getAttribute("viewBox")||"0 0 400 400").split(/[\s,]+/).map(Number);
  if(!Number.isFinite(w/h)||w<=0||h<=0)throw new Error("The artwork canvas is missing a usable size.");
  const doc=root.ownerDocument;
  const image=(attrs:Record<string,string|number>)=>{
    const node=doc.createElementNS(ns,"image");
    for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
    return node;
  };
  for(const side of new Set(sides)){
    const group=layers.filter(l=>l.side===side);
    root.querySelectorAll(`image[${targets[side]}],image[data-editor-art-layer][data-side="${side}"]`).forEach(el=>el.remove());
    for(const l of group){
      root.append(image({"data-editor-art-layer":l.id,"data-side":l.side,"data-name":l.name,"data-x":l.x,"data-y":l.y,
        "data-scale":l.scale,"data-rotation":l.rotation,...(l.hidden?{"data-hidden":"true"}:{}),...(l.baked?{"data-baked":"true"}:{}),
        href:l.photo,display:"none","pointer-events":"none"}));
    }
    if(!group.some(l=>!l.hidden))continue;
    const c=document.createElement("canvas"), factor=1600/Math.max(w,h);
    c.width=Math.max(1,Math.round(w*factor)); c.height=Math.max(1,Math.round(h*factor));
    const ctx=c.getContext("2d")!;
    for(const l of group.filter(l=>!l.hidden)){
      const im=await loadReference(l.photo);
      if(l.baked){
        ctx.save();ctx.translate(c.width*(.5+l.x/100),c.height*(.5+l.y/100));ctx.rotate(l.rotation*Math.PI/180);
        ctx.drawImage(im,-c.width*l.scale/2,-c.height*l.scale/2,c.width*l.scale,c.height*l.scale);ctx.restore();
      }else placeReference(ctx,im,c.width,c.height,artLayerPart(l));
    }
    const el=image({[targets[side]]:"true","data-editor-art-composite":"true",x,y,width:w,height:h,href:c.toDataURL("image/webp",.94),"pointer-events":"none"});
    // The rear canvas is drawn beneath front paint in the 2D editor.
    const front=root.querySelector("image[data-inthebox-mask-art]");
    if(side==="top"&&root.firstElementChild?.hasAttribute(targets.bottom))root.firstElementChild.after(el);
    else if(side==="bottom"&&front?.parentElement===root)root.insertBefore(el,front);
    else root.prepend(el);
  }
}
