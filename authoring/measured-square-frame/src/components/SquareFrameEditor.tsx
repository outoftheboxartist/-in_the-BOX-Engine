import React,{useState} from "react";
import type {ZoneSettings} from "../types";
import {MM_PER_INCH,squareTravelMm,type SquareFrameSpec} from "../utils/measuredFrame";
const field="min-w-0 w-full rounded border border-slate-600 bg-[#0a101a] px-1.5 py-1 text-white";
function N({label,value,min,max,step,onChange}:{label:string;value:number;min:number;max:number;step:number;onChange:(v:number)=>void}){
  const [draft,setDraft]=useState<string|null>(null);
  return <label className="grid min-w-0 gap-1 text-[11px] text-slate-200">{label}<input type="number" aria-label={label} className={field} min={min} max={max} step={step} value={draft??Number(value.toFixed(4))}
    onChange={e=>setDraft(e.currentTarget.value)} onBlur={()=>{if(draft?.trim()&&Number.isFinite(Number(draft)))onChange(Math.min(max,Math.max(min,Number(draft))));setDraft(null)}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null)}}/></label>;
}
export function FrameDimensions({spec,change,unit,setUnit}:{spec:SquareFrameSpec;change:(s:SquareFrameSpec)=>void;unit:"in"|"mm";setUnit:(u:"in"|"mm")=>void}){
  const k=unit==="in"?MM_PER_INCH:1;
  const dim=(field:"widthMm"|"heightMm"|"gapMm"|"ribMm",label:string,lo:number,hi:number)=><N label={label+" ("+unit+")"} value={spec[field]/k} min={lo/k} max={hi/k} step={unit==="in"?.01:.1} onChange={v=>change({...spec,[field]:v*k})}/>;
  return <section aria-label="Front glass dimensions" className="shrink-0 border-b border-slate-700 bg-[#10151d] p-2 text-slate-100">
    <div className="mb-1 flex items-center justify-between gap-2 text-xs"><strong>Frame · front glass</strong><select aria-label="Frame units" value={unit} onChange={e=>setUnit(e.target.value as "in"|"mm")} className="rounded border border-slate-600 bg-black p-1"><option value="in">Inches</option><option value="mm">Millimeters</option></select></div>
    <div className="grid grid-cols-3 gap-2">{dim("widthMm","Width",15,2000)}{dim("heightMm","Height",15,2000)}{dim("gapMm","Closed gap",1,200)}
      <N label="Columns" value={spec.columns} min={1} max={28} step={1} onChange={n=>change({...spec,columns:Math.round(n)})}/>
      <N label="Rows" value={spec.rows} min={1} max={28} step={1} onChange={n=>change({...spec,rows:Math.round(n)})}/>
      {dim("ribMm","Rib",.25,20)}
    </div>
  </section>;
}
export function SquareCellControls({s,change,gap}:{key?:string;s:ZoneSettings;change:(s:ZoneSettings)=>void;gap:number}){
  const pitch=s.slitPitchMm??s.frameCount*s.windowWidth;
  const update=(count:number,p:number,angle:number)=>{const a=angle*Math.PI/180;
    change({...s,frameCount:count,slitPitchMm:p,windowWidth:Math.max(.05,p/count*.86),
      selectedFrameIndices:Array.from({length:count},(_,i)=>s.selectedFrameIndices?.[i]??0),
      revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)}});};
  return <section aria-label="Square optical settings" className="grid gap-3 bg-[#10151d] p-3 text-sm text-slate-100">
    <strong>{s.zoneName}</strong>
    <N label="Optical frames" value={s.frameCount} min={2} max={32} step={1} onChange={v=>update(Math.round(v),pitch,s.revealDirection.angle)}/>
    <N label="Slit spacing (mm)" value={pitch} min={.25} max={45} step={.05} onChange={v=>update(s.frameCount,v,s.revealDirection.angle)}/>
    <N label="Reveal direction (°)" value={s.revealDirection.angle} min={-180} max={360} step={1} onChange={v=>update(s.frameCount,pitch,v)}/>
    <p className="text-xs text-slate-400">Slits run across the reveal direction. About {squareTravelMm(pitch,s.frameCount,gap).toFixed(1)} mm of viewer movement per frame at 600 mm.</p>
    {s.windowWidth<.3&&<p role="status" className="text-xs text-amber-300">{s.windowWidth.toFixed(2)} mm openings may be too narrow for a clean cut or a bright reveal. Test one window first.</p>}
    <fieldset className="grid grid-cols-2 gap-1 text-xs"><legend className="mb-1">Color in each frame</legend>
      {Array.from({length:s.frameCount},(_,i)=><label key={i} className="flex items-center gap-1">#{i+1}<select aria-label={`Color in frame ${i+1}`} className={field} value={s.selectedFrameIndices?.[i]??0} onChange={e=>change({...s,selectedFrameIndices:Array.from({length:s.frameCount},(_,j)=>j===i?Number(e.target.value):s.selectedFrameIndices?.[j]??0)})}><option value="0">Off</option><option value="1">Ivory</option><option value="2">Cyan</option></select></label>)}
    </fieldset>
  </section>;
}
