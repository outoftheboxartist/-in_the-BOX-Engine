import React,{useRef,useState} from "react";
export type TracePoint=[number,number];
export type ReferencePart={name:string;points:TracePoint[];angle:number;photo:string;side:"guide"|"top"|"bottom";scale:number;x:number;y:number;rotation:number;frames:number;pitch:number;width:number};
const KEY="inthebox-reference-shelf-v1";
const PROJECT_KEY="inthebox-reference-projects-v1";
type Snapshot={name:string;data:unknown};
function readProjects():Snapshot[]{try{const r=JSON.parse(localStorage.getItem(PROJECT_KEY)||"[]");return Array.isArray(r)?r:[]}catch{return []}}

const blank:ReferencePart={name:"Freeform zone",points:[],angle:0,photo:"",side:"guide",x:0,y:0,scale:1,rotation:0,frames:6,pitch:6,width:.85};
const btn="rounded border border-slate-600 px-2 py-1.5 text-sm hover:bg-slate-800";
const numeric="w-16 rounded border border-slate-700 bg-black px-1.5 py-1";
function readShelf():ReferencePart[]{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
export async function loadReference(url:string){const im=new Image();im.src=url;await im.decode();return im}
export function placeReference(ctx:CanvasRenderingContext2D,im:HTMLImageElement,w:number,h:number,p:ReferencePart){
  const k=Math.min(w/im.width,h/im.height)*p.scale;
  ctx.save();ctx.translate(w*(.5+p.x/100),h*(.5+p.y/100));ctx.rotate(p.rotation*Math.PI/180);ctx.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k);ctx.restore();
}
export function ReferenceStudio({aspect,selected,onAngle,onClose,onApply,getProject,onLoadProject}:{aspect:number;selected?:string;onAngle:(angle:number)=>void;onClose:()=>void;onApply:(p:ReferencePart)=>Promise<void>;getProject:()=>unknown;onLoadProject:(p:unknown)=>void}){
  const [p,setP]=useState(blank),[shelf,setShelf]=useState(readShelf),[error,setError]=useState(""),[drawing,setDrawing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [projects,setProjects]=useState(readProjects);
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
  const saveParts=(next:ReferencePart[])=>{try{localStorage.setItem(KEY,JSON.stringify(next));setShelf(next);setError("")}catch{setError("This browser’s shelf is full. Remove a saved part or use Save JSON.")}};
  return <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-2" role="presentation">
    <section role="dialog" aria-modal="true" aria-label="Freeform and reference studio" className="flex max-h-[95dvh] w-full max-w-4xl flex-col gap-3 overflow-auto rounded-xl border border-slate-600 bg-[#101722] p-3 text-sm text-slate-100 sm:p-4">
      <header className="flex items-center justify-between"><h2 className="text-xl font-bold">Freeform &amp; Reference</h2><button className={btn} onClick={onClose}>Close</button></header>
      <p className="text-slate-300">Upload a guide, then drag your pen or finger around one area. Lift to close the boundary; the amber lines show the slit direction.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className={btn}>Reference photo <input className="max-w-40 text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
          const f=e.target.files?.[0];if(!f)return;
          const url=URL.createObjectURL(f);
          try{const im=await loadReference(url);const c=document.createElement("canvas"),k=Math.min(1,1200/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));c.getContext("2d")!.drawImage(im,0,0,c.width,c.height);patch({photo:c.toDataURL("image/webp",.88)});setError("")}catch{setError("Couldn’t read that photo.")}finally{URL.revokeObjectURL(url)}
        }}/></label>
        <label>Use as <select value={p.side} className="rounded bg-slate-800 p-1" onChange={e=>patch({side:e.target.value as ReferencePart["side"]})}><option value="guide">Trace only</option><option value="top">Top artwork</option><option value="bottom">Bottom artwork</option></select></label>
        <button className={btn} aria-pressed={tapMode} onClick={()=>{setTapMode(v=>!v);setLineMode(false);}}>{tapMode?"Tap points on":"Tap points"}</button>
        <button className={btn} aria-pressed={lineMode} onClick={()=>setLineMode(v=>!v)}>{lineMode?"Drawing slit guide":"Draw slit guide"}</button>
        <button className={btn} onClick={()=>{const last=previous.current.pop();if(last)patch({points:last});}}>Undo outline</button>
        <button className={btn} onClick={()=>{previous.current.push(p.points);patch({points:[]});}}>Clear outline</button>
      </div>
      <svg tabIndex={0} onKeyDown={e=>{if(e.key==="Escape"){setLineMode(false);setTapMode(false);}}} viewBox={`0 0 ${1000*aspect} 1000`} aria-label="Trace on reference canvas" className="mx-auto max-h-[42dvh] w-full cursor-crosshair rounded border border-slate-500 bg-[#19232f]" style={{width:`min(100%, ${aspect*42}dvh)`,aspectRatio:String(aspect),touchAction:"none"}} onPointerDown={e=>{
        if(live.current||lineStart.current)return;if(tapMode&&!lineMode){previous.current.push(p.points);patch({points:[...p.points,track(e)]});return;}e.currentTarget.setPointerCapture(e.pointerId);if(lineMode){lineStart.current=track(e);setLine([lineStart.current,lineStart.current]);return;}previous.current.push(p.points);live.current=[track(e)];patch({points:live.current});setDrawing(true);
      }} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;if(lineStart.current){setLine([lineStart.current,track(e)]);return;}if(!live.current)return;const z=track(e),last=live.current.at(-1)!;if(Math.hypot(z[0]-last[0],z[1]-last[1])>.003&&live.current.length<650){live.current=[...live.current,z];patch({points:live.current})}}} onPointerUp={e=>{if(lineStart.current){const a=lineStart.current,b=track(e);lineStart.current=null;const dx=(b[0]-a[0])*aspect,dy=b[1]-a[1];if(Math.hypot(dx,dy)>.01){const angle=Math.round(Math.atan2(dy,dx)*180/Math.PI+90);patch({angle:((angle%180)+180)%180});setLine([a,b]);}else setLine(null);setLineMode(false);}live.current=null;setDrawing(false)}} onPointerCancel={()=>{lineStart.current=null;live.current=null;setDrawing(false)}}>
        {p.photo&&<image pointerEvents="none" href={p.photo} width={1000*aspect} height={1000} transform={`translate(${1000*aspect*(.5+p.x/100)},${500+10*p.y}) rotate(${p.rotation}) scale(${p.scale}) translate(${-500*aspect},-500)`}/>}
        <defs><pattern id="reference-slit-preview" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform={`rotate(${p.angle})`}><path d="M2 0V34" stroke="#ffd985" strokeWidth="2.4"/></pattern></defs>
        {line&&<line pointerEvents="none" x1={line[0][0]*1000*aspect} y1={line[0][1]*1000} x2={line[1][0]*1000*aspect} y2={line[1][1]*1000} stroke="white" strokeWidth="5"/>}
        <polyline pointerEvents="none" points={p.points.map(([x,y])=>`${x*1000*aspect},${y*1000}`).join(" ")+(p.points.length>2&&!drawing?` ${p.points[0][0]*1000*aspect},${p.points[0][1]*1000}`:"")} fill={drawing?"none":"url(#reference-slit-preview)"} stroke="#72e7f9" strokeWidth="3"/>
      </svg>
      <div className="flex flex-wrap gap-2">
        <label>Name <input maxLength={64} className="w-32 rounded border border-slate-700 bg-black px-1.5 py-1" value={p.name} onChange={e=>patch({name:e.target.value})}/></label>
        {number("Grid angle°","angle",-180,180)}{number("Frames","frames",2,16)}{number("Pitch mm","pitch",.5,30,.1)}{number("Slit mm","width",.1,10,.05)}
        {selected&&<button className={btn} onClick={()=>onAngle(p.angle)}>Set angle on {selected}</button>}
      </div>
      {p.photo&&<div className="flex flex-wrap gap-2">{number("Photo X %","x",-100,100)}{number("Photo Y %","y",-100,100)}{number("Scale","scale",.15,4,.05)}{number("Rotate photo°","rotation",-180,180)}</div>}
      <div className="flex flex-wrap gap-2">
        <button className="rounded bg-cyan-200 px-3 py-2 font-bold text-slate-950 disabled:opacity-40" disabled={saving||p.points.length<3&&(!p.photo||p.side==="guide")} onClick={async()=>{setSaving(true);try{await onApply(p);setError("")}catch(e){setError(String(e instanceof Error?e.message:e))}finally{setSaving(false)}}}>Apply to project</button>
        <button className={btn} disabled={!p.photo&&p.points.length<3} onClick={()=>saveParts([p,...shelf].slice(0,12))}>Save part to shelf</button>
        <button className={btn} onClick={()=>{try{
          const data=getProject() as {projectName?:string;svgContent?:string};
          if(!data.svgContent){setError("Open artwork before saving a snapshot.");return;}
          const name=data.projectName?.trim()||"Untitled project";
          const next=[{name,data},...projects.filter(q=>q.name!==name)];
          localStorage.setItem(PROJECT_KEY,JSON.stringify(next));setProjects(next);setError(`Saved “${name}” on this browser.`);
        }catch{setError("The browser shelf is full. Remove a snapshot or use Save JSON.")}}}>Save project snapshot</button>
      </div>
      {projects.length>0&&<div className="flex flex-wrap items-center gap-2" aria-label="Saved projects"><span>Projects</span>{projects.map(q=><div key={q.name} className="flex items-center gap-1">
        <button className={btn} onClick={()=>{if(window.confirm(`Load “${q.name}” and replace the current workbench?`)){try{onLoadProject(q.data);onClose()}catch{setError("This snapshot couldn’t be loaded.")}}}}>{q.name}</button>
        <button title={`Remove snapshot ${q.name}`} className="p-1" onClick={()=>{const next=projects.filter(v=>v.name!==q.name);try{localStorage.setItem(PROJECT_KEY,JSON.stringify(next));setProjects(next);}catch{setError("Couldn’t update the project shelf.")}}}>×</button>
      </div>)}</div>}
      {shelf.length>0&&<div className="flex flex-wrap gap-2" aria-label="Reusable parts">{shelf.map((part,i)=><div className="flex items-center gap-1" key={i}><button className={btn} onClick={()=>{previous.current.push(p.points);setP(part)}}>{part.name||"Saved part"}</button><button title={`Remove ${part.name}`} className="p-1" onClick={()=>saveParts(shelf.filter((_,j)=>i!==j))}>×</button></div>)}</div>}
      {error&&<p role="status" className="text-amber-200">{error}</p>}
    </section>
  </div>;
}
