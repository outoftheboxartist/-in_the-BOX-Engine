import React from "react";
import {Images} from "lucide-react";
import type {ProjectCard} from "../utils/projectShelf";

export function ProjectLibrary({cards,onSave}:{cards:ProjectCard[];onSave:()=>void}){
  return <section aria-label="Project library" className="min-w-0 rounded border border-violet-950 bg-[#100c16] p-1.5">
    <div className="mb-1.5 flex items-center justify-between gap-1">
      <h2 className="text-[10px] font-bold uppercase tracking-wide text-violet-200">Project library</h2>
      <button type="button" className="rounded border border-violet-800 px-1.5 py-1 text-[10px] text-violet-100" onClick={onSave}>Save current</button>
    </div>
    <div className="grid auto-cols-[clamp(74px,24%,108px)] grid-flow-col gap-1 overflow-x-auto overscroll-x-contain pb-1.5 [scrollbar-width:thin]">
      {cards.map(c=><button key={c.id} type="button" aria-current={c.active?"true":undefined}
        aria-label={c.name+" · "+c.count+(c.count===1?" window":" windows")} title={c.name} onClick={c.open}
        className="grid min-w-0 content-start overflow-hidden rounded border border-violet-950 bg-[#1a1324] text-left hover:border-violet-300 focus-visible:ring-2 focus-visible:ring-violet-300 aria-current:border-violet-300">
        <div className="grid aspect-[4/3] w-full place-items-center bg-[#0b0811]">
          {c.thumbnail?<img src={c.thumbnail} loading="lazy" draggable={false} alt="" className="h-full min-h-0 w-full object-contain"/>:<Images size={14} className="text-slate-400"/>}
        </div>
        <span className="truncate px-1 text-[10px] leading-4 text-stone-100">{c.name}</span>
        <span className="truncate px-1 pb-0.5 text-[9px] leading-3 text-violet-200">{c.count} {c.count===1?"window":"windows"}</span>
      </button>)}
    </div>
  </section>
}
