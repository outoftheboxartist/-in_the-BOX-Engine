import { useState } from "react";
import type {GridPose3D} from "../types";

const fields = [
  ["gapMm","Z","Plate gap","mm",0,45,"gap"],
  ["shiftXMm","X","Horizontal shift","mm",-60,60,"shift"],
  ["shiftYMm","Y","Vertical shift","mm",-60,60,"shift"],
  ["tiltXDeg","Tˣ","Tilt X","°",-22,22,"tilt"],
  ["tiltYDeg","Tʸ","Tilt Y","°",-22,22,"tilt"],
  ["twistZDeg","R","Twist","°",-45,45,"twist"],
] as const;
type DragAxis = typeof fields[number][6];
const small="min-h-10 min-w-10 rounded border border-slate-700 bg-[#10151d] px-2 text-sm text-slate-100 hover:border-cyan-500 focus-visible:outline focus-visible:outline-cyan-400";

export function GridPoseRail({pose,onPatch,onDragAxis,savePose,corners}:{
  pose:GridPose3D;onPatch:(p:Partial<GridPose3D>)=>void;onDragAxis:(a:DragAxis)=>void;
  savePose:(slot:"A"|"B")=>void;corners:{tl:number;tr:number;bl:number;br:number};
}){
  const [active,setActive]=useState<typeof fields[number][0]|"presets"|null>(null);
  const [draft,setDraft]=useState<string|null>(null);
  const f=fields.find(f=>f[0]===active);
  const select=(v:typeof active)=>{setDraft(null);setActive(active===v?null:v);};
  const numeric=(value:string)=>{
    if(!f)return;
    setDraft(value);
    const n=Number(value);
    if(value.trim()!==""&&Number.isFinite(n)&&n>=f[4]&&n<=f[5])onPatch({[f[0]]:n});
  };
  const commit=()=>{
    if(f&&draft!==null&&draft.trim()!==""&&Number.isFinite(Number(draft)))onPatch({[f[0]]:Math.max(f[4],Math.min(f[5],Number(draft)))});
    setDraft(null);
  };
  return <div className="flex items-start justify-end gap-1.5 pointer-events-none">
    {f&&<section className="pointer-events-auto w-[min(240px,calc(100vw-72px))] rounded-lg border border-slate-600 bg-[#10151d] p-3 text-white shadow-xl" aria-label={`${f[2]} controls`}>
      <div className="mb-2 flex items-center justify-between gap-2"><strong className="text-sm">{f[2]}</strong><button className="min-h-8 min-w-8 rounded hover:bg-slate-800" aria-label="Close grid slider" onClick={()=>select(null)}>×</button></div>
      <div className="flex items-center gap-2">
        <input type="range" aria-label={`${f[2]} slider`} min={f[4]} max={f[5]} step=".1" className="min-w-0 flex-1 accent-cyan-400" value={pose[f[0]]}
          onChange={e=>{setDraft(null);onPatch({[f[0]]:Number(e.target.value)});}}/>
        <input type="number" inputMode="decimal" aria-label={`${f[2]} value`} min={f[4]} max={f[5]} step=".1" className="w-[62px] rounded border border-slate-500 bg-black px-1 py-1 text-right text-base"
          value={draft??Number(pose[f[0]].toFixed(2))} onChange={e=>numeric(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null);}}/>
        <span className="text-xs text-slate-300">{f[3]}</span>
      </div>
    </section>}
    {active==="presets"&&<section className="pointer-events-auto w-[min(240px,calc(100vw-72px))] rounded-lg border border-slate-600 bg-[#10151d] p-3 text-white shadow-xl" aria-label="Grid presets">
      <p className="mb-2 text-sm font-semibold">Gap presets</p><div className="flex flex-wrap gap-1">
      {[0,8,16].map(gapMm=><button className={small} key={gapMm} onClick={()=>onPatch(gapMm===0?{gapMm,tiltXDeg:0,tiltYDeg:0}:{gapMm})}>{gapMm} mm</button>)}
      {(["A","B"] as const).map(slot=><button className={small} key={slot} onClick={()=>savePose(slot)}>Save {slot}</button>)}</div>
      <p className="mt-2 text-xs leading-5 text-slate-300">Corner gaps (mm): {Object.entries(corners).map(([k,v])=>`${k.toUpperCase()} ${v.toFixed(1)}`).join(" · ")}</p>
    </section>}
    <div className="pointer-events-auto grid gap-1" role="group" aria-label="Right-side plate controls">
      {fields.map(f=><button key={f[0]} aria-label={f[2]} title={f[2]} aria-expanded={active===f[0]} onClick={()=>{onDragAxis(f[6]);select(f[0]);}} className={`${small} font-mono ${active===f[0]?"border-cyan-300 text-cyan-200":""}`}>{f[1]}</button>)}
      <button aria-label="Grid presets and saved poses" title="Grid presets and saved poses" aria-expanded={active==="presets"} onClick={()=>select("presets")} className={small}>⋯</button>
    </div>
  </div>;
}
