import { instrumentSVG } from "../svgParser";
import { parseSvgViewBox, type Point2D } from "./interlaceEngine";
const NS="http://www.w3.org/2000/svg";
const shapes=new Set(["path","rect","circle","ellipse","polygon"]);
const attrs=new Set("d points x y rx ry cx cy r width height transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linejoin opacity".split(" "));
const inherited=["fill","fill-opacity","fill-rule","stroke","stroke-width","stroke-opacity","opacity","transform"];

export type EditorBounds={x:number;y:number;width:number;height:number};
export function artworkFit(from:EditorBounds,to:EditorBounds){
  const s=Math.min(to.width/from.width,to.height/from.height);
  const x=to.x+(to.width-from.width*s)/2-from.x*s;
  const y=to.y+(to.height-from.height*s)/2-from.y*s;
  return {s,x,y};
}
export function transformArtworkPoint(p:Point2D,f:ReturnType<typeof artworkFit>):Point2D{
  return {x:p.x*f.s+f.x,y:p.y*f.s+f.y};
}
export function viewBoxBounds(svg:string):EditorBounds{
  const v=parseSvgViewBox(svg);return {x:v.minX,y:v.minY,width:v.vbWidth,height:v.vbHeight};
}
function fittedTransform(f:ReturnType<typeof artworkFit>){
  return `matrix(${f.s} 0 0 ${f.s} ${f.x} ${f.y})`;
}
export function appendCurveArtwork(existing:string,source:string,label:string,destination?:EditorBounds){
  const parser=new DOMParser();
  const input=parser.parseFromString(source,"image/svg+xml");
  if(input.querySelector("parsererror")||input.documentElement.localName!=="svg")throw Error("That file is not a valid SVG.");
  const normalized=instrumentSVG(source).instrumentedSvgContent;
  const from=viewBoxBounds(normalized);
  if(!Number.isFinite(from.width+from.height)||from.width<=0||from.height<=0)throw Error("The import has no usable canvas size.");
  const to=existing?viewBoxBounds(existing):destination??from;
  const empty=`<svg xmlns="${NS}" viewBox="${to.x} ${to.y} ${to.width} ${to.height}"></svg>`;
  const out=parser.parseFromString(existing||empty,"image/svg+xml");
  const idStart=`art-${crypto.randomUUID()}-`;
  const group=out.createElementNS(NS,"g");
  group.setAttribute("data-editor-added","true");
  group.setAttribute("transform",fittedTransform(artworkFit(from,to)));
  let count=0;
  const addedIds:string[]=[];
  function attr(source:Element,element:Element,n:string){
    const value=source.getAttribute(n);
    if(value==null||/url\s*\(|javascript:|data:/i.test(value))return;
    element.setAttribute(n,value);
  }
  const add=(node:Element,parent:Element)=>{
    if(node.localName==="g"){
      const e=out.createElementNS(NS,"g");for(const n of inherited)attr(node,e,n);
      for(const child of Array.from(node.children))add(child,e);
      if(e.childNodes.length)parent.append(e);
      return;
    }
    if(!shapes.has(node.localName))return;
    if (++count>256)throw Error("Import up to 256 curves at a time.");
    const e=out.createElementNS(NS,node.localName);
    for(const {name} of Array.from(node.attributes))if(attrs.has(name))attr(node,e,name);
    const id=idStart+count;
    e.setAttribute("data-zone-id",id);e.setAttribute("id",id); e.setAttribute("data-editor-label",label+(count===1?"":` ${count}`));
    addedIds.push(id);parent.append(e);
  };
  const inner=out.createElementNS(NS,"g");
  for(const n of inherited)attr(input.documentElement,inner,n);
  for(const child of Array.from(input.documentElement.children))add(child,inner);
  if(!addedIds.length)throw Error("No editable curves found. Try Image or GIF reference for a flat image.");
  group.append(inner);out.documentElement.append(group);
  const raw=new XMLSerializer().serializeToString(out);
  return {raw,addedIds,...instrumentSVG(raw),bounds:to};
}
export function fitTracedPath(path:SVGPathElement,width:number,height:number,svg:string){
  if(![width,height].every(n=>Number.isFinite(n)&&n>0))return;
  const b=viewBoxBounds(svg);
  path.setAttribute("transform",fittedTransform(artworkFit({x:0,y:0,width,height},b)));
}
