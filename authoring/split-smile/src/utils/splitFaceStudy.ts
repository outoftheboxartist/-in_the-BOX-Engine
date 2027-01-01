import type {ProjectData} from "../types";
import {maskArtwork} from "./paintedMask";
import {makePhaseStudy} from "./phaseStudies";

/** Face ink is an already positioned, transparent full-artboard image. */
export async function makeSplitFaceStudy(ink:string,signature?:string):Promise<ProjectData>{
  if(!/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(ink))throw Error("Use a transparent PNG or WebP for split-layer ink.");
  const base=makePhaseStudy("signal-pixels");
  const art=maskArtwork(base.svgContent);
  if(!art||!base.printSpec)throw Error("Signal Pixels is missing its printed mask.");
  const {widthMm:w,heightMm:h}=base.printSpec;
  const c=document.createElement("canvas");c.width=Math.round(w*6);c.height=Math.round(h*6);
  const f=c.getContext("2d")!;
  const load=async(url:string)=>{const i=new Image();i.src=url;await i.decode();return i;};
  const [under,paint]=await Promise.all([load(art),load(ink)]);
  f.drawImage(under,0,0,c.width,c.height);f.drawImage(paint,0,0,c.width,c.height);
  if(signature)f.drawImage(await load(signature),0,0,c.width,c.height);
  const top=c.toDataURL("image/png");
  const update=(svg:string)=>{
    const d=new DOMParser().parseFromString(svg,"image/svg+xml"),root=d.documentElement;
    const front=root.querySelector('image[data-inthebox-mask-art="true"]');
    if(!front)throw Error("Missing original top artwork.");
    front.setAttribute("href",top);
    const rear=d.createElementNS("http://www.w3.org/2000/svg","image");
    rear.setAttribute("data-inthebox-rear-ink","true");rear.setAttribute("href",ink);
    rear.setAttribute("width",String(w));rear.setAttribute("height",String(h));
    rear.setAttribute("display","none");root.insertBefore(rear,front.nextSibling);
    return new XMLSerializer().serializeToString(d);
  };
  // Keep both optical slots and all 102 boundaries, but the smile is the only
  // bright rear subject in this variation. The original demo keeps its other reveals.
  const src=base.frameSources!["black-white"];
  const frameSources={...base.frameSources,[src.id]:{...src,name:"Black backing · two slots",frames:[src.frames[0],src.frames[0]]}};
  return {...base,frameSources,projectName:"Split Smile",fileName:"split-smile.svg",
    svgContent:update(base.svgContent),originalSvgContent:update(base.originalSvgContent)};
}
