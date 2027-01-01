import { useState } from "react";
import { Layers, Search } from "lucide-react";
import type { StudioInk } from "../utils/walkaroundStudioState";
import type { SVGZoneInfo, ZoneSettings } from "../types";
import { appControl } from "./StudioPaths";
export type PreviewMix=Record<string,number>;
export function StudioLayers({mix,setMix,zones,settings,hidden,toggle,ink}:{mix:PreviewMix;setMix:(next:PreviewMix)=>void;zones:SVGZoneInfo[];settings:Record<string,ZoneSettings>;hidden:Record<string,boolean>;toggle:(id:string)=>void;ink:StudioInk[]}) {
  const [query,setQuery]=useState("");
  const [showAll,setShowAll]=useState(false);
  const row=(id:string,title:string)=>(
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(60px,.7fr)_2.5rem] items-center gap-2" key={id}>
      <label className="flex min-h-8 min-w-0 items-center gap-2 text-xs"><input type="checkbox" className="accent-cyan-400" checked={(mix[id]??1)>0} onChange={e=>setMix({...mix,[id]:e.target.checked?1:0})}/><span className="truncate">{title}</span></label>
      <input type="range" min="0" max="100" step="5" aria-label={`${title} opacity`} className="min-w-0 accent-cyan-400" value={Math.round((mix[id]??1)*100)} onChange={e=>setMix({...mix,[id]:Number(e.target.value)/100})}/>
      <output className="text-right text-[10px] tabular-nums text-slate-400">{Math.round((mix[id]??1)*100)}%</output>
    </div>);
  const matched=zones.filter(z=>(settings[z.id]?.zoneName??z.id).toLowerCase().includes(query.toLowerCase()));
  return <details className="rounded-md border border-slate-700 bg-[#0a0e16] px-2.5 py-1.5">
    <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs font-semibold text-slate-100"><Layers size={15}/>Layers <span className="ml-auto font-normal text-slate-400">Preview only</span></summary>
    <div className="grid gap-1 py-1">{row("mask","Front mask")}{row("rear","Rear artwork")}{ink.map(i=>row(i.id,i.label))}</div>
    {!!zones.length&&<details className="mt-1 border-t border-slate-800 pt-1"><summary className="min-h-8 cursor-pointer pt-1 text-xs">Show or hide zones ({zones.length})</summary><label className="flex items-center gap-2"><Search size={14}/><input className={appControl+" min-w-0 flex-1"} type="search" placeholder="Find a zone" value={query} onChange={e=>{setQuery(e.target.value);setShowAll(false);}}/></label>
      <div className="max-h-40 overflow-auto">{matched.slice(0,showAll?matched.length:15).map(z=><label key={z.id} className="flex min-h-8 items-center gap-2 text-xs"><input type="checkbox" className="accent-cyan-400" checked={!hidden[z.id]} onChange={()=>toggle(z.id)}/>{settings[z.id]?.zoneName??z.id}</label>)}</div>
      {!showAll&&matched.length>15&&<button type="button" className={appControl} onClick={()=>setShowAll(true)}>Show all {matched.length}</button>}
    </details>}
    {!!Object.keys(mix).length&&<button type="button" className={appControl+" mt-2"} onClick={()=>setMix({})}>Restore opacity</button>}
  </details>;
}
