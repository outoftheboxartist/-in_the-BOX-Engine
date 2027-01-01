import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Eraser, Route, Plus, Copy, Trash2, Download, Hand, X, ChevronDown, ImagePlus } from "lucide-react";
import { clearConnectedColor } from "../utils/drawingBackground";
import { anchorDrawingZoom, constrainDrawingPan, detailBrushWidth, DRAWING_RASTER, POSE_PNG_LIMIT } from "../utils/drawingViewport";
import { encodeViewpointGif } from "../utils/viewpointGif";
import { GifTrimDialog } from "./GifTrimDialog";
import type {FrameSource} from "../types";
import { isGifFile, loadFilesToFrameSource, loadImageElement } from "../utils/gifSampler";

export type ViewpointDrawing = { layer: "front" | "back"; frames: string[] };
type Point = { x: number; y: number };
type Tool = "brush" | "eraser" | "path" | "background" | "pan";
type Props = {
  width: number;
  height: number;
  background?: string;
  zoneName?:string;
  initial?: ViewpointDrawing;
  onApply: (drawing: ViewpointDrawing) => void;
  onClose: () => void;
};
const MAX_POSES = 24;
const buttonBase = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border bg-[#0b0b0b] px-2.5 py-1.5 text-xs font-semibold focus-visible:ring-2 disabled:opacity-40";
const control = `${buttonBase} border-[#303030] text-neutral-100 hover:border-[#00f0ff] focus-visible:ring-[#00f0ff] aria-pressed:border-[#00f0ff] aria-pressed:bg-[#00f0ff]/10 aria-pressed:text-[#00f0ff]`;
const poseControl = `${buttonBase} border-[#ff007f]/40 text-[#ff68b4] hover:border-[#ff007f] focus-visible:ring-[#ff007f] aria-pressed:border-[#ff007f] aria-pressed:bg-[#ff007f]/15 aria-pressed:text-[#ff9bcd]`;
const pathControl = `${buttonBase} border-[#ffc300]/40 text-[#ffc300] hover:border-[#ffc300] focus-visible:ring-[#ffc300] aria-pressed:border-[#ffc300] aria-pressed:bg-[#ffc300]/15`;
const guideControl = `${buttonBase} border-[#a78bfa]/35 text-[#c4b5fd] hover:border-[#a78bfa] focus-visible:ring-[#a78bfa] aria-pressed:border-[#a78bfa] aria-pressed:bg-[#a78bfa]/15`;
function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
function encodePose(source:HTMLCanvasElement){
  let png=source.toDataURL("image/png");
  if(png.length<=POSE_PNG_LIMIT)return png;
  // Safely fit complex images inside the existing project file import limit.
  for(let scale=.8;scale>.1;scale*=.8){
    const smaller=createCanvas(Math.max(1,Math.round(source.width*scale)),Math.max(1,Math.round(source.height*scale)));
    smaller.getContext("2d")?.drawImage(source,0,0,smaller.width,smaller.height);
    png=smaller.toDataURL("image/png");
    if(png.length<=POSE_PNG_LIMIT)return png;
  }
  return png;
}
export function sampleMotionPath(points: Point[], frameCount: number): Point[] {
  if (!points.length || frameCount <= 0) return [];
  const distances = [0];
  for (let i = 1; i < points.length; i++) distances[i] = distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const length = distances[distances.length - 1];
  if (length === 0) return Array.from({ length: frameCount }, () => ({ ...points[0] }));
  let j = 1;
  return Array.from({ length: frameCount }, (_, i) => {
    const d = (i * length) / Math.max(1, frameCount - 1);
    while (j < distances.length - 1 && distances[j] < d) j++;
    const t = (d - distances[j - 1]) / ((distances[j] - distances[j - 1]) || 1);
    return { x: points[j - 1].x + (points[j].x - points[j - 1].x) * t, y: points[j - 1].y + (points[j].y - points[j - 1].y) * t };
  });
}
export default function ViewpointDraw({ width, height, initial, background, onApply, onClose, zoneName }: Props) {
  const scale = DRAWING_RASTER / Math.max(1, width, height);
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  const [frames, setFrames] = useState<string[]>(initial?.frames.length ? initial.frames.slice() : [""]);
  const [showGuide,setShowGuide]=useState(true);
  const [layer, setLayer] = useState(initial?.layer ?? "back");
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("brush");
  const [color, setColor] = useState("#00e5ff");
  const [size, setSize] = useState(6);
  const [showSize, setShowSize] = useState(false);
  const [count, setCount] = useState(4);
  const [path, setPath] = useState<Point[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [zoom,setZoom]=useState(1);
  const [pan,setPan]=useState({x:0,y:0});
  const [tolerance,setTolerance]=useState(12);
  const [applyAll,setApplyAll]=useState(false);

  const viewport=useRef<HTMLDivElement>(null);
  const panning=useRef<{id:number;x:number;y:number;start:Point}|null>(null);
  const pinch=useRef<{points:Map<number,Point>;distance:number;zoom:number;pan:Point;center:Point}|null>(null);
  const [loaded,setLoaded]=useState(false);
  const [trimFile,setTrimFile]=useState<File|null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pathCanvas = useRef<HTMLCanvasElement>(null);
  const stillFile = useRef<HTMLInputElement>(null);
  const gifFile = useRef<HTMLInputElement>(null);
  const sequenceFiles = useRef<HTMLInputElement>(null);
  const drawing = useRef<{ id:number; last: Point; points: Point[]; priorPath:Point[] } | null>(null);
  const committedImage=useRef<HTMLImageElement|null>(null);
  const restorePose=()=>{
    const ctx=canvas.current?.getContext("2d");
    if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    const source=committedImage.current;
    if(source)ctx.drawImage(source,0,0,w,h);
  };
  const [undo, setUndo] = useState<string[][]>([]);
  function replace(next: string[], nextIndex = index) {
    setUndo(old => [...old.slice(-11), frames]);
    setFrames(next);
    setIndex(Math.max(0, Math.min(nextIndex, next.length - 1)));
  }
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let ignore = false;
    committedImage.current=null;
    ctx.clearRect(0, 0, w, h);
    const src = frames[index];
    setLoaded(!src);
    if (src) loadImageElement(src).then(img => {
      if (!ignore) {committedImage.current=img;ctx.drawImage(img, 0, 0, w, h);setLoaded(true);}
    }).catch(() => { if (!ignore) {setStatus("Could not load this pose.");setLoaded(true);} });
    return () => { ignore = true; };
  }, [frames, index, w, h]);
  useEffect(() => {
    const ctx = pathCanvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!path.length) return;
    ctx.strokeStyle = "#ffc300";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    path.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffc300";
    for (const p of [path[0], path[path.length - 1]]) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }, [path, w, h]);
  function position(e: {clientX:number;clientY:number}): Point {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(w, (e.clientX - rect.left) * w / rect.width)), y: Math.max(0, Math.min(h, (e.clientY - rect.top) * h / rect.height)) };
  }
  function paint(a: Point, b: Point) {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = detailBrushWidth(size,Math.max(w,h),zoom);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath();
    if (a.x === b.x && a.y === b.y) { ctx.arc(a.x, a.y, ctx.lineWidth / 2, 0, 2 * Math.PI); ctx.fill(); }
    else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
  }
  function changeZoom(next:number, at?:Point, originalZoom=zoom, originalPan=pan, origin=at) {
    const z=Math.max(1,Math.min(24,next));
    const center={x:0,y:0};
    setZoom(z);
    setPan(limitPan(anchorDrawingZoom(originalPan,originalZoom,z,origin??center,at??center),z));
  }
  function limitPan(p:Point,z=zoom){
    return constrainDrawingPan(p,viewport.current?.clientWidth??0,viewport.current?.clientHeight??0,z);
  }
  function viewportPoint(e:PointerEvent):Point {
    const rect=viewport.current!.getBoundingClientRect();
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2};
  }
  async function removeBackground(p:Point){
    const output=createCanvas(w,h), ctx=output.getContext("2d",{willReadFrequently:true});
    if(!ctx)return;
    setBusy(true);
    try{
      let removed=0;
      const result=await Promise.all(frames.map(async(src,i)=>{
        if(!src||(!applyAll&&i!==index))return src;
        const image=await loadImageElement(src);
        ctx.clearRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
        const pixels=ctx.getImageData(0,0,w,h);
        const n=clearConnectedColor(pixels.data,w,h,Math.min(w-1,p.x),Math.min(h-1,p.y),tolerance);
        if(!n)return src;
        removed+=n;
        ctx.putImageData(pixels,0,0);
        return encodePose(output);
      }));
      if(removed)replace(result);
      setStatus(removed?"Background made transparent. Undo restores it.":"No opaque pixels at that point.");
    }catch{setStatus("Could not remove the selected background.");}
    finally{setBusy(false);}
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (busy || !loaded || (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1)) return;
    if(e.pointerType==="touch"){
      const p=viewportPoint(e);
      if(!pinch.current)pinch.current={points:new Map(),distance:0,zoom,pan,center:p};
      const g=pinch.current;
      if(g.points.size>=2)return;
      g.points.set(e.pointerId,p);
      e.currentTarget.setPointerCapture(e.pointerId);
      if(g.points.size===2){
        const [a,b]=[...g.points.values()];
        g.distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));g.center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};g.zoom=zoom;g.pan=pan;
        if(drawing.current){
          if(tool==="path")setPath(drawing.current.priorPath);
          else restorePose();
          drawing.current=null;
        }
        panning.current=null;return;
      }
    }
    if(drawing.current||panning.current)return;
    if(tool==="pan"||e.button===1){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);panning.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:pan};return;}
    const rect=canvas.current!.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return;
    if(tool==="background")return;
    const p = position(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = {id: e.pointerId, last: p, points: [p],priorPath:path};
    if (tool === "path") setPath([p]); else paint(p, p);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g=pinch.current;
    if(g?.points.has(e.pointerId)){
      g.points.set(e.pointerId,viewportPoint(e));
      if(g.distance){
        if(g.points.size===2){const [a,b]=[...g.points.values()];changeZoom(g.zoom*Math.hypot(a.x-b.x,a.y-b.y)/g.distance,{x:(a.x+b.x)/2,y:(a.y+b.y)/2},g.zoom,g.pan,g.center);}
        return;
      }
    }
    const panningNow=panning.current;
    if(panningNow?.id===e.pointerId){setPan(limitPan({x:panningNow.start.x+e.clientX-panningNow.x,y:panningNow.start.y+e.clientY-panningNow.y}));return;}
    const d = drawing.current;
    if (!d || d.id !== e.pointerId) return;
    const coalesced=e.nativeEvent.getCoalescedEvents?.();
    const samples=coalesced?.length?coalesced:[e.nativeEvent];
    for(const sample of samples){
      const p=position(sample);
      if(Math.hypot(d.last.x-p.x,d.last.y-p.y)<Math.max(.25,1.45/zoom))continue;
      if(tool==="path")d.points.push(p);
      else paint(d.last,p);
      d.last=p;
    }
    if(tool==="path")setPath(d.points.slice());
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const g=pinch.current;
    if(g?.points.has(e.pointerId)){
      g.points.delete(e.pointerId);
      if(!g.points.size)pinch.current=null;
      if(g.distance)return;
    }
    if(panning.current?.id===e.pointerId){panning.current=null;return;}
    const finished=e.type==="pointerup";
    if(tool==="background"&&finished&&!busy&&loaded&&e.button===0){
      const rect=canvas.current!.getBoundingClientRect();
      if(e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom)void removeBackground(position(e));
      return;
    }
    const d=drawing.current;
    if(d?.id!==e.pointerId)return;
    if(finished)move(e);
    drawing.current=null;
    if(!finished){
      if(tool==="path")setPath(d.priorPath);
      else restorePose();
      return;
    }
    if(tool!=="path"&&canvas.current)replace(frames.map((f,i)=>i===index?encodePose(canvas.current!):f));
  }
  function generate() {
    if (path.length < 2) return;
    const source = canvas.current;
    if (!source) return;
    const output = createCanvas(w,h), ctx = output.getContext("2d");
    if (!ctx) return;
    const origin = path[0];
    const poses = sampleMotionPath(path, count).map(p => {
      ctx.clearRect(0,0,w,h);
      if (frames[index]) ctx.drawImage(source,p.x-origin.x,p.y-origin.y);
      else { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x,p.y,Math.max(3,size * w/500),0,Math.PI*2); ctx.fill(); }
      return encodePose(output);
    });
    replace(poses,0);
    setStatus(`Created ${poses.length} poses. Undo restores the previous sequence.`);
    setPath([]);
    setTool("brush");
  }
  async function importPoses(files: File[] | FrameSource, mode: "pose" | "sequence") {
    setBusy(true); setStatus("");
    try {
      const source = Array.isArray(files)?await loadFilesToFrameSource(files):files;
      const chosen = source.frames.length > MAX_POSES
        ? Array.from({length:MAX_POSES}, (_, i) => source.frames[Math.round(i*(source.frames.length-1)/(MAX_POSES-1))])
        : source.frames;
      const output = createCanvas(w,h), ctx = output.getContext("2d");
      if (!ctx) throw new Error("Drawing canvas unavailable");
      const normalized: string[] = [];
      for (const src of chosen) {
        const img = await loadImageElement(src);
        const ratio = Math.min(w / img.width, h / img.height);
        const dw = img.width * ratio, dh = img.height * ratio;
        ctx.clearRect(0,0,w,h); ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
        normalized.push(encodePose(output));
      }
      if(mode==="pose"){
        replace(frames.map((src,i)=>i===index?normalized[0]:src));
        setStatus(frames[index] ? "Replaced the image in this pose. Undo restores it." : "Image added to this pose.");
        return;
      }
      replace(normalized,0);setPath([]);
      setStatus(`Imported ${normalized.length}${chosen.length < source.frames.length ? ` of ${source.frames.length}` : ""} poses. Undo restores the previous sequence.`);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not import these frames."); }
    finally { setBusy(false); }
  }
  function readImport(input: HTMLInputElement, mode: "pose" | "sequence") {
    const files=Array.from(input.files??[]);
    input.value="";
    if(files.length===1&&isGifFile(files[0])){setTrimFile(files[0]);return;}
    if(files.length)void importPoses(files,mode);
  }
  async function downloadGif() {
    setBusy(true); setStatus("");
    try {
      const factor = 320 / Math.max(w,h);
      const output = createCanvas(Math.max(1, Math.round(w*factor)), Math.max(1, Math.round(h*factor)));
      const ctx = output.getContext("2d", {willReadFrequently:true});
      if (!ctx) throw new Error("Drawing canvas unavailable");
      const images: Uint8ClampedArray[] = [];
      for (const frame of frames) {
        ctx.clearRect(0,0,output.width,output.height);
        if (frame) ctx.drawImage(await loadImageElement(frame),0,0,output.width,output.height);
        images.push(ctx.getImageData(0,0,output.width,output.height).data);
      }
      const encoded = encodeViewpointGif(output.width,output.height,images);
      const url = URL.createObjectURL(new Blob([encoded.buffer as ArrayBuffer], {type:"image/gif"}));
      const link = document.createElement("a");
      link.href = url; link.download = "inthebox-drawn-poses.gif"; link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus("GIF preview downloaded. Your editable poses are unchanged.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "GIF export failed."); }
    finally {setBusy(false);}
  }
  return createPortal(<>
    {trimFile&&<GifTrimDialog file={trimFile} onCancel={()=>setTrimFile(null)} onImport={async source=>{await importPoses(source,"sequence");setTrimFile(null);}}/>}
    <section role="dialog" aria-modal="true" aria-labelledby="viewpoint-draw-title" onKeyDown={(e:KeyboardEvent<HTMLElement>)=>{if(e.key === "Escape"){e.stopPropagation();onClose();} if(e.key === "Tab"){const focusable:HTMLElement[]=Array.from<HTMLElement>(e.currentTarget.querySelectorAll("button:not(:disabled), input:not([type=file]):not(:disabled)")).filter(el=>el.getClientRects().length>0);const first=focusable[0], last=focusable[focusable.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first?.focus();}}}} className="pointer-events-auto fixed inset-0 z-[150] grid place-items-center bg-black/75 p-2 sm:p-5">
    <div className="max-h-full w-full max-w-[720px] overflow-y-auto rounded-xl border border-[#303030] bg-[#0c0c0c] p-3 font-mono text-neutral-100 shadow-2xl sm:p-5">
      <header className="mb-2 flex items-center justify-between">
        <h2 id="viewpoint-draw-title" className="text-lg font-semibold text-[#00f0ff]">{zoneName?`Frame artwork: ${zoneName}`:"Draw from Here"}</h2>
        <button autoFocus className={control} title="Close" aria-label="Close drawing studio" onClick={onClose}><X size={16}/></button>
      </header>
      <fieldset disabled={busy} className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-neutral-400">{zoneName?"Rear artwork · inside this zone only":"Layer"}</span>
          {!zoneName&&(["back","front"] as const).map(l => <button key={l} className={control} aria-pressed={layer === l} onClick={() => setLayer(l)}>{l === "back" ? "Back artwork" : "Front ink"}</button>)}
          {background&&<button type="button" className={guideControl} aria-pressed={showGuide} onClick={()=>setShowGuide(v=>!v)}>Artwork guide</button>}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Drawing tools">
          <button className={`${control} w-10 shrink-0 px-0`} aria-label="Add image" title="Add image to this pose" onClick={()=>stillFile.current?.click()}><ImagePlus size={17} aria-hidden="true"/></button>
          <button className={`${control} shrink-0`} title="Import GIF frames as the pose sequence" onClick={()=>gifFile.current?.click()}>Add GIF</button>
          <div className="flex min-w-0">
            <button className={`${control} min-w-0 flex-1 rounded-r-none px-2.5`} aria-pressed={tool==="brush"} onClick={()=>setTool("brush")}>Brush</button>
            <button className={`${control} shrink-0 rounded-l-none border-l-0 px-2`} aria-label="Brush size" aria-expanded={showSize} aria-controls="viewpoint-brush-size" onClick={()=>setShowSize(v=>!v)}><ChevronDown size={14} className={showSize?"rotate-180":""}/></button>
          </div>
          <input ref={stillFile} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={e=>readImport(e.currentTarget,"pose")}/>
          <input ref={gifFile} type="file" accept="image/gif,.gif" className="hidden" onChange={e=>readImport(e.currentTarget,"sequence")}/>
          <input ref={sequenceFiles} type="file" multiple accept="image/png,image/webp,image/jpeg" className="hidden" onChange={e=>readImport(e.currentTarget,"sequence")}/>
        </div>
        <div id="viewpoint-brush-size" hidden={!showSize} className="rounded-md border border-[#303030] bg-[#0b0b0b] px-3 py-2">
          <label className="flex min-h-6 items-center gap-2 text-xs"><span>Brush size</span><input type="range" min=".25" step=".25" max="24" value={size} onChange={e=>setSize(+e.target.value)} className="min-w-0 flex-1 accent-[#ff007f]"/><output className="min-w-9 text-right tabular-nums">{size}</output></label>
        </div>
        <p className="text-xs text-neutral-300">{layer === "front" ? "Front ink colors the solid mask; it does not close the slits." : tool === "path" ? "Draw a path from the center of your sketch. Generate poses translates the current pose along it, replacing this sequence." : "Sketch each pose here. The original poses stay editable after projection."}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button className={control} aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")}><Eraser size={14}/> Erase</button>
          <button className={pathControl} aria-pressed={tool === "path"} onClick={() => setTool("path")}><Route size={14}/> Motion path</button>
          <label className="flex items-center gap-1 text-xs">Ink <input type="color" value={color} onChange={e=>setColor(e.target.value)} className="h-8 w-8 cursor-pointer rounded"/></label>
          <button className={control} disabled={!undo.length} onClick={() => {
            const last = undo[undo.length - 1]; if (!last) return; setFrames(last); setUndo(undo.slice(0,-1)); setIndex(Math.min(index,last.length-1));
          }}>Undo</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex min-h-10 items-center gap-2 text-xs">Detail zoom <input aria-label="Detail zoom" type="range" min="1" max="24" step=".25" value={zoom} onChange={e=>changeZoom(Number(e.target.value))} className="w-24 accent-[#00f0ff]"/><output>{zoom.toFixed(zoom%1===0?0:2)}×</output></label>
          <button className={control} onClick={()=>{setZoom(1);setPan({x:0,y:0});}}>Fit</button>
          <button className={control} aria-pressed={tool==="pan"} onClick={()=>setTool(tool==="pan"?"brush":"pan")}><Hand size={14}/> Pan</button>
          <button className={guideControl} aria-pressed={tool==="background"} disabled={!frames[index]} onClick={()=>setTool(tool==="background"?"brush":"background")}>Remove background</button>
          <button className={guideControl} disabled={!frames[index]} onClick={async()=>{
            try{
              const source=canvas.current;if(!source)return;
              const url=new URL("./first-step/lines.js",window.location.href).href;
              const mod=await import(/* @vite-ignore */ url);
              mod.toneDialog(source,(output:HTMLCanvasElement)=>{replace(frames.map((v,i)=>i===index?encodePose(output):v));setTool("brush");setStatus("Vertical halftone applied. Undo restores the original pose.");});
            }catch{setStatus("The halftone controls could not open.");}
          }}>Vertical halftone</button>
        </div>
        {tool==="background"&&<div className="flex flex-wrap items-center gap-2 text-xs"><span>Tap the background color to make it transparent.</span><label>Tolerance <input type="range" aria-label="Background color tolerance" min="0" max="100" value={tolerance} onChange={e=>setTolerance(+e.target.value)} className="w-20 align-middle"/></label>{frames.length>1&&<label><input type="checkbox" checked={applyAll} onChange={e=>setApplyAll(e.target.checked)}/> All poses</label>}</div>}
        <p className="text-xs text-neutral-400">{tool==="pan"?"Drag anywhere to pan. Tap Brush to draw again.":"Two fingers to pan or pinch. Zoom in for finer strokes."}</p>
        <div ref={viewport} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
          className={`relative mx-auto touch-none overflow-hidden rounded-md border border-[#00f0ff]/35 bg-[#101114] ${tool==="pan"?"cursor-grab active:cursor-grabbing":"cursor-crosshair"}`} style={{aspectRatio:`${w}/${h}`,width:`min(100%, ${Math.min(620,440*w/h)}px, ${Math.round(48*w/h)}dvh)`}}>
          <div className="pointer-events-none absolute inset-0 bg-[#040404]" style={{transform:`translate(${pan.x}px,${pan.y}px) scale(${zoom})`}}>
          {showGuide&&background && <img src={background} alt="" className="pointer-events-none absolute inset-0 h-full w-full opacity-50"/>}
          <canvas ref={canvas} width={w} height={h} className="pointer-events-none absolute inset-0 h-full w-full" aria-label="Draw pose" />
          <canvas ref={pathCanvas} width={w} height={h} className={`pointer-events-none absolute inset-0 h-full w-full ${tool === "path" ? "" : "hidden"}`}/>
          </div>
        </div>
        {tool === "path" && <div className="flex items-center gap-2 text-xs">
          <label>Poses <input className="ml-1 w-14 rounded border border-[#ffc300]/35 bg-black p-1" type="number" min={2} max={MAX_POSES} value={count} onChange={e=>setCount(Math.min(MAX_POSES,Math.max(2,Math.round(Number(e.target.value)||2))))}/></label>
          <button className={pathControl} disabled={path.length < 2} onClick={generate}>Generate poses</button>
          <button className={pathControl} disabled={!path.length} onClick={()=>setPath([])}>Reset path</button>
        </div>}
        <p className="text-xs text-neutral-400">{zoneName?"Poses are clipped to this zone and sampled across its existing frame count.":"Saving pins this view. Multiple poses are linked to stops in Paths."}</p>
        <div className="flex items-center gap-1 overflow-x-auto pb-1" aria-label="Pose sequence">
          {frames.map((src,i)=><button key={i} className={`${poseControl} min-w-10 shrink-0`} aria-label={`Pose ${i+1}`} aria-pressed={index===i} onClick={()=>{setIndex(i);setPath([]);}}>
            {src&&<img src={src} alt="" className="h-7 w-8 object-contain"/>}{i+1}
          </button>)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button className={poseControl} disabled={frames.length>=MAX_POSES} onClick={()=>replace([...frames.slice(0,index+1),"",...frames.slice(index+1)],index+1)}><Plus size={14}/> Pose</button>
          <button className={poseControl} disabled={frames.length>=MAX_POSES} onClick={()=>replace([...frames.slice(0,index+1),frames[index],...frames.slice(index+1)],index+1)}><Copy size={14}/> Duplicate</button>
          <button className={poseControl} disabled={frames.length===1 && !frames[0]} onClick={()=>replace(frames.length===1 ? [""] : frames.filter((_,i)=>i!==index))}><Trash2 size={14}/> Delete pose</button>
          <button className={control} onClick={()=>sequenceFiles.current?.click()}>Import image sequence</button>
          <button className={control} disabled={!frames.some(Boolean)} onClick={()=>void downloadGif()}><Download size={14}/> Export GIF</button>
          <button className={`${buttonBase} ml-auto border-[#ff007f] !bg-[#ff007f] text-black hover:!bg-[#ff55a9] focus-visible:ring-[#ff007f]`} disabled={!frames.some(Boolean)} onClick={()=>{
            const blank=createCanvas(w,h).toDataURL("image/png");
            onApply({layer,frames:frames.map(f=>f||blank)});
          }}>Save drawing</button>
        </div>
      </fieldset>
      <p role="status" className="mt-1 text-xs text-[#00f0ff]">{busy ? "Working on poses…" : status}</p>
    </div>
  </section></>, document.body);
}
