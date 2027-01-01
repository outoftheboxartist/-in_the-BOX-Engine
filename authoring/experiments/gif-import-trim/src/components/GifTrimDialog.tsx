import {useEffect,useId,useMemo,useState,type KeyboardEvent} from "react";
import {createPortal} from "react-dom";
import type {FrameSource} from "../types";
import {prepareGif,renderGifFrames,type PreparedGif} from "../utils/gifSampler";
import {DEFAULT_GIF_FRAME_COUNT,MAX_GIF_FRAME_COUNT,sampleGifClip} from "../utils/gifTrim";
import {appControl} from "./StudioPaths";

const seconds=(ms:number)=>`${(ms/1000).toFixed(2)} s`;
export function GifTrimDialog({file,onCancel,onImport}:{file:File;onCancel:()=>void;onImport:(source:FrameSource)=>void|Promise<void>}){
  const heading=useId();
  const [gif,setGif]=useState<PreparedGif|null>(null),[first,setFirst]=useState(0),[last,setLast]=useState(0);
  const [count,setCount]=useState(String(DEFAULT_GIF_FRAME_COUNT)),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [preview,setPreview]=useState<string[]>([]);
  const title=file.name.replace(/\.gif$/i,"");
  useEffect(()=>{
    let cancelled=false;
    file.arrayBuffer().then(prepareGif).then(g=>{if(!cancelled){setLast(g.delays.length-1);setGif(g);}}).catch(()=>{if(!cancelled)setError("Couldn’t read that GIF.");});
    return()=>{cancelled=true};
  },[file]);
  const validCount=Number.isInteger(+count)&&+count>=1&&+count<=MAX_GIF_FRAME_COUNT;
  const clip=useMemo(()=>gif?sampleGifClip(gif.delays,first,last,validCount?+count:DEFAULT_GIF_FRAME_COUNT):null,[gif,first,last,count,validCount]);
  const times=useMemo(()=>{const t=[0];for(const d of gif?.delays??[])t.push(t.at(-1)!+d);return t;},[gif]);
  useEffect(()=>{
    if(!gif)return;
    let cancelled=false;
    const t=window.setTimeout(()=>{
      void renderGifFrames(gif,title,200,first===last?[first]:[first,last])
        .then(s=>{if(!cancelled)setPreview(s.frames);})
        .catch(e=>{if(!cancelled){setPreview([]);setError(e instanceof Error?e.message:"Couldn’t preview this GIF.");}});
    },140);
    return()=>{cancelled=true;window.clearTimeout(t);};
  },[gif,title,first,last]);
  const apply=async()=>{
    if(!gif||!clip||!validCount||busy)return;
    setBusy(true);setError("");
    try{
      const prepared=await renderGifFrames(gif,title,640,clip.indices,clip.delaysMs);
      await onImport(prepared);
    }catch(e){setError(e instanceof Error?e.message:"Couldn’t import that clip.");setBusy(false);}
  };
  return createPortal(<div className="fixed inset-0 z-[200] grid place-items-center bg-black/80 p-3"
    onKeyDown={(e:KeyboardEvent<HTMLDivElement>)=>{
      e.stopPropagation();
      if(e.key==="Escape"&&!busy){e.preventDefault();onCancel();}
      if(e.key==="Tab"){
        const items=Array.from(((e.currentTarget) as HTMLDivElement).querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)"));
        if(!items.length)return;
        if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus();}
        if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}
      }
    }}>
    <section role="dialog" aria-modal="true" aria-labelledby={heading} className="grid w-full max-w-xl max-h-[94dvh] gap-3 overflow-y-auto rounded-xl border border-[#343434] bg-[#0c0c0c] p-4 font-mono text-slate-100 shadow-2xl">
      <header className="flex items-center justify-between gap-2"><h2 id={heading} className="font-bold text-cyan-300">Trim GIF</h2><button type="button" autoFocus className={appControl} disabled={busy} onClick={onCancel}>Cancel</button></header>
      <p className="truncate text-xs text-slate-400" title={file.name}>{file.name}{gif?` · ${gif.delays.length} original frames · ${seconds(times.at(-1)!)}`:""}</p>
      {gif&&clip?<fieldset disabled={busy} className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          {["In","Out"].map((label,i)=><figure key={label} className="grid gap-1">
            <div className="grid h-[min(22dvh,144px)] place-items-center overflow-hidden rounded border border-[#333] bg-[#050505]">
              {(preview[i]??preview[0])&&<img className="h-full w-full object-contain" src={preview[i]??preview[0]} alt={label+" frame preview"}/>}
            </div>
            <figcaption className="text-xs text-slate-300">{label}: frame {(i?last:first)+1}</figcaption>
          </figure>)}
        </div>
        <label className="grid gap-1 text-sm text-cyan-200"><span>Trim in · {seconds(times[first])}</span><input aria-label="Trim in" type="range" className="h-8 w-full accent-cyan-400" min={1} max={gif.delays.length} value={first+1} onChange={e=>{const n=+e.target.value-1;setFirst(n);setLast(v=>Math.max(v,n));}}/></label>
        <label className="grid gap-1 text-sm text-pink-300"><span>Trim out · {seconds(times[last+1])}</span><input aria-label="Trim out" type="range" className="h-8 w-full accent-pink-500" min={1} max={gif.delays.length} value={last+1} onChange={e=>{const n=+e.target.value-1;setLast(n);setFirst(v=>Math.min(v,n));}}/></label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">Total frames <input type="number" min={1} max={MAX_GIF_FRAME_COUNT} value={count} onChange={e=>setCount(e.target.value)} className={appControl+" w-20"}/></label>
          <button type="button" className={appControl} onClick={()=>{setFirst(0);setLast(gif.delays.length-1);setCount(String(DEFAULT_GIF_FRAME_COUNT));}}>Reset trim</button>
        </div>
        <output className="text-xs text-slate-300">{clip.indices.length} to import · {seconds(clip.durationMs)} selected</output>
        <button type="button" data-signal="cyan" className={appControl+" box-signal-control"} disabled={!validCount||busy} onClick={()=>void apply()}>{busy?"Importing…":`Import ${clip.indices.length} ${clip.indices.length===1?"frame":"frames"}`}</button>
      </fieldset>:!error&&<p role="status" className="text-sm">Reading GIF…</p>}
      {error&&<p role="alert" className="text-sm text-amber-200">{error}</p>}
    </section>
  </div>,document.body);
}
