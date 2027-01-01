import React,{useRef,useState} from "react";
import { ImagePlus, Move, X } from "lucide-react";
import { isGifFile } from "../utils/gifSampler";
import { GifTrimDialog } from "./GifTrimDialog";
export type TracePoint=[number,number];
export type ReferencePart={name:string;points:TracePoint[];angle:number;photo:string;side:"guide"|"top"|"bottom";scale:number;x:number;y:number;rotation:number;frames:number;pitch:number;width:number; animation?:{frames:string[];delaysMs:number[];sourceFrameCount:number;fileName:string}; fileName?:string; wholeRear?:boolean; bothPlanes?:boolean};
const KEY="inthebox-reference-shelf-v1";
const blank:ReferencePart={name:"Freeform zone",points:[],angle:0,photo:"",side:"guide",x:0,y:0,scale:1,rotation:0,frames:6,pitch:6,width:.85};
const buttonBase="inline-flex min-h-10 items-center gap-2 rounded-md border bg-[#0b0b0b] px-3 py-1.5 text-sm focus-visible:ring-2 disabled:opacity-40";
const btn=`${buttonBase} border-[#00f0ff]/30 text-[#00f0ff] hover:border-[#00f0ff] focus-visible:ring-[#00f0ff] aria-pressed:border-[#00f0ff] aria-pressed:bg-[#00f0ff]/15`;
const guideBtn=`${buttonBase} border-[#a78bfa]/35 text-[#c4b5fd] hover:border-[#a78bfa] focus-visible:ring-[#a78bfa] aria-pressed:border-[#a78bfa] aria-pressed:bg-[#a78bfa]/15`;
const slitBtn=`${buttonBase} border-[#ffc300]/35 text-[#ffc300] hover:border-[#ffc300] focus-visible:ring-[#ffc300] aria-pressed:border-[#ffc300] aria-pressed:bg-[#ffc300]/15`;
const outlineBtn=`${buttonBase} border-[#ff007f]/40 text-[#ff76ba] hover:border-[#ff007f] focus-visible:ring-[#ff007f] aria-pressed:border-[#ff007f] aria-pressed:bg-[#ff007f]/15`;
const numeric="min-h-9 w-20 rounded-md border border-[#303030] bg-black px-2 py-1";
function readShelf():ReferencePart[]{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
export function sampleReferenceAnimation(frames:string[],timings:number[]=[],limit=24){
  const total=frames.length,count=Math.min(total,Math.max(1,Math.floor(limit)));
  const indices=Array.from({length:count},(_,i)=>Math.round(i*(total-1)/Math.max(1,count-1)));
  return {frames:indices.map(i=>frames[i]),delaysMs:indices.map((i,k)=>{
    let delay=0;
    for(let j=i;j<(indices[k+1]??total);j++) delay+=timings[j]||100;
    return delay;
  }),sourceFrameCount:total};
}
export async function loadReference(url:string){const im=new Image();im.src=url;await im.decode();return im}
export function placeReference(ctx:CanvasRenderingContext2D,im:HTMLImageElement,w:number,h:number,p:ReferencePart){
  const k=Math.min(w/im.width,h/im.height)*p.scale;
  ctx.save();ctx.translate(w*(.5+p.x/100),h*(.5+p.y/100));ctx.rotate(p.rotation*Math.PI/180);ctx.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);ctx.restore();
}
export function ReferenceStudio({aspect,selected,onAngle,onClose,onApply,initial}:{initial?:ReferencePart;aspect:number;selected?:string;onAngle:(angle:number)=>void;onClose:()=>void;onApply:(p:ReferencePart)=>Promise<void>}){
  const [p,setP]=useState(initial??blank),[shelf,setShelf]=useState(readShelf),[error,setError]=useState(""),[drawing,setDrawing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [gifFile,setGifFile]=useState<File|null>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const [reading,setReading]=useState(false),[pose,setPose]=useState(0),[placing,setPlacing]=useState(!!initial);
  const [replaceSelected,setReplaceSelected]=useState(false);
  const offsetStart=useRef<{pointerId:number;point:TracePoint;x:number;y:number}|null>(null);
  const previous=useRef<TracePoint[][]>([]);
  const live=useRef<TracePoint[]|null>(null);
  const [tapMode,setTapMode]=useState(false);
  const [lineMode,setLineMode]=useState(false),[line,setLine]=useState<TracePoint[]|null>(null);
  const lineStart=useRef<TracePoint|null>(null);
  const patch=(v:Partial<ReferencePart>)=>setP(old=>({...old,...v}));
  const track=(e:React.PointerEvent<SVGSVGElement>):TracePoint=>{
    const r=e.currentTarget.getBoundingClientRect();
    const clamp=(v:number)=>Math.max(0,Math.min(1,v));
    return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];
  };
  const number=(label:string,key:"angle"|"x"|"y"|"rotation"|"scale"|"frames"|"pitch"|"width",min:number,max:number,step=1)=><label className="flex items-center gap-1.5" key={key}>{label}<input className={numeric} type="number" value={p[key]} min={min} max={max} step={step} onChange={e=>patch({[key]:Number(e.target.value)})}/></label>;
  async function importFile(f:File){
    if(isGifFile(f)){setError("");setGifFile(f);if(fileInput.current)fileInput.current.value="";return;}
    setReading(true);setError("");setPose(0);
    const url=URL.createObjectURL(f);
    try {
        const im=await loadReference(url),c=document.createElement("canvas"),k=Math.min(1,1200/Math.max(im.width,im.height));
        c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));
        c.getContext("2d")!.drawImage(im,0,0,c.width,c.height);
        patch({name:p.photo?p.name:f.name.replace(/\.[^.]+$/,""),fileName:f.name,photo:c.toDataURL("image/webp",.9),animation:undefined});
      setPlacing(true);setLineMode(false);setTapMode(false);
    } catch(e) {setError(e instanceof Error?e.message:"Couldn’t open that image or GIF.");}
    finally{URL.revokeObjectURL(url);setReading(false);if(fileInput.current)fileInput.current.value="";}
  }
  const rearReplace=p.side==="bottom"&&!p.wholeRear&&p.points.length<3;
  const saveParts=(next:ReferencePart[])=>{try{localStorage.setItem(KEY,JSON.stringify(next));setShelf(next);setError("")}catch{setError("This browser’s shelf is full. Remove a saved part or apply the reference and save the project.")}};
  return <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-2" role="presentation">
    {gifFile&&<GifTrimDialog file={gifFile} onCancel={()=>setGifFile(null)} onImport={source=>{
      patch({name:p.photo?p.name:source.name,fileName:gifFile.name,photo:source.frames[0],
        animation:{frames:source.frames,delaysMs:source.frameDelaysMs??[],sourceFrameCount:source.frames.length,fileName:gifFile.name}});
      setGifFile(null);setPose(0);setPlacing(true);setLineMode(false);setTapMode(false);
    }}/>}
    <section role="dialog" aria-modal="true" aria-label="Image or GIF Reference" className="flex max-h-[95dvh] w-full max-w-4xl flex-col gap-3 overflow-auto rounded-xl border border-[#303030] bg-[#0c0c0c] p-3 font-mono text-sm text-neutral-100 sm:p-4">
      <header className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold text-[#00f0ff]">{initial?"Edit artwork layer":"Image or GIF Reference"}</h2><button className={btn} onClick={onClose}><X size={15}/> Close</button></header>
      <p className="text-neutral-300">Use an image as a tracing guide or place it on the artwork. Trace an outline to make a new zone without changing your existing zones.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} disabled={reading||saving} onClick={()=>fileInput.current?.click()}><ImagePlus size={17}/>{reading?"Opening image…":p.photo?"Change image or GIF":"Choose image or GIF"}</button>
        <input ref={fileInput} className="hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{const f=e.currentTarget.files?.[0];if(f){setReplaceSelected(false);void importFile(f);}}}/>
        {p.photo&&<span className="max-w-56 truncate text-xs text-[#00f0ff]" title={p.fileName}>{p.fileName||"Loaded image"}</span>}
      </div>
      {p.photo&&<fieldset className="flex flex-wrap items-center gap-2"><legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#00f0ff]">Place on</legend>
        {([["guide","Guide only",false],["top","Front mask",false],["bottom","Rear canvas",true],["bottom","Rear zone",false]] as const).map(([side,label,wholeRear])=><button key={label} className={side==="guide"?guideBtn:btn} aria-pressed={p.side===side&&Boolean(p.wholeRear)===wholeRear} disabled={!!initial&&(side==="guide"||side==="bottom"&&!wholeRear)} onClick={()=>patch({side,wholeRear,bothPlanes:false})}>{label}</button>)}
        <button className={btn} aria-pressed={placing} onClick={()=>{setPlacing(v=>!v);setLineMode(false);setTapMode(false);}}><Move size={15}/> Move image</button>
        {p.animation&&<label className="flex items-center gap-1 text-xs">GIF frame <input className="w-24 accent-[#00f0ff]" type="range" min={0} max={p.animation.frames.length-1} value={pose} onChange={e=>setPose(Number(e.target.value))}/>{pose+1}/{p.animation.frames.length}</label>}
      </fieldset>}
      {!initial&&p.photo&&p.points.length<3&&(p.side==="top"||p.wholeRear)&&<label className="flex min-h-9 items-center gap-2 text-xs text-[#00f0ff]"><input type="checkbox" checked={!!p.bothPlanes} onChange={e=>patch({bothPlanes:e.target.checked})}/> Also place a separate copy on the {p.side==="top"?"rear canvas":"front mask"}</label>}
      <p className="text-xs text-neutral-400">{p.side==="guide" ? "The reference stays here and won’t be printed or applied to the project." : p.side==="top" ? "Places still artwork on the solid front mask. Its cutouts stay open." : p.wholeRear ? "Places a still backdrop behind the entire artwork. Any outline is ignored." : p.points.length>=3 ? "Adds rear artwork to the new outlined zone." : selected ? `Uses the selected zone (${selected}). Trace a new outline to keep that zone’s current artwork.` : "Trace a zone outline to place art on the back."}{p.animation&&" Frame 1 is used unless a GIF sequence is assigned behind a zone."}</p>
      {p.photo&&rearReplace&&selected&&<label className="flex min-h-9 items-center gap-2 text-xs text-[#00f0ff]"><input className="accent-[#00f0ff]" type="checkbox" checked={replaceSelected} onChange={e=>setReplaceSelected(e.target.checked)}/> Replace rear artwork in {selected}</label>}
      {!initial&&<div className="flex flex-wrap items-center gap-2">
        <button className={outlineBtn} aria-pressed={!placing&&!tapMode&&!lineMode} onClick={()=>{setPlacing(false);setTapMode(false);setLineMode(false)}}>Freehand outline</button>
        <button className={outlineBtn} aria-pressed={tapMode} onClick={()=>{setTapMode(v=>!v);setLineMode(false);setPlacing(false);}}>{tapMode?"Tap points on":"Tap points"}</button>
        <button className={slitBtn} aria-pressed={lineMode} onClick={()=>{setLineMode(v=>!v);setPlacing(false);setTapMode(false);}}>{lineMode?"Drawing slit guide":"Draw slit guide"}</button>
        <button className={btn} onClick={()=>{const last=previous.current.pop();if(last)patch({points:last});}}>Undo outline</button>
        <button className={btn} onClick={()=>{previous.current.push(p.points);patch({points:[]});}}>Clear outline</button>
      </div>}
      <svg tabIndex={0} onKeyDown={e=>{if(e.key==="Escape"){setLineMode(false);setTapMode(false);}}} viewBox={`0 0 ${1000*aspect} 1000`} aria-label="Trace on reference canvas" className="mx-auto max-h-[42dvh] w-full rounded border border-[#00f0ff]/35 bg-[#040404]" style={{width:`min(100%, ${aspect*42}dvh)`,aspectRatio:String(aspect),touchAction:"none",cursor:placing?"move":"crosshair"}} onPointerDown={e=>{
        if(initial&&!placing||offsetStart.current||live.current||lineStart.current)return;if(placing){e.currentTarget.setPointerCapture(e.pointerId);offsetStart.current={pointerId:e.pointerId,point:track(e),x:p.x,y:p.y};return;}if(tapMode&&!lineMode){previous.current.push(p.points);patch({points:[...p.points,track(e)]});return;}e.currentTarget.setPointerCapture(e.pointerId);if(lineMode){lineStart.current=track(e);setLine([lineStart.current,lineStart.current]);return;}previous.current.push(p.points);live.current=[track(e)];patch({points:live.current});setDrawing(true);
      }} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;if(offsetStart.current?.pointerId===e.pointerId){const o=offsetStart.current,t=track(e);patch({x:Math.max(-100,Math.min(100,Math.round(10*(o.x+100*(t[0]-o.point[0])))/10)),y:Math.max(-100,Math.min(100,Math.round(10*(o.y+100*(t[1]-o.point[1])))/10))});return;}if(lineStart.current){setLine([lineStart.current,track(e)]);return;}if(!live.current)return;const z=track(e),last=live.current.at(-1)!;if(Math.hypot(z[0]-last[0],z[1]-last[1])>.003&&live.current.length<650){live.current=[...live.current,z];patch({points:live.current})}}} onPointerUp={e=>{if(offsetStart.current?.pointerId===e.pointerId){offsetStart.current=null;return;}if(lineStart.current){const a=lineStart.current,b=track(e);lineStart.current=null;const dx=(b[0]-a[0])*aspect,dy=b[1]-a[1];if(Math.hypot(dx,dy)>.01){const angle=Math.round(Math.atan2(dy,dx)*180/Math.PI+90);patch({angle:((angle%180)+180)%180});setLine([a,b]);}else setLine(null);setLineMode(false);}live.current=null;setDrawing(false)}} onPointerCancel={()=>{offsetStart.current=null;lineStart.current=null;live.current=null;setDrawing(false)}}>
        {p.photo&&<image pointerEvents="none" href={p.animation?.frames[pose]||p.photo} width={1000*aspect} height={1000} transform={`translate(${1000*aspect*(.5+p.x/100)},${500+10*p.y}) rotate(${p.rotation}) scale(${p.scale}) translate(${-500*aspect},-500)`}/>}
        <defs><pattern id="reference-slit-preview" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform={`rotate(${p.angle})`}><path d="M2 0V34" stroke="#ffc300" strokeWidth="2.4"/></pattern></defs>
        {line&&<line pointerEvents="none" x1={line[0][0]*1000*aspect} y1={line[0][1]*1000} x2={line[1][0]*1000*aspect} y2={line[1][1]*1000} stroke="#ffc300" strokeWidth="5"/>}
        <polyline pointerEvents="none" points={p.points.map(([x,y])=>`${x*1000*aspect},${y*1000}`).join(" ")+(p.points.length>2&&!drawing?` ${p.points[0][0]*1000*aspect},${p.points[0][1]*1000}`:"")} fill={drawing||p.points.length<3?"none":"url(#reference-slit-preview)"} stroke="#ff007f" strokeWidth="3"/>
      </svg>
      <div className="flex flex-wrap gap-2">
        <label>Name <input maxLength={64} className="w-32 rounded border border-[#303030] bg-black px-1.5 py-1" value={p.name} onChange={e=>patch({name:e.target.value})}/></label>
        {!initial&&<>{number("Grid angle°","angle",-180,180)}{number("Frames","frames",2,16)}{number("Pitch mm","pitch",.5,30,.1)}{number("Slit mm","width",.1,10,.05)}</>}
        {!initial&&selected&&<button className={slitBtn} onClick={()=>onAngle(p.angle)}>Set angle on {selected}</button>}
      </div>
      {p.photo&&<div className="flex flex-wrap gap-2">{number("Photo X %","x",-100,100)}{number("Photo Y %","y",-100,100)}{number("Scale","scale",.15,4,.05)}{number("Rotate photo°","rotation",-180,180)}</div>}
      <div className="flex flex-wrap gap-2">
        <button className="min-h-10 rounded-md border border-[#ff007f] bg-[#ff007f] px-3 py-2 font-bold text-black hover:bg-[#ff55a9] focus-visible:ring-2 focus-visible:ring-[#ff007f] disabled:opacity-40" disabled={reading||saving||p.points.length<3&&(!p.photo||p.side==="guide"||(rearReplace&&(!selected||!replaceSelected)))} onClick={async()=>{setSaving(true);try{await onApply(p.wholeRear&&p.side==="bottom"?{...p,points:[]}:p);setError("")}catch(e){setError(String(e instanceof Error?e.message:e))}finally{setSaving(false)}}}>{initial?"Save layer":"Apply to project"}</button>
        <button className={btn} disabled={!p.photo&&p.points.length<3} onClick={()=>saveParts([p,...shelf].slice(0,12))}>Save part to shelf</button>
      </div>
      {!initial&&shelf.length>0&&<div className="flex flex-wrap gap-2" aria-label="Reusable parts">{shelf.map((part,i)=><div className="flex items-center gap-1" key={i}><button className={btn} onClick={()=>{previous.current.push(p.points);setPose(0);setPlacing(Boolean(part.photo));setLineMode(false);setTapMode(false);setReplaceSelected(false);setP(part)}}>{part.name||"Saved part"}</button><button title={`Remove ${part.name}`} className="p-1" onClick={()=>saveParts(shelf.filter((_,j)=>i!==j))}>×</button></div>)}</div>}
      {error&&<p role="status" className="text-[#ffc300]">{error}</p>}
    </section>
  </div>;
}
