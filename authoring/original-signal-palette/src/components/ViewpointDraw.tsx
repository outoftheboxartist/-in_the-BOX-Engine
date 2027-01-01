import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Brush, Eraser, Route, Plus, Copy, Trash2, Upload, Download, X } from "lucide-react";
import { encodeViewpointGif } from "../utils/viewpointGif";
import { loadFilesToFrameSource, loadImageElement } from "../utils/gifSampler";

export type ViewpointDrawing = { layer: "front" | "back"; frames: string[] };
type Point = { x: number; y: number };
type Tool = "brush" | "eraser" | "path";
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
  const scale = 768 / Math.max(1, width, height);
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  const [frames, setFrames] = useState<string[]>(initial?.frames.length ? initial.frames.slice() : [""]);
  const [showGuide,setShowGuide]=useState(true);
  const [layer, setLayer] = useState(initial?.layer ?? "back");
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("brush");
  const [color, setColor] = useState("#00e5ff");
  const [size, setSize] = useState(6);
  const [count, setCount] = useState(4);
  const [path, setPath] = useState<Point[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const pathCanvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const drawing = useRef<{ id:number; last: Point; points: Point[] } | null>(null);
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
    ctx.clearRect(0, 0, w, h);
    const src = frames[index];
    if (src) loadImageElement(src).then(img => {
      if (!ignore) ctx.drawImage(img, 0, 0, w, h);
    }).catch(() => { if (!ignore) setStatus("Could not load this pose."); });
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
  function position(e: PointerEvent<HTMLCanvasElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(w, (e.clientX - rect.left) * w / rect.width)), y: Math.max(0, Math.min(h, (e.clientY - rect.top) * h / rect.height)) };
  }
  function paint(a: Point, b: Point) {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = size * Math.max(w, h) / 500;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath();
    if (a.x === b.x && a.y === b.y) { ctx.arc(a.x, a.y, ctx.lineWidth / 2, 0, 2 * Math.PI); ctx.fill(); }
    else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.restore();
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (busy || drawing.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const p = position(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = {id: e.pointerId, last: p, points: [p]};
    if (tool === "path") setPath([p]); else paint(p, p);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = drawing.current;
    if (!d || d.id !== e.pointerId) return;
    const p = position(e);
    if (Math.hypot(d.last.x-p.x, d.last.y-p.y) < 0.75) return;
    if (tool === "path") { d.points.push(p); setPath(d.points.slice()); }
    else paint(d.last, p);
    d.last = p;
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current?.id !== e.pointerId) return;
    move(e);
    drawing.current = null;
    if (tool !== "path" && canvas.current) replace(frames.map((f, i) => i === index ? canvas.current!.toDataURL("image/png") : f));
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
      return output.toDataURL("image/png");
    });
    replace(poses,0);
    setStatus(`Created ${poses.length} poses. Undo restores the previous sequence.`);
    setPath([]);
    setTool("brush");
  }
  async function importPoses(files: FileList) {
    setBusy(true); setStatus("");
    try {
      const source = await loadFilesToFrameSource(files);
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
        normalized.push(output.toDataURL("image/png"));
      }
      replace(normalized,0);
      setStatus(`Imported ${normalized.length}${chosen.length < source.frames.length ? ` of ${source.frames.length}` : ""} poses. Undo restores the previous sequence.`);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not import these frames."); }
    finally { setBusy(false); if (file.current) file.current.value = ""; }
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
  return <section role="dialog" aria-modal="true" aria-labelledby="viewpoint-draw-title" onKeyDown={(e:KeyboardEvent<HTMLElement>)=>{if(e.key === "Escape"){e.stopPropagation();onClose();} if(e.key === "Tab"){const focusable:HTMLElement[]=Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input:not([type=file]):not(:disabled)"));const first=focusable[0], last=focusable[focusable.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first?.focus();}}}} className="pointer-events-auto fixed inset-0 z-[150] grid place-items-center bg-black/75 p-2 sm:p-5">
    <div className="max-h-full w-full max-w-[720px] overflow-y-auto rounded-xl border border-[#303030] bg-[#0c0c0c] p-3 font-mono text-neutral-100 shadow-2xl sm:p-5">
      <header className="mb-2 flex items-center justify-between">
        <h2 id="viewpoint-draw-title" className="text-lg font-semibold text-[#00f0ff]">{zoneName?`Frame artwork: ${zoneName}`:"Draw from Here"}</h2>
        <button autoFocus className={control} title="Close" aria-label="Close drawing studio" onClick={onClose}><X size={16}/></button>
      </header>
      <fieldset disabled={busy} className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-neutral-400">{zoneName?"Rear artwork · inside this zone only":"Layer"}</span>
          {!zoneName&&(["back","front"] as const).map(l => <button key={l} className={control} aria-pressed={layer === l} onClick={() => setLayer(l)}>{l === "back" ? "Back artwork" : "Front ink"}</button>)}
          <button className={control} onClick={() => file.current?.click()}><Upload size={14}/> Import GIF / images</button>
          {background&&<button type="button" className={guideControl} aria-pressed={showGuide} onClick={()=>setShowGuide(v=>!v)}>Artwork guide</button>}
          <input ref={file} type="file" multiple accept="image/gif,image/png,image/webp,image/jpeg" className="hidden" onChange={e => {if(e.currentTarget.files?.length) void importPoses(e.currentTarget.files);}}/>
        </div>
        <p className="text-xs text-neutral-300">{layer === "front" ? "Front ink colors the solid mask; it does not close the slits." : tool === "path" ? "Draw a path from the center of your sketch. Generate poses translates the current pose along it, replacing this sequence." : "Sketch each pose here. The original poses stay editable after projection."}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button className={control} aria-pressed={tool === "brush"} onClick={() => setTool("brush")}><Brush size={14}/> Brush</button>
          <button className={control} aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")}><Eraser size={14}/> Erase</button>
          <button className={pathControl} aria-pressed={tool === "path"} onClick={() => setTool("path")}><Route size={14}/> Motion path</button>
          <label className="flex items-center gap-1 text-xs">Ink <input type="color" value={color} onChange={e=>setColor(e.target.value)} className="h-8 w-8 cursor-pointer rounded"/></label>
          <label className="flex items-center gap-1 text-xs">Size <input type="range" min="1" max="24" value={size} onChange={e=>setSize(+e.target.value)} className="w-16 accent-[#ff007f]"/></label>
          <button className={control} disabled={!undo.length} onClick={() => {
            const last = undo[undo.length - 1]; if (!last) return; setFrames(last); setUndo(undo.slice(0,-1)); setIndex(Math.min(index,last.length-1));
          }}>Undo</button>
        </div>
        <div className="relative mx-auto overflow-hidden rounded-md border border-[#00f0ff]/35 bg-[#040404]" style={{aspectRatio:`${w}/${h}`,width:`min(100%, ${Math.min(620,440*w/h)}px, ${Math.round(48*w/h)}dvh)`}}>
          {showGuide&&background && <img src={background} alt="" className="pointer-events-none absolute inset-0 h-full w-full opacity-50"/>}
          <canvas ref={canvas} width={w} height={h} className="absolute inset-0 h-full w-full touch-none cursor-crosshair" aria-label="Draw pose" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} />
          <canvas ref={pathCanvas} width={w} height={h} className={`pointer-events-none absolute inset-0 h-full w-full ${tool === "path" ? "" : "hidden"}`}/>
        </div>
        {tool === "path" && <div className="flex items-center gap-2 text-xs">
          <label>Poses <input className="ml-1 w-14 rounded border border-[#ffc300]/35 bg-black p-1" type="number" min={2} max={MAX_POSES} value={count} onChange={e=>setCount(Math.min(MAX_POSES,Math.max(2,Math.round(Number(e.target.value)||2))))}/></label>
          <button className={pathControl} disabled={path.length < 2} onClick={generate}>Generate poses</button>
          <button className={pathControl} disabled={!path.length} onClick={()=>setPath([])}>Reset path</button>
        </div>}
        <p className="text-xs text-neutral-400">{zoneName?"Poses are clipped to this zone and sampled across its existing frame count.":"After saving, assign these poses to numbered stops in Paths."}</p>
        <div className="flex items-center gap-1 overflow-x-auto pb-1" aria-label="Pose sequence">
          {frames.map((src,i)=><button key={i} className={`${poseControl} min-w-10 shrink-0`} aria-label={`Pose ${i+1}`} aria-pressed={index===i} onClick={()=>{setIndex(i);setPath([]);}}>
            {src&&<img src={src} alt="" className="h-7 w-8 object-contain"/>}{i+1}
          </button>)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button className={poseControl} disabled={frames.length>=MAX_POSES} onClick={()=>replace([...frames.slice(0,index+1),"",...frames.slice(index+1)],index+1)}><Plus size={14}/> Pose</button>
          <button className={poseControl} disabled={frames.length>=MAX_POSES} onClick={()=>replace([...frames.slice(0,index+1),frames[index],...frames.slice(index+1)],index+1)}><Copy size={14}/> Duplicate</button>
          <button className={poseControl} disabled={frames.length===1 && !frames[0]} onClick={()=>replace(frames.length===1 ? [""] : frames.filter((_,i)=>i!==index))}><Trash2 size={14}/> Delete pose</button>
          <button className={control} disabled={!frames.some(Boolean)} onClick={()=>void downloadGif()}><Download size={14}/> GIF</button>
          <button className={`${buttonBase} ml-auto border-[#ff007f] !bg-[#ff007f] text-black hover:!bg-[#ff55a9] focus-visible:ring-[#ff007f]`} disabled={!frames.some(Boolean)} onClick={()=>{
            const blank=createCanvas(w,h).toDataURL("image/png");
            onApply({layer,frames:frames.map(f=>f||blank)});
          }}>Save drawing</button>
        </div>
      </fieldset>
      <p role="status" className="mt-1 text-xs text-[#00f0ff]">{busy ? "Working on poses…" : status}</p>
    </div>
  </section>;
}
