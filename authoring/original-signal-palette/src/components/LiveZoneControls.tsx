import React,{useState} from "react";
import type {FrameSource,ZoneSettings} from "../types";
import {evenlySample,fitLiveZone,nearestSourceBoundary,sourceBoundaries,sourceFrameRange,trimSourceRange} from "../utils/liveZoneOptics";

type Props={key?:string;settings:ZoneSettings;sources:Record<string,FrameSource>;onChange:(next:ZoneSettings)=>void;onImportGif?:()=>void;compact?:boolean};
const inputClass="min-w-0 w-full rounded-md border border-[#262626] bg-black px-2 py-1.5 [color-scheme:dark]";
const buttonClass="rounded-md border border-[#262626] px-2 py-1.5 text-sm hover:bg-[#191919]";
const opticsColor={cyan:"accent-[#00f0ff] text-[#00f0ff]",magenta:"accent-[#ff007f] text-[#ff007f]",amber:"accent-[#ffb500] text-[#ffb500]"};
type NumericProps={label:string;value:number;min:number;max:number;step:number;rangeMax?:number;color?:keyof typeof opticsColor;onCommit:(v:number)=>void};
function Numeric({label,value,min,max,step,rangeMax,color="cyan",onCommit}:NumericProps){
  // Keep incomplete decimals or a minus sign local while typing; Tab or Enter applies the exact value.
  const [text,setText]=useState<string|null>(null);
  return <label className="grid min-w-0 gap-1 text-xs text-stone-300">{label}<input type="number" aria-label={label} inputMode="decimal" className={rangeMax!==undefined?`${inputClass} ${opticsColor[color]}`:inputClass} value={text??value} min={min} max={max} step={step}
    onChange={e=>setText(e.currentTarget.value)}
    onBlur={()=>{const n=Number(text);if(text!==null&&text.trim()!==""&&Number.isFinite(n))onCommit(Math.max(min,Math.min(max,n)));setText(null)}}
    onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()}if(e.key==="Escape")setText(null)}} />
    {rangeMax!==undefined&&<input type="range" aria-label={label+" slider"} min={min} max={Math.max(value,rangeMax)} step={step} value={value}
      onChange={e=>onCommit(Number(e.currentTarget.value))} className={`h-4 min-w-0 w-full ${opticsColor[color]}`}/>}
  </label>;
}

export function LiveZoneControls(props:Props){return <ZonePane key={props.settings.zoneId} {...props}/>;}
function ZonePane({settings:s,sources,onChange,onImportGif,compact=false}:Props){
  const [mode,setMode]=useState<"auto"|"manual">("auto");
  // Range is transient UI context; actual selected pose indices travel with project JSON.
  const [trim,setTrim]=useState<{sourceId:string;lo:number;hi:number}|null>(null);
  const src=s.sourceId?sources[s.sourceId]:undefined;
  const length=src?.frames.length??0;
  const existing=s.selectedFrameIndices?.filter(n=>Number.isInteger(n)&&n>=0&&n<length)??[];
  const [lo,hi]=trimSourceRange(trim?.sourceId===src?.id?trim?.lo??0:existing.length?Math.min(...existing):0,
    trim?.sourceId===src?.id?trim?.hi??length-1:existing.length?Math.max(...existing):length-1,length);
  const t=sourceBoundaries(src?.frameDelaysMs,length);
  const pitch=s.slitPitchMm&&s.slitPitchMm>Math.max(.1,s.windowWidth)*1.05?s.slitPitchMm:s.frameCount*Math.max(.1,s.windowWidth);
  const chooseRange=(first:number,last:number)=>{
    if(!src)return;
    const [a,b]=trimSourceRange(first,last,length);
    setTrim({sourceId:src.id,lo:a,hi:b});
    const opt=mode==="auto"&&length>1?fitLiveZone(pitch,Math.min(s.frameCount,b-a+1),s.windowWidth,"auto"):null;
    onChange({...s,...opt,selectedFrameIndices:sourceFrameRange(a,b,opt?.frameCount??s.frameCount,length)});
  };
  const tune=(p:number,n:number,w:number,fit=mode,keep:"width"|"count"="width")=>{
    const next=fitLiveZone(p,n,w,fit,keep);
    const count=next.frameCount;
    const unchanged=count===s.frameCount;
    const authored=existing.some((v,i)=>i>0&&v<existing[i-1]); // Preserve reverse/ping-pong arrangements.
    const indices=unchanged?s.selectedFrameIndices:authored?evenlySample(existing,count):sourceFrameRange(lo,hi,count,length);
    onChange({...s,...next,...(length?{selectedFrameIndices:indices}:{})});
  };
  const angle=(v:number)=>{const a=v*Math.PI/180;onChange({...s,revealDirection:{angle:v,dx:Math.cos(a),dy:Math.sin(a)}})};
  return <section aria-label="Live zone optics" className="grid gap-3 rounded-lg border border-[#262626] bg-[#0c0c0c] p-3 font-mono text-sm text-stone-100">
    {!compact&&<div className="flex flex-wrap items-center justify-between gap-2">
      <strong>Zone optics</strong><span className="truncate text-xs text-cyan-200">{s.zoneName}</span>
    </div>}
    {compact&&<div className="flex min-w-0 items-center gap-2 text-xs text-stone-200">
      {src?.frames[existing[0]??0]&&<img className="h-10 w-12 rounded bg-black object-contain" src={src.frames[existing[0]??0]} alt="First source frame"/>}
      <div className="min-w-0"><div className="text-cyan-200"><span className="text-[#ff007f]">{s.frameCount} frames</span> · <span className="text-[#ffb500]">{Number(pitch.toFixed(2))} mm pitch</span> · {s.revealDirection.angle}°</div>
        <div className="truncate" title={src?.name}>{src?.name??"No source assigned"}</div></div>
    </div>}
    <div className="flex flex-wrap gap-1.5" aria-label="Fit mode">
      <button type="button" className={buttonClass} aria-pressed={mode==="auto"} onClick={()=>{setMode("auto");tune(pitch,s.frameCount,s.windowWidth,"auto")}}>Auto fit</button>
      <button type="button" className={buttonClass} aria-pressed={mode==="manual"} onClick={()=>setMode("manual")}>Manual fit</button>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <Numeric label="Reveal angle (°)" value={s.revealDirection.angle} min={-180} max={360} step={1} rangeMax={360} onCommit={angle}/>
      <Numeric color="amber" label="Slit spacing (mm)" value={Number(pitch.toFixed(3))} min={.2} max={200} step={.05} rangeMax={18} onCommit={p=>tune(p,s.frameCount,s.windowWidth)}/>
      <Numeric label="Slit width (mm)" value={Number(s.windowWidth.toFixed(3))} min={.08} max={200} step={.01} rangeMax={Math.max(.1,pitch*.92)} onCommit={w=>{setMode("manual");tune(pitch,s.frameCount,w,"manual")}}/>
      <Numeric color="magenta" label="Optical frames" value={s.frameCount} min={1} max={32} step={1} rangeMax={32} onCommit={n=>tune(pitch,n,s.windowWidth,mode,"count")}/>
    </div>
    <p className={`text-xs leading-relaxed text-stone-400 ${compact?"hidden md:block":""}`}>{mode==="auto"?"Auto uses about 88% of each frame strip for the opening. Editing width switches to Manual.":"Widening a slit lowers the frame count if needed. Asking for more frames increases spacing to keep your opening."}</p>
    <label className="grid gap-1 text-xs text-stone-300">Animation source<select className={inputClass} value={src?.id??""} onChange={e=>{
      const id=e.target.value, next=sources[id];setTrim(null);
      const result=next&&next.frames.length>1&&mode==="auto"?fitLiveZone(pitch,Math.min(s.frameCount,next.frames.length),s.windowWidth,"auto"):null;
      onChange({...s,...result,sourceId:next?.id??null,selectedFrameIndices:next?sourceFrameRange(0,next.frames.length-1,result?.frameCount??s.frameCount,next.frames.length):undefined});
    }}><option value="">No source</option>{Object.values(sources).filter(a=>a.frames.length).map(a=><option key={a.id} value={a.id}>{a.name} · {a.frames.length} {a.frames.length===1?"frame":"frames"}</option>)}</select></label>
    {onImportGif&&<button type="button" className={buttonClass} onClick={onImportGif}>Import image or GIF</button>}
    {length>0&&<div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2">
        <Numeric label="Start source frame" value={lo+1} min={1} max={hi+1} step={1} onCommit={v=>chooseRange(v-1,hi)}/>
        <Numeric label="End source frame" value={hi+1} min={lo+1} max={length} step={1} onCommit={v=>chooseRange(lo,v-1)}/>
        {t&&<>
          <Numeric label="Start time (s)" value={t[lo]/1000} min={0} max={t[hi]/1000} step={.001} onCommit={v=>chooseRange(nearestSourceBoundary(t,v*1000),hi)}/>
          <Numeric label="Clip length (s)" value={(t[hi+1]-t[lo])/1000} min={(t[lo+1]-t[lo])/1000} max={(t[length]-t[lo])/1000} step={.001} onCommit={v=>chooseRange(lo,nearestSourceBoundary(t,t[lo]+v*1000)-1)}/>
        </>}
      </div>
      {t&&<p className="text-xs text-stone-400">{((t[hi+1]-t[lo])/1000).toFixed(3)} s selected of {(t[length]/1000).toFixed(3)} s. GIF timing sets the trim, not the speed of the viewer’s movement.</p>}
    </div>}
  </section>;
}
