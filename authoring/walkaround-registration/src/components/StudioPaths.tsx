import { ChevronDown, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { DEFAULT_TIMING, MARK_ROUTE, HOME_MARK, type StudioMark, type StudioState } from "../utils/walkaroundStudioState";
import type { ViewerPath } from "../types";

export const appControl="min-h-9 rounded-md border border-[#343434] bg-[#0c0c0c] px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-cyan-600 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40 aria-pressed:border-cyan-400 aria-pressed:bg-cyan-950 aria-pressed:text-cyan-100";
const legend="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400";

export function StudioPaths({studio,current,route,paths,gap,onRoute,onMark,onJump,onDraw,onChange,onEditRoute}:{studio:StudioState;current:string|null;route:string;paths:ViewerPath[];gap:number;onRoute:(s:string)=>void;onMark:()=>void;onJump:(m:StudioMark)=>void;onDraw:(id?:string)=>void;onChange:(s:StudioState)=>void;onEditRoute:()=>void}) {
  const timing=studio.timing[route]??DEFAULT_TIMING;
  const selected=studio.marks.find(m=>m.id===current);
  const label=(m:StudioMark,i:number)=>m.id===HOME_MARK?"Home":String(studio.marks.slice(0,i+1).filter(p=>p.id!==HOME_MARK).length);
  const changeTiming=(n:number)=>onChange({...studio,timing:{...studio.timing,[route]:{...timing,durationS:n}}});
  const axis=(v:number,plus:string,minus:string)=>Math.abs(v)<.5?"Centered":`${v>=0?plus:minus} ${Math.round(Math.abs(v))} mm`;
  const persistent=studio.ink.some(x=>x.markIds.includes(current??""));
  return <div className="grid gap-2.5">
    <div className="flex min-w-0 gap-2">
      <select aria-label="Playback route" value={route} className={appControl+" min-w-0 flex-1"} onChange={e=>onRoute(e.target.value)}>
        <option value={MARK_ROUTE}>Numbered stops</option>
        {!!paths.some(p=>!p.id.startsWith("route-custom-"))&&<optgroup label="Pre-made paths">{paths.filter(p=>!p.id.startsWith("route-custom-")).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
        {!!paths.some(p=>p.id.startsWith("route-custom-"))&&<optgroup label="Your paths">{paths.filter(p=>p.id.startsWith("route-custom-")).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
      </select>
      <button className={appControl+" shrink-0"} onClick={onEditRoute}>Edit route ↗</button>
    </div>
    <div className="flex items-center justify-between"><span className={legend+" !text-cyan-300"}>Saved positions</span><span className="text-xs tabular-nums text-slate-400">{studio.marks.filter(m=>m.id!==HOME_MARK).length} / 40</span></div>
    {!!studio.marks.length&&<div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Saved viewing positions">
      {studio.marks.map((m,i)=><button key={m.id} type="button" aria-label={m.id===HOME_MARK?"Go to Home":`Go to position ${label(m,i)}`} aria-pressed={m.id===current} className={appControl+" min-w-11 shrink-0"} onClick={()=>onJump(m)}>{label(m,i)}</button>)}
    </div>}
    <div className="grid grid-cols-2 gap-2">
      <button type="button" data-signal="cyan" className={appControl+" box-signal-control inline-flex items-center justify-center gap-1"} disabled={studio.marks.length>=41} onClick={onMark}><MapPin size={14}/>Mark current view</button>
      <button type="button" data-signal="pink" className={appControl+" box-signal-control inline-flex items-center justify-center gap-1"} onClick={()=>onDraw()}><Pencil size={14}/>Draw from here</button>
    </div>
    <details className="rounded-md border border-slate-800 px-2.5 py-1.5">
      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-xs font-semibold text-amber-300">Map & playback timing <ChevronDown size={14}/></summary>
      {selected&&<p className="mt-1 text-xs tabular-nums text-slate-300">
        {axis(selected.eye.xMm,"Right","Left")} · {axis(selected.eye.yMm,"Up","Down")} · {Math.round(selected.eye.zMm-gap)} mm from front center
      </p>}
      {!!studio.marks.length&&<svg role="img" aria-label="Top-down map of recorded viewing positions" viewBox="0 0 240 90" className="my-2 w-full rounded border border-[#2b2b2b] bg-[#0a0a0a]">
        {(()=>{
          const maxX=Math.max(100,...studio.marks.map(x=>Math.abs(x.eye.xMm)))*1.08;
          const maxZ=Math.max(gap+100,...studio.marks.map(x=>x.eye.zMm))*1.07;
          const map=(m:StudioMark)=>[120+(m.eye.xMm/maxX)*102,12+Math.max(0,m.eye.zMm-gap)/Math.max(1,maxZ-gap)*65];
          return <><path d="M12 12h216 M92 12h56" stroke="#64748b" strokeWidth="2"/><path d={studio.marks.map((m,i)=>`${i?"L":"M"} ${map(m).join(" ")}`).join(" ")} stroke="#22d3ee" fill="none" strokeDasharray="2 3"/>
            {studio.marks.map((m,i)=><g key={m.id} transform={`translate(${map(m).join(",")})`}><circle r="7" fill={m.id===current?"#22d3ee":"#10151d"} stroke="#22d3ee"/><text y="2.7" fill={m.id===current?"#0b0f17":"#f8fafc"} fontSize="8" textAnchor="middle">{m.id===HOME_MARK?"H":label(m,i)}</text></g>)}</>;
        })()}
      </svg>}
      <label className="flex min-h-10 items-center justify-between gap-2 text-xs">Travel time at 1× <span className="flex items-center gap-1"><input type="number" min="1" max="120" step="1" inputMode="decimal" className={appControl+" w-16"} value={timing.durationS} onChange={e=>{if(e.target.valueAsNumber>=1&&e.target.valueAsNumber<=120)changeTiming(e.target.valueAsNumber);}}/> sec</span></label>
      {selected&&<div className="flex justify-between gap-2">
        <label className="flex min-h-10 items-center gap-2 text-xs">Hold at stop <input type="number" min="0" max="15" step=".5" inputMode="decimal" className={appControl+" w-16"} value={selected.holdS} onChange={e=>{if(e.target.valueAsNumber>=0&&e.target.valueAsNumber<=15)onChange({...studio,marks:studio.marks.map(m=>m.id===selected.id?{...m,holdS:e.target.valueAsNumber}:m)});}}/>sec</label>
        <button type="button" className={appControl} disabled={persistent||selected.id===HOME_MARK} title={selected.id===HOME_MARK?"Home is always saved":persistent?"Remove its drawing sequence first":"Remove this stop"} aria-label="Remove selected stop" onClick={()=>onChange({...studio,marks:studio.marks.filter(m=>m.id!==current)})}><Trash2 size={15}/></button>
      </div>}
    </details>
    {!!studio.ink.length&&<details className="rounded-md border border-slate-800 px-2.5 py-1.5"><summary className="min-h-8 cursor-pointer pt-1 text-xs font-semibold">Drawing sequences ({studio.ink.length})</summary>
      {studio.ink.map(ink=><details key={ink.id} className="mb-1 border-t border-slate-800 pt-1"><summary className="py-2 text-xs text-slate-200">{ink.label} · {ink.frames.length} {ink.frames.length===1?"pose":"poses"}</summary>
        {ink.markIds.map((id,pose)=><label key={pose} className="mb-1 flex items-center justify-between gap-1 text-xs"><span>Pose {pose+1}</span>
          <select aria-label={`${ink.label} pose ${pose+1} viewing position`} className={appControl} value={id} onChange={e=>{const value=e.target.value;onChange({...studio,ink:studio.ink.map(i=>i.id===ink.id?{...i,markIds:i.markIds.map((m,k)=>k===pose?value:m)}:i)});}}>
            {studio.marks.map((m,i)=><option key={m.id} value={m.id}>{m.id===HOME_MARK?"Home":`Position ${label(m,i)}`}</option>)}
          </select></label>)}
        <div className="mb-2 flex gap-1"><button aria-label={`Edit ${ink.label}`} type="button" className={appControl+" inline-flex items-center gap-1"} onClick={()=>onDraw(ink.id)}><Pencil size={14}/>Edit frames</button><button aria-label={`Remove ${ink.label}`} type="button" className={appControl} onClick={()=>onChange({...studio,ink:studio.ink.filter(i=>i.id!==ink.id)})}><Trash2 size={14}/></button></div></details>)}
      <button type="button" className={appControl+" mt-1 inline-flex items-center gap-1"} onClick={()=>onDraw()}><Plus size={14}/>New sequence</button>
    </details>}
  </div>;
}
