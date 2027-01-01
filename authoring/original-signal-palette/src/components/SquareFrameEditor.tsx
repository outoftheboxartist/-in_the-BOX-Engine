import React,{useRef,useState} from "react";
import type {ZoneSettings} from "../types";
import {MM_PER_INCH,squareTravelMm,type SquareFrameSpec} from "../utils/measuredFrame";
const field="min-w-0 w-full rounded border border-[#292929] bg-black px-1.5 py-1 focus-visible:outline focus-visible:outline-cyan-300";
const opticsColor={cyan:"accent-[#00f0ff] text-[#00f0ff]",magenta:"accent-[#ff007f] text-[#ff007f]",amber:"accent-[#ffb500] text-[#ffb500]"};
function N({label,value,min,max,step,onChange,slider=false,color="cyan"}:{label:string;value:number;min:number;max:number;step:number;onChange:(v:number)=>void;slider?:boolean;color?:keyof typeof opticsColor}){
  const [draft,setDraft]=useState<string|null>(null);
  const [rangeValue,setRangeValue]=useState<number|null>(null);
  const pending=useRef<number|null>(null);
  const commit=(candidate:number)=>{const next=Math.min(max,Math.max(min,candidate));if(Number.isFinite(next)&&Math.abs(next-value)>1e-8)onChange(next);};
  const finishRange=()=>{const next=pending.current;pending.current=null;setRangeValue(null);if(next!==null)commit(next);};
  return <div className="grid min-w-0 gap-1 font-mono text-[11px] text-stone-300">
    <label className="grid min-w-0 gap-1">{label}<input type="number" aria-label={label} className={slider?`${field} ${opticsColor[color]}`:field} min={min} max={max} step="any" value={draft??Number((rangeValue??value).toFixed(4))}
      onChange={e=>setDraft(e.currentTarget.value)} onBlur={()=>{if(draft?.trim())commit(Number(draft));setDraft(null)}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null)}}/></label>
    {slider&&<input aria-label={label+" slider"} type="range" className={`h-6 w-full min-w-0 touch-none ${opticsColor[color]}`} min={min} max={max} step={step}
      value={rangeValue??value} onChange={e=>{pending.current=Number(e.currentTarget.value);setRangeValue(pending.current);}}
      onPointerUp={finishRange} onKeyUp={finishRange} onBlur={finishRange}
      onPointerCancel={()=>{pending.current=null;setRangeValue(null);}}/>}
  </div>;
}
export function FrameDimensions({spec,change,unit,setUnit}:{spec:SquareFrameSpec;change:(s:SquareFrameSpec)=>void;unit:"in"|"mm";setUnit:(u:"in"|"mm")=>void}){
  const k=unit==="in"?MM_PER_INCH:1;
  const dim=(field:"widthMm"|"heightMm"|"gapMm"|"ribMm",label:string,lo:number,hi:number)=><N label={label+" ("+unit+")"} value={spec[field]/k} min={lo/k} max={hi/k} step={unit==="in"?.01:.1} onChange={v=>change({...spec,[field]:v*k})}/>;
  const minGap=1;
  return <section aria-label="Front glass dimensions" className="shrink-0 border-b border-[#262626] bg-[#0c0c0c] p-2 font-mono text-stone-100">
    <div className="mb-1 flex items-center justify-between gap-2 text-xs"><strong>Frame · front glass</strong><select aria-label="Frame units" value={unit} onChange={e=>setUnit(e.target.value as "in"|"mm")} className="rounded border border-[#292929] bg-black p-1"><option value="in">Inches</option><option value="mm">Millimeters</option></select></div>
    <div className="grid grid-cols-3 gap-2">{dim("widthMm","Width",15,2000)}{dim("heightMm","Height",15,2000)}{dim("ribMm","Window rib",.25,20)}
      <N label="Columns" value={spec.columns} min={1} max={28} step={1} onChange={n=>change({...spec,columns:Math.round(n)})}/>
      <N label="Rows" value={spec.rows} min={1} max={28} step={1} onChange={n=>change({...spec,rows:Math.round(n)})}/>
    </div>
    <div className="mt-2 border-t border-[#262626] pt-2">
      <N label={`Closed layer gap (${unit})`} value={spec.gapMm/k} min={minGap/k} max={200/k} step={unit==="in"?.01:.25} slider onChange={v=>change({...spec,gapMm:v*k})}/>
      <p className="mt-1 text-[10px] leading-snug text-stone-400">Front slit mask to rear artwork with the hatch shut. Window ribs are the solid strips between squares.</p>
    </div>
  </section>;
}
export function SquareCellControls({s,change,gap}:{key?:string;s:ZoneSettings;change:(s:ZoneSettings)=>void;gap:number}){
  const pitch=s.slitPitchMm??s.frameCount*s.windowWidth;
  const update=(count:number,p:number,angle:number)=>{const a=angle*Math.PI/180;
    change({...s,frameCount:count,slitPitchMm:p,windowWidth:Math.max(.05,p/count*.86),
      selectedFrameIndices:Array.from({length:count},(_,i)=>s.selectedFrameIndices?.[i]??0),
      revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)}});};
  return <section aria-label="Square optical settings" className="grid gap-3 bg-[#0c0c0c] p-3 font-mono text-sm text-stone-100">
    <strong>{s.zoneName}</strong>
    <N color="magenta" label="Optical frames" value={s.frameCount} min={2} max={32} step={1} slider onChange={v=>update(Math.round(v),pitch,s.revealDirection.angle)}/>
    <N color="amber" label="Slit spacing (mm)" value={pitch} min={.25} max={45} step={.05} slider onChange={v=>update(s.frameCount,v,s.revealDirection.angle)}/>
    <N label="Reveal direction (°)" value={s.revealDirection.angle} min={-180} max={360} step={1} slider onChange={v=>update(s.frameCount,pitch,v)}/>
    <p className="text-xs text-stone-400">Slits run across the reveal direction. About {squareTravelMm(pitch,s.frameCount,gap).toFixed(1)} mm of viewer movement per frame at 600 mm.</p>
    {s.windowWidth<.3&&<p role="status" className="text-xs text-amber-300">{s.windowWidth.toFixed(2)} mm openings may be too narrow for a clean cut or a bright reveal. Test one window first.</p>}
    {s.sourceId==="square-signals"&&<fieldset className="grid grid-cols-2 gap-1 text-xs"><legend className="mb-1 text-[#ffb500]">Color in each frame</legend>
      {Array.from({length:s.frameCount},(_,i)=><label key={i} className="flex items-center gap-1">#{i+1}<select aria-label={`Color in frame ${i+1}`} className={field} value={s.selectedFrameIndices?.[i]??0} onChange={e=>change({...s,selectedFrameIndices:Array.from({length:s.frameCount},(_,j)=>j===i?Number(e.target.value):s.selectedFrameIndices?.[j]??0)})}><option value="0">Off</option><option value="1">Ivory</option><option value="2">Cyan</option></select></label>)}
    </fieldset>}
  </section>;
}
