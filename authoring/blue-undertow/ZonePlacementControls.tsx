import React,{useState} from "react";
import {DEFAULT_FRAME_TRANSFORM,type ZoneSettings} from "../types";
import {NEUTRAL_BOUNDARY,type BoundaryPlacement} from "../utils/zoneBoundary";

const boundaryRows=[
  ["xMm","Boundary X","mm",-150,150,.5],
  ["yMm","Boundary Y","mm",-150,150,.5],
  ["widthPct","Boundary width","%",25,250,1],
  ["heightPct","Boundary height","%",25,250,1],
  ["rotationDeg","Boundary rotation","°",-180,180,1],
] as const;
const artRows=[
  ["offsetXMm","Rear image X","mm",-150,150,.5],
  ["offsetYMm","Rear image Y","mm",-150,150,.5],
  ["scale","Rear image scale","×",.1,4,.05],
  ["rotationDeg","Rear image rotation","°",-180,180,1],
] as const;
function Field({label,value,min,max,step,unit,onChange}:{key?:string;label:string;value:number;min:number;max:number;step:number;unit:string;onChange:(v:number)=>void}){
  const [draft,setDraft]=useState<string|null>(null);
  const apply=()=>{const n=Number(draft);if(draft!==null&&draft.trim()&&Number.isFinite(n))onChange(Math.max(min,Math.min(max,n)));setDraft(null);};
  return <div className="grid gap-1">
    <span className="text-xs text-slate-300">{label}</span>
    <div className="flex items-center gap-2">
      <input aria-label={label+" slider"} type="range" className="min-w-0 flex-1 accent-cyan-400" min={min} max={max} step={step} value={value}
       onChange={e=>{setDraft(null);onChange(Number(e.currentTarget.value));}}/>
      <input aria-label={label} type="number" inputMode="decimal" min={min} max={max} step={step} value={draft??Number(value.toFixed(2))}
       onChange={e=>setDraft(e.currentTarget.value)} onBlur={apply} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null);}}
       className="w-[66px] rounded border border-slate-600 bg-[#0a121d] px-1 py-1 text-right text-base"/>
      <span className="w-4 text-xs text-slate-400">{unit}</span>
    </div>
  </div>;
}
export function ZonePlacementControls({placement,onPlace,s,onSettings,clipped}:{
  key?:string;placement:BoundaryPlacement;onPlace:(p:BoundaryPlacement)=>void;s:ZoneSettings;onSettings:(s:ZoneSettings)=>void;clipped:boolean;
}){
  const [mode,setMode]=useState<"boundary"|"image">("boundary");
  const tf={...DEFAULT_FRAME_TRANSFORM,...s.frameTransform};
  return <section aria-label="Zone placement" className="grid gap-2 rounded-lg border border-slate-700 bg-[#121925] p-2.5 text-white">
    <div className="flex gap-1" role="group" aria-label="Placement type">
      <button className="min-h-9 rounded border border-slate-600 px-2 text-xs aria-pressed:border-cyan-400" aria-pressed={mode==="boundary"} onClick={()=>setMode("boundary")}>Boundary</button>
      <button className="min-h-9 rounded border border-slate-600 px-2 text-xs aria-pressed:border-cyan-400" aria-pressed={mode==="image"} onClick={()=>setMode("image")}>Rear image</button>
    </div>
    {mode==="boundary" ? <>
      <p className="text-xs text-slate-300">Moves the cutout on both plates. The existing artwork stays put.</p>
      {boundaryRows.map(([key,label,unit,min,max,step])=><Field key={key} label={label} unit={unit} min={min} max={max} step={step} value={placement[key]} onChange={v=>onPlace({...placement,[key]:v})}/>)}
      {clipped&&<p className="text-xs text-amber-200">Part of this cutout is outside the artwork.</p>}
      <button type="button" className="min-h-9 rounded border border-slate-700 px-2 text-xs" onClick={()=>onPlace({...NEUTRAL_BOUNDARY})}>Undo this placement edit</button>
    </>: s.sourceId ? <>
      <p className="text-xs text-slate-300">Moves only the selected zone’s source image behind the mask.</p>
      {artRows.map(([key,label,unit,min,max,step])=><Field key={key} label={label} unit={unit} min={min} max={max} step={step} value={tf[key]} onChange={v=>onSettings({...s,frameTransform:{...tf,[key]:v}})}/>)}
    </>:<p className="text-sm text-slate-300">This zone has no rear image yet. Assign one in Optics.</p>}
  </section>;
}
